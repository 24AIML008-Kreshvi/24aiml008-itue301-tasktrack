import { randomUUID } from 'node:crypto'
import bcrypt from 'bcrypt'
import cors from 'cors'
import express from 'express'
import jwt from 'jsonwebtoken'
import { HttpError, readTaskFields } from './validation.js'

function publicUser({ id, name, email }) {
  return { id, name, email }
}

function unauthorized() {
  return new HttpError(401, 'UNAUTHORIZED', 'Valid credentials are required.')
}

export function createApp({ jwtSecret, clientOrigin = 'http://localhost:5173' }) {
  if (!jwtSecret) throw new Error('JWT_SECRET is required.')
  const app = express()
  const users = new Map()
  const tasks = []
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
    if (users.has(normalizedEmail)) {
      throw new HttpError(409, 'EMAIL_EXISTS', 'That email is already registered.')
    }
    const user = { id: randomUUID(), name: name.trim(), email: normalizedEmail, passwordHash }
    users.set(normalizedEmail, user)
    response.status(201).json({ user: publicUser(user) })
  })

  api.post('/auth/login', async (request, response) => {
    const { email, password } = request.body ?? {}
    const user = typeof email === 'string' && users.get(email.trim().toLowerCase())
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

  function checkAssignee(id) {
    if (![...users.values()].some((user) => user.id === id)) {
      throw new HttpError(400, 'INVALID_INPUT', 'assignedTo must reference a registered user.')
    }
  }

  function taskIndex(id) {
    const index = tasks.findIndex((task) => task.id === id)
    if (index < 0) throw new HttpError(404, 'NOT_FOUND', 'Task not found.')
    return index
  }

  taskRoutes.get('/', (request, response) => response.json({ tasks }))

  taskRoutes.post('/', (request, response) => {
    const fields = readTaskFields(request.body)
    checkAssignee(fields.assignedTo)
    const task = {
      id: randomUUID(), priority: 'medium', status: 'pending', ...fields, createdAt: new Date(),
    }
    tasks.push(task)
    response.status(201).json({ task })
  })

  taskRoutes.put('/:id', (request, response) => {
    const index = taskIndex(request.params.id)
    const fields = readTaskFields(request.body, { partial: true })
    if (fields.assignedTo !== undefined) checkAssignee(fields.assignedTo)
    tasks[index] = { ...tasks[index], ...fields }
    response.json({ task: tasks[index] })
  })

  taskRoutes.delete('/:id', (request, response) => {
    tasks.splice(taskIndex(request.params.id), 1)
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
