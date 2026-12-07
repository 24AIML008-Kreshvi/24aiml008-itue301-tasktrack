import assert from 'node:assert/strict'
import { writeFile } from 'node:fs/promises'
import { chromium } from '@playwright/test'
import { preview } from 'vite'

const runs = 5
const browser = await chromium.launch(process.platform === 'win32' ? { channel: 'msedge' } : {})
const results = { measuredAt: new Date().toISOString(), browser: browser.version(), runs }
const round = (value) => Number(value.toFixed(2))
const average = (samples, key) => round(samples.reduce((sum, sample) => sum + sample[key], 0) / samples.length)

async function startPreview(mode) {
  const server = await preview({
    mode,
    build: { outDir: `dist/${mode}` },
    preview: { host: '127.0.0.1', port: 0 },
  })
  return {
    base: `http://127.0.0.1:${server.httpServer.address().port}`,
    close: () => new Promise((resolve, reject) => {
      server.httpServer.close((error) => error ? reject(error) : resolve())
    }),
  }
}

async function sample(base) {
  const context = await browser.newContext()
  try {
    const page = await context.newPage()
    await page.goto(`${base}/login`, { waitUntil: 'load' })
    await page.waitForFunction(() => performance.getEntriesByType('navigation')[0].loadEventEnd > 0)
    const measured = await page.evaluate(() => ({
      initialJsBytes: performance.getEntriesByType('resource')
        .filter(({ name }) => new URL(name).pathname.endsWith('.js'))
        .reduce((sum, resource) => sum + resource.transferSize, 0),
      loadMs: performance.getEntriesByType('navigation')[0].loadEventEnd,
    }))
    assert.ok(measured.initialJsBytes > 0)
    return measured
  } finally {
    await context.close()
  }
}

async function verifyNavigation(mode, base) {
  const page = await browser.newPage()
  try {
    const requests = []
    page.on('response', (response) => {
      const path = new URL(response.url()).pathname
      if (path.endsWith('.js')) requests.push({ file: path.split('/').at(-1), status: response.status() })
    })
    await page.goto(`${base}/login`)
    const initial = requests.slice()
    await page.getByRole('button', { name: 'Start demo session' }).click()
    await page.getByRole('heading', { name: 'Tasks' }).waitFor()
    const routes = {}
    const fallbacks = {}
    for (const name of ['Dashboard', 'Activity']) {
      const pattern = new RegExp(`/${name}-[^/]+\\.js$`)
      const previousRequests = requests.length
      let release
      const gate = new Promise((resolve) => { release = resolve })
      const hold = async (route) => {
        await gate
        await route.continue()
      }
      if (mode === 'lazy') await page.route(pattern, hold)
      try {
        await page.getByRole('link', { name }).click()
        if (mode === 'lazy') {
          await page.getByRole('status').filter({ hasText: `Loading ${name.toLowerCase()}…` }).waitFor({ timeout: 5000 })
          fallbacks[name] = true
        }
      } finally {
        release()
      }
      await page.getByRole('heading', { name }).waitFor()
      routes[name] = requests.slice(previousRequests)
      if (mode === 'lazy') await page.unroute(pattern, hold)
      assert.ok(!initial.some(({ file }) => pattern.test('/' + file)))
      if (mode === 'lazy') {
        assert.ok(routes[name].some(({ file, status }) => status === 200 && pattern.test('/' + file)))
      } else {
        assert.deepEqual(routes[name], [])
      }
    }
    return { initial, routes, fallbacks }
  } finally {
    await page.close()
  }
}

const servers = {}
try {
  const modes = ['eager', 'lazy']
  const samples = { eager: [], lazy: [] }
  for (const mode of modes) servers[mode] = await startPreview(mode)
  for (let run = 0; run < runs; run += 1) {
    const order = run % 2 === 0 ? modes : [...modes].reverse()
    for (const mode of order) samples[mode].push(await sample(servers[mode].base))
  }
  for (const mode of modes) {
    results[mode] = {
      samples: samples[mode],
      meanInitialJsBytes: average(samples[mode], 'initialJsBytes'),
      meanLoadMs: average(samples[mode], 'loadMs'),
      ...await verifyNavigation(mode, servers[mode].base),
    }
  }
  results.change = {
    jsBytesSaved: results.eager.meanInitialJsBytes - results.lazy.meanInitialJsBytes,
    jsReductionPercent: round(100 * (1 - results.lazy.meanInitialJsBytes / results.eager.meanInitialJsBytes)),
    loadTimeReductionPercent: round(100 * (1 - results.lazy.meanLoadMs / results.eager.meanLoadMs)),
  }
  await writeFile(new URL('../../practical-evidence/task-04-lazy-results.json', import.meta.url),
    JSON.stringify(results, null, 2) + '\n')
  console.log(JSON.stringify(results, null, 2))
} finally {
  await browser.close()
  await Promise.all(Object.values(servers).map((server) => server.close()))
}
