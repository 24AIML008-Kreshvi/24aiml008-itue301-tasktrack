import bcrypt from 'bcrypt'
import cors from 'cors'
import express from 'express'
import jwt from 'jsonwebtoken'
import NodeCache from 'node-cache'
import { createMemoryStore } from './memory-store.js'
import { createNotifier } from './notifications.js'
import { HttpError, readTaskFields } from './validation.js'

function publicUser({ id, name, email }) {
  return { id, name, email }
}

function unauthorized() {
  return new HttpError(401, 'UNAUTHORIZED', 'Valid credentials are required.')
}

export function createApp({
  jwtSecret, clientOrigin = 'http://localhost:5173', store = createMemoryStore(),
  notificationMode = 'async', notificationDelayMs = 250,
  logNotification = (event) => console.log(JSON.stringify(event)),
}) {
  if (!jwtSecret) throw new Error('JWT_SECRET is required.')
  const app = express()
  const cache = new NodeCache({ stdTTL: 60, checkperiod: 0 })
  const notifier = createNotifier({ mode: notificationMode, delayMs: notificationDelayMs, log: logNotification })
  const listKey = 'task-list'
  let cacheRevision = 0
  const api = express.Router()

  app.use((request, response, next) => {
    console.log(new Date().toISOString(), request.method, request.path)
    next()
  })
  app.use(cors({ origin: clientOrigin }))
  app.use(express.json({ limit: '16kb' }))

  api.post('/auth/register', async (request, response) => {
    const { name, email, password } = request.body ?? {}
    const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : ''
    if (typeof name !== 'string' || !name.trim() ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail) ||
        typeof password !== 'string' || password.length < 8 || Buffer.byteLength(password) > 72) {
      throw new HttpError(400, 'INVALID_INPUT', 'Provide a name, valid email, and password of at least 8 characters and at most 72 bytes.')
    }
    const passwordHash = await bcrypt.hash(password, 10)
    const user = await store.createUser({ name: name.trim(), email: normalizedEmail, passwordHash })
    response.status(201).json({ user: publicUser(user) })
  })

  api.post('/auth/login', async (request, response) => {
    const { email, password } = request.body ?? {}
    const user = typeof email === 'string' && await store.findUser(email.trim().toLowerCase())
    if (!user || typeof password !== 'string' || Buffer.byteLength(password) > 72 ||
        !(await bcrypt.compare(password, user.passwordHash))) {
      throw unauthorized()
    }
    const token = jwt.sign({}, jwtSecret, { subject: user.id, expiresIn: '1h', algorithm: 'HS256' })
    response.json({ user: publicUser(user), token })
  })

  const taskRoutes = express.Router()
  taskRoutes.use((request, response, next) => {
    const match = /^Bearer ([^\s]+)$/i.exec(request.get('Authorization') ?? '')
    if (!match) throw unauthorized()
    try {
      jwt.verify(match[1], jwtSecret, { algorithms: ['HS256'] })
    } catch {
      throw unauthorized()
    }
    next()
  })

  async function checkAssignee(id) {
    const user = await store.findAssignee(id)
    if (!user) {
      throw new HttpError(400, 'INVALID_INPUT', 'assignedTo must reference a registered user.')
    }
    return user
  }

  function invalidateList() {
    cacheRevision += 1
    cache.del(listKey)
  }

  taskRoutes.get('/', async (request, response) => {
    response.set('Cache-Control', 'no-store')
    const cached = cache.get(listKey)
    if (cached !== undefined) return response.set('X-Cache', 'HIT').json({ tasks: cached })

    const revision = cacheRevision
    const tasks = await store.listTasks()
    // A read that overlaps a write must not repopulate the invalidated cache.
    if (revision === cacheRevision) cache.set(listKey, tasks)
    return response.set('X-Cache', 'MISS').json({ tasks })
  })

  taskRoutes.post('/', async (request, response) => {
    const fields = readTaskFields(request.body)
    const assignee = await checkAssignee(fields.assignedTo)
    const task = await store.createTask(fields, assignee)
    invalidateList()
    await notifier.afterSave(task, response)
    response.status(201).json({ task })
  })

  taskRoutes.put('/:id', async (request, response) => {
    const fields = readTaskFields(request.body, { partial: true })
    if (fields.assignedTo !== undefined) await checkAssignee(fields.assignedTo)
    const task = await store.updateTask(request.params.id, fields, invalidateList)
    if (!task) throw new HttpError(404, 'NOT_FOUND', 'Task not found.')
    response.json({ task })
  })

  taskRoutes.delete('/:id', async (request, response) => {
    if (!(await store.deleteTask(request.params.id))) throw new HttpError(404, 'NOT_FOUND', 'Task not found.')
    invalidateList()
    response.sendStatus(204)
  })

  api.use('/tasks', taskRoutes)
  app.use('/api/v1', api)
  app.use(() => { throw new HttpError(404, 'NOT_FOUND', 'Route not found.') })
  app.use((error, request, response, next) => {
    if (response.headersSent) return next(error)
    if (error instanceof HttpError) {
      return response.status(error.status).json({ error: { code: error.code, message: error.message } })
    }
    if (error.code === 11000) {
      return response.status(409).json({ error: { code: 'EMAIL_EXISTS', message: 'That email is already registered.' } })
    }
    if (error.name === 'ValidationError') {
      return response.status(400).json({ error: { code: 'SCHEMA_VALIDATION', message: 'Task or user schema validation failed.' } })
    }
    if (error.type === 'entity.parse.failed') {
      return response.status(400).json({ error: { code: 'INVALID_JSON', message: 'Request body must be valid JSON.' } })
    }
    if (error.type === 'entity.too.large') {
      return response.status(413).json({ error: { code: 'PAYLOAD_TOO_LARGE', message: 'Request body exceeds 16 KB.' } })
    }
    if (Number.isInteger(error.status) && error.status >= 400 && error.status < 500) {
      return response.status(error.status).json({ error: { code: 'INVALID_REQUEST', message: 'The server could not process the request.' } })
    }
    console.error('Unexpected request error', error)
    return response.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Unexpected server error.' } })
  })
  return app
}
