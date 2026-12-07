import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { once } from 'node:events'
import { after, before, test } from 'node:test'
import bcrypt from 'bcrypt'
import { createApp } from '../src/app.js'

let server
let base
let token
let userId
const credentials = { email: 'member@example.test', password: 'Demo-password' }

before(async () => {
  server = createApp({ jwtSecret: randomBytes(32).toString('hex') }).listen(0, '127.0.0.1')
  await once(server, 'listening')
  base = `http://127.0.0.1:${server.address().port}/api/v1`
})

after(() => server?.close())

async function request(method, path, body, bearer) {
  const headers = {}
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  if (bearer) headers.Authorization = `Bearer ${bearer}`
  const response = await fetch(base + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) })
  return { status: response.status, body: response.status === 204 ? null : await response.json() }
}

test('registers, rejects duplicate registration and incorrect credentials, and issues a token', async () => {
  assert.equal((await request('POST', '/auth/register', {})).status, 400)
  const account = { name: 'Exam Test', ...credentials }
  const registered = await request('POST', '/auth/register', account)
  assert.equal(registered.status, 201)
  userId = registered.body.user.id
  assert.ok(userId)
  assert.equal(registered.body.user.passwordHash, undefined)
  assert.equal((await request('POST', '/auth/register', account)).status, 409)
  assert.equal((await request('POST', '/auth/login', { ...credentials, password: 'wrong' })).status, 401)
  const login = await request('POST', '/auth/login', credentials)
  assert.equal(login.status, 200)
  token = login.body.token
  const payload = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString())
  assert.equal(payload.sub, userId)
  assert.ok(payload.exp > payload.iat)
})

test('rejects missing and invalid Bearer tokens on all task endpoints', async () => {
  for (const [method, path] of [['GET', '/tasks'], ['POST', '/tasks'], ['PUT', '/tasks/example'], ['DELETE', '/tasks/example']]) {
    for (const bearer of [undefined, 'bad-token']) {
      const result = await request(method, path, undefined, bearer)
      assert.equal(result.status, 401)
      assert.equal(result.body.error.code, 'UNAUTHORIZED')
    }
  }
})

test('validates task input and supports authenticated in-memory CRUD', async () => {
  const task = { title: 'Review routes', assignedTo: userId }
  for (const bad of [{ ...task, title: ' ' }, { ...task, priority: 'urgent' }, { ...task, assignedTo: 'unknown' }]) {
    const result = await request('POST', '/tasks', bad, token)
    assert.equal(result.status, 400)
    assert.equal(result.body.error.code, 'INVALID_INPUT')
  }
  const created = await request('POST', '/tasks', task, token)
  assert.equal(created.status, 201)
  assert.equal(created.body.task.status, 'pending')
  assert.equal(created.body.task.priority, 'medium')
  const path = `/tasks/${created.body.task.id}`
  const listed = await request('GET', '/tasks', undefined, token)
  assert.equal(listed.status, 200)
  assert.equal(listed.body.tasks.length, 1)
  assert.equal((await request('PUT', path, { status: 'invalid' }, token)).status, 400)
  const updated = await request('PUT', path, { status: 'completed' }, token)
  assert.equal(updated.status, 200)
  assert.equal(updated.body.task.status, 'completed')
  assert.equal((await request('DELETE', path, undefined, token)).status, 204)
  assert.equal((await request('DELETE', path, undefined, token)).status, 404)
  assert.equal((await request('PUT', path, task, token)).status, 404)
  assert.deepEqual((await request('GET', '/tasks', undefined, token)).body.tasks, [])
})

test('returns structured errors for malformed JSON and unknown routes', async () => {
  const response = await fetch(base + '/auth/register', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{',
  })
  assert.equal(response.status, 400)
  assert.equal((await response.json()).error.code, 'INVALID_JSON')
  const missing = await request('GET', '/missing')
  assert.equal(missing.status, 404)
  assert.equal(missing.body.error.code, 'NOT_FOUND')
})

test('keeps unsupported JSON encodings as structured client errors', async () => {
  const response = await fetch(base + '/auth/register', {
    method: 'POST', headers: { 'Content-Type': 'application/json; charset=us-ascii' }, body: '{}',
  })
  assert.equal(response.status, 415)
  assert.equal((await response.json()).error.code, 'INVALID_REQUEST')
})

test('returns a generic JSON 500 if password hashing fails', async ({ mock }) => {
  mock.method(bcrypt, 'hash', async () => { throw new Error('Simulated hashing failure') })
  const result = await request('POST', '/auth/register', {
    name: 'Failure Test', email: 'failure@example.test', password: credentials.password,
  })
  assert.equal(result.status, 500)
  assert.deepEqual(result.body, {
    error: { code: 'INTERNAL_ERROR', message: 'Unexpected server error.' },
  })
})
