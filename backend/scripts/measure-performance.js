import assert from 'node:assert/strict'
import { randomBytes, randomUUID } from 'node:crypto'
import { once } from 'node:events'
import { readFile, writeFile } from 'node:fs/promises'
import { setTimeout } from 'node:timers/promises'
import newman from 'newman'
import { createApp } from '../src/app.js'
import { connectMongoStore } from '../src/mongo-store.js'

const delayMs = 250
const start = new Date().toISOString()
const dbName = 'tasktrack_performance'
const store = await connectMongoStore(process.env.MONGO_URI, { dbName })
const jwtSecret = randomBytes(32).toString('hex')
const accounts = []
const titles = ['Cache measurement', 'Updated cache measurement']
const round = (value) => Number(value.toFixed(2))

async function withServer(mode, run) {
  const events = []
  const server = createApp({
    jwtSecret, store, notificationMode: mode, notificationDelayMs: delayMs,
    logNotification: (event) => events.push(event),
  }).listen(0, '127.0.0.1')
  try {
    await once(server, 'listening')
    const base = `http://127.0.0.1:${server.address().port}/api/v1`
    async function request(method, path, { data, token } = {}) {
      const headers = {}
      if (token) headers.Authorization = `Bearer ${token}`
      if (data) headers['Content-Type'] = 'application/json'
      const begun = performance.now()
      const response = await fetch(base + path, { method, headers, body: data ? JSON.stringify(data) : undefined })
      const body = response.status === 204 ? null : await response.json()
      return {
        status: response.status, cache: response.headers.get('x-cache'),
        ms: round(performance.now() - begun), receivedAt: new Date().toISOString(), body,
      }
    }
    const credentials = { email: `perf-${randomUUID()}@example.test`, password: randomBytes(18).toString('hex') }
    const registration = await request('POST', '/auth/register', { data: { name: 'Performance Demo', ...credentials } })
    assert.equal(registration.status, 201)
    const userId = registration.body.user.id
    accounts.push(userId)
    const login = await request('POST', '/auth/login', { data: credentials })
    assert.equal(login.status, 200)
    return await run({
      events, userId, base,
      auth: (method, path, data) => request(method, path, { data, token: login.body.token }),
      request,
    })
  } finally {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()))
  }
}

async function measurePostmanCollection(base) {
  const collection = JSON.parse(await readFile(
    new URL('../postman/TaskTrack-cache.postman_collection.json', import.meta.url), 'utf8',
  ))
  const summary = await new Promise((resolve, reject) => {
    newman.run({ collection, iterationData: [{ baseUrl: base }] }, (error, result) => {
      if (error) reject(error)
      else resolve(result)
    }).on('request', (error, { item, response }) => {
      if (!error && item.name === 'Register benchmark user' && response.code === 201) {
        accounts.push(response.json().user.id)
      }
    })
  })
  assert.equal(summary.run.failures.length, 0)
  const timingRows = summary.run.executions
    .filter(({ item }) => /^(HIT|MISS) [123]/.test(item.name))
    .map(({ item, response }) => ({
      request: item.name, cache: response.headers.get('X-Cache'), ms: response.responseTime,
    }))
  assert.equal(timingRows.filter(({ cache }) => cache === 'HIT').length, 3)
  assert.equal(timingRows.filter(({ cache }) => cache === 'MISS').length, 3)
  return {
    requests: summary.run.stats.requests.total, assertions: summary.run.stats.assertions.total,
    failures: summary.run.failures.length, timings: timingRows,
  }
}

async function notificationResult(created, events, mode) {
  assert.equal(created.status, 201)
  const id = created.body.task.id
  const deadline = Date.now() + 5000
  while (events.filter((event) => event.taskId === id).length < 2 && Date.now() < deadline) {
    await setTimeout(10)
  }
  const relevant = events.filter((event) => event.taskId === id)
  const order = relevant.map(({ event }) => event)
  const finished = 'response-finished'
  const notified = 'notification-completed'
  assert.deepEqual(order, mode === 'async' ? [finished, notified] : [notified, finished])
  const responseFinishedAt = relevant.find(({ event }) => event === finished).timestamp
  const notificationCompletedAt = relevant.find(({ event }) => event === notified).timestamp
  assert.ok(mode === 'async'
    ? notificationCompletedAt > created.receivedAt
    : notificationCompletedAt <= responseFinishedAt)
  return { mode, status: created.status, responseMs: created.ms, clientReceivedAt: created.receivedAt,
    createdAt: created.body.task.createdAt, responseFinishedAt, notificationCompletedAt, order }
}

try {
  const asyncRun = await withServer('async', async ({ auth, request, userId, events }) => {
    const misses = []
    const hits = []
    async function list(expected, series, reason) {
      const result = await auth('GET', '/tasks')
      assert.equal(result.status, 200)
      assert.equal(result.cache, expected)
      if (series) series.push({ reason, ms: result.ms })
      return result.body.tasks
    }

    await list('MISS', misses, 'cold list')
    await list('HIT', hits, 'repeat cold list')
    const unauthorized = await request('GET', '/tasks')
    assert.equal(unauthorized.status, 401)
    assert.equal(unauthorized.cache, null)

    const created = await auth('POST', '/tasks', { title: titles[0], assignedTo: userId })
    assert.equal(created.status, 201)
    const id = created.body.task.id
    const createdList = await list('MISS', misses, 'after create')
    assert.ok(createdList.some((task) => task.id === id && task.title === titles[0] && task.assignedTo.name === 'Performance Demo'))
    await list('HIT', hits, 'repeat after create')

    assert.equal((await auth('PUT', `/tasks/${id}`, { title: titles[1] })).status, 200)
    const updated = await list('MISS', misses, 'after update')
    assert.ok(updated.some((task) => task.id === id && task.title === titles[1]))
    await list('HIT', hits, 'repeat after update')

    assert.equal((await auth('DELETE', `/tasks/${id}`)).status, 204)
    assert.ok((await list('MISS', misses, 'after delete')).every((task) => task.id !== id))
    await list('HIT', hits, 'repeat after delete')

    const notification = await notificationResult(created, events, 'async')
    console.log('Cache invalidation and async order verified. Waiting for the 60-second cache TTL.')
    await setTimeout(60_100)
    const expired = await auth('GET', '/tasks')
    assert.equal(expired.status, 200)
    assert.equal(expired.cache, 'MISS')
    const average = (series) => series.reduce((sum, item) => sum + item.ms, 0) / series.length
    const hit = average(hits)
    const miss = average(misses)
    return { notification, cache: { ttlSeconds: 60, afterExpiry: expired.cache,
      unauthenticatedStatus: unauthorized.status, unauthenticatedCacheHeader: unauthorized.cache,
      hits, misses, meanHitMs: round(hit), meanMissMs: round(miss),
      improvementPercent: round(100 * (1 - hit / miss)), createUpdateDeleteInvalidationVerified: true } }
  })

  const blocking = await withServer('blocking', async ({ auth, userId, events }) => {
    const created = await auth('POST', '/tasks', { title: titles[0], assignedTo: userId })
    return notificationResult(created, events, 'blocking')
  })
  const newmanCache = await withServer('async', ({ base }) => measurePostmanCollection(base))
  const results = { measuredAt: start, store: 'MongoDB', cache: asyncRun.cache,
    newmanCache, notification: { delayMs, blocking, async: asyncRun.notification } }
  await writeFile(new URL('../../practical-evidence/tasks-04-05-api-performance.json', import.meta.url),
    JSON.stringify(results, null, 2) + '\n')
  console.log(JSON.stringify(results, null, 2))
} finally {
  try {
    for (const id of accounts) await store.removeTestUser(id)
  } finally {
    await store.close()
  }
}
