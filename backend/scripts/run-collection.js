import { randomBytes } from 'node:crypto'
import { once } from 'node:events'
import { readFile } from 'node:fs/promises'
import newman from 'newman'
import { createApp } from '../src/app.js'

const collection = JSON.parse(await readFile(
  new URL('../postman/TaskTrack.postman_collection.json', import.meta.url), 'utf8',
))
const server = createApp({ jwtSecret: randomBytes(32).toString('hex') }).listen(0, '127.0.0.1')

try {
  await once(server, 'listening')
  const baseUrl = `http://127.0.0.1:${server.address().port}/api/v1`
  const summary = await new Promise((resolve, reject) => {
    newman.run({
      collection,
      iterationData: [{ baseUrl }],
      reporters: 'cli',
      reporter: { cli: { noConsole: true } },
    }, (error, result) => error ? reject(error) : resolve(result))
  })
  if (summary.run.failures.length) process.exitCode = 1
} finally {
  server.close()
}
