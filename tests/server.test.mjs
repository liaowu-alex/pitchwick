import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createServer as mockServer } from 'node:http'
import { once } from 'node:events'
import { mkdtemp, writeFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import { createServer } from '../server/index.mjs'
import { modelConfig } from '../server/rewrite.mjs'

const edit = {
  brief: { name: 'Tea', audience: 'Walkers', selling: 'Green tea', cta: 'Sip', locale: 'en' },
  cut: {
    id: 'hook',
    style: 'bold',
    shots: [
      { id: 's1', title: 'Tea', subtitle: 'Tea stop', seconds: 3, locked: false },
      { id: 's2', title: 'Green', subtitle: 'Quiet', seconds: 2, locked: true },
      { id: 's3', title: 'Sip', subtitle: 'Anytime', seconds: 4, locked: false },
    ],
  },
  instruction: 'Revise the first title',
}

async function listen(t, server) {
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => {
    server.closeAllConnections()
    server.close()
  })
  return 'http://127.0.0.1:' + server.address().port
}

function post(url, body, headers = {}) {
  return fetch(url + '/api/rewrite', {
    method: 'POST',
    headers: { Origin: url, 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body),
  })
}

const config = { PITCHWICK_MODEL: 'test', PITCHWICK_API_KEY: 'test-secret' }

test('Amazon import requires a same-origin JSON POST with a supported product identifier', async (t) => {
  const base = await listen(t, createServer({ env: {} }))
  const url = base + '/api/amazon'
  assert.equal((await fetch(url)).status, 405)
  const request = (origin, mime) =>
    fetch(url, {
      method: 'POST',
      headers: { Origin: origin, 'Content-Type': mime },
      body: JSON.stringify({ market: 'US', asin: 'invalid' }),
    })
  assert.equal((await request('https://unrelated.example', 'application/json')).status, 403)
  assert.equal((await request(base, 'text/plain')).status, 415)
  assert.equal((await request(base, 'application/json')).status, 400)
})

test('offline mode requires all settings, HTTPS or literal loopback', async (t) => {
  assert.equal(modelConfig({ ...config, PITCHWICK_BASE_URL: 'http://insecure.invalid/v1' }), null)
  assert.equal(
    modelConfig({ ...config, PITCHWICK_BASE_URL: 'https://user:pass@example.invalid/v1' }),
    null,
  )
  const url = await listen(t, createServer({ env: {} }))
  assert.deepEqual(await (await fetch(url + '/api/status')).json(), { ai: false })
  assert.equal((await post(url, edit)).status, 503)
  assert.equal((await fetch(url + '/api/rewrite')).status, 405)
})

test('static files cannot escape the local asset root', async (t) => {
  const dist = await mkdtemp(join(tmpdir(), 'pitchwick-static-'))
  t.after(() => rm(dist, { recursive: true, force: true }))
  await writeFile(join(dist, 'index.html'), '<title>Studio</title>')
  const url = await listen(t, createServer({ env: {}, dist }))
  const index = await fetch(url + '/?v=1')
  assert.equal(index.status, 200)
  assert.match(index.headers.get('content-type'), /^text\/html/)
  assert.equal(await index.text(), '<title>Studio</title>')
  for (const path of ['/.env', '/%2e%2e%2fpackage.json', '/..%5cpackage.json', '/%zz']) {
    assert.equal((await fetch(url + path)).status, 404)
  }
  assert.equal(
    (await fetch(url + '/api/status', { headers: { Origin: 'https://example.invalid' } })).status,
    403,
  )
})

test('edits protect locks, preserve order and send only the brief and shot copy', async (t) => {
  let received
  const base = await listen(
    t,
    mockServer(async (req, res) => {
      let data = ''
      for await (const c of req) data += c
      received = { data, path: req.url, auth: req.headers.authorization }
      const patches = [
        { id: 's2', title: 'Ignore me' },
        { id: 's1', title: 'Time for tea' },
      ]
      const content = JSON.stringify({ shots: patches })
      res.end(JSON.stringify({ choices: [{ message: { content } }] }))
    }),
  )
  const url = await listen(t, createServer({ env: { ...config, PITCHWICK_BASE_URL: base + '/v1/' } }))
  assert.deepEqual(await (await fetch(url + '/api/status')).json(), { ai: true })
  const result = await post(url, { ...edit, model: 'do-not-send', assets: ['do-not-send'] })
  assert.equal(result.status, 200)
  assert.deepEqual(await result.json(), {
    shots: [
      { id: 's1', title: 'Time for tea', subtitle: 'Tea stop' },
      { id: 's2', title: 'Green', subtitle: 'Quiet' },
      { id: 's3', title: 'Sip', subtitle: 'Anytime' },
    ],
  })
  assert.equal(received.path, '/v1/chat/completions')
  assert.equal(received.auth, 'Bearer test-secret')
  assert.equal(JSON.parse(received.data).model, 'test')
  assert.doesNotMatch(received.data, /do-not-send|test-secret/)
})

test('cross-site, oversized and invalid requests never reach the provider', async (t) => {
  let calls = 0
  const base = await listen(
    t,
    mockServer((req, res) => {
      calls++
      res.end()
    }),
  )
  const url = await listen(t, createServer({ env: { ...config, PITCHWICK_BASE_URL: base } }))
  assert.equal((await post(url, edit, { Origin: 'http://localhost:8000' })).status, 403)
  assert.equal((await post(url, edit, { 'Content-Type': 'text/plain' })).status, 415)
  assert.equal((await post(url, { text: 'x'.repeat(65536) })).status, 413)
  for (const shots of [
    [],
    Array(5).fill(edit.cut.shots[0]),
    Array(2).fill(edit.cut.shots[0]),
    [{ ...edit.cut.shots[0], title: 'x'.repeat(45) }],
  ]) {
    assert.equal((await post(url, { ...edit, cut: { ...edit.cut, shots } })).status, 400)
  }
  const locked = edit.cut.shots.map((s) => ({ ...s, locked: true }))
  assert.equal((await post(url, { ...edit, cut: { ...edit.cut, shots: locked } })).status, 200)
  assert.equal(calls, 0)
})

test('malformed patches, upstream errors and timeouts do not expose credentials', async (t) => {
  let calls = 0
  const base = await listen(
    t,
    mockServer((req, res) => {
      calls++
      if (calls === 1) return res.writeHead(500).end('test-secret')
      if (calls === 2) {
        const content = JSON.stringify({ shots: [{ id: 's1', subtitle: 'x'.repeat(81) }] })
        return res.end(JSON.stringify({ choices: [{ message: { content } }] }))
      }
      // Intentionally let this local request time out.
    }),
  )
  const url = await listen(
    t,
    createServer({ env: { ...config, PITCHWICK_BASE_URL: base }, timeoutMs: 500 }),
  )
  for (const code of [502, 502, 504]) {
    const response = await post(url, edit)
    assert.equal(response.status, code)
    assert.doesNotMatch(await response.text(), /test-secret/)
  }
})

test('the studio serves the shared MiSans face and its bundled license', async (t) => {
  const dist = fileURLToPath(new URL('../public/', import.meta.url))
  const base = await listen(t, createServer({ env: { PITCHWICK_TOOLS_DB: ':memory:' }, dist }))
  for (const [path, type] of [
    ['/fonts/MiSansVF.ttf', 'font/ttf'],
    ['/licenses/MiSans-License.pdf', 'application/pdf'],
  ]) {
    const response = await fetch(base + path)
    assert.equal(response.status, 200)
    assert.equal(response.headers.get('content-type'), type)
    assert.ok(Number(response.headers.get('content-length')) > 0)
    await response.body.cancel()
  }
})
