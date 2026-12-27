import { test } from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { randomUUID } from 'node:crypto'
import { mkdtemp, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { OAuth2Client } from 'google-auth-library'
import { createServer } from '../server/index.mjs'

const client = '123456789-tools.apps.googleusercontent.com'
const input = {
  name: 'Notebook',
  market: 'US',
  channel: 'amazon',
  language: 'en',
  strategy: 'demo',
  features: ['Dot grid', 'Rounded corners', 'Linen cover'],
  instructions: 'Lead with linen cover',
  script: ['First', 'Second', 'Third', 'Fourth'],
  sku: 'SKU1',
  images: 0,
}
const request = (tool = 'video', changes = {}) => ({
  tool,
  sessionId: randomUUID(),
  input: { ...input, ...changes },
})
const confirm = (quote, changes = {}) => ({ quoteId: quote.quoteId, confirmed: true, ...changes })

async function api(t, file = ':memory:') {
  const env = { PITCHWICK_TOOLS_DB: file, PITCHWICK_GOOGLE_CLIENT_ID: client }
  let base, server
  async function start(port = 0) {
    server = createServer({ env })
    server.listen(port, '127.0.0.1')
    await once(server, 'listening')
    base = 'http://127.0.0.1:' + server.address().port
  }
  async function stop() {
    server.closeAllConnections()
    server.close()
    await once(server, 'close')
  }
  await start()
  t.after(stop)
  async function restart() {
    const port = server.address().port
    await stop()
    await start(port)
  }
  function browser() {
    const jar = new Map()
    const call = async (path = '', body, code = 200, options = {}) => {
      const cookie = [...jar].map(([k, v]) => k + '=' + v).join('; ')
      const url = base + (path.startsWith('/api/') ? path : '/api/tools' + path)
      const res = await fetch(url, {
        method: body === undefined ? 'GET' : 'POST',
        headers: {
          Origin: base,
          Connection: 'close',
          'Content-Type': 'application/json',
          Cookie: cookie,
          ...options,
        },
        body: body === undefined ? undefined : JSON.stringify(body),
      })
      for (const header of res.headers.getSetCookie()) {
        const [k, v] = header.split(';')[0].split('=')
        if (v) jar.set(k, v)
        else jar.delete(k)
        if (k.endsWith('_guest'))
          assert.match(header, /Path=\/api\/tools; HttpOnly; SameSite=Strict;/)
        if (k.endsWith('_session')) assert.match(header, /Path=\/api; HttpOnly; SameSite=Strict;/)
      }
      const data = await res.json()
      assert.equal(res.status, code, JSON.stringify(data).slice(0, 160))
      return data
    }
    return call
  }
  return { browser, restart }
}

test('catalog has one welcome grant, quotes are free, and repeated confirmations debit once', async (t) => {
  const { browser } = await api(t)
  const call = browser()
  const wallet = await call()
  assert.deepEqual(
    wallet.tools.map(({ key, cost }) => [key, cost]),
    [
      ['strategy', 2],
      ['storyboard', 5],
      ['video', 20],
    ],
  )
  assert.equal(wallet.balance, 100)
  assert.equal(wallet.ledger.length, 1)
  assert.equal(wallet.ledger[0].reason, 'welcome')
  assert.equal(wallet.ledger[0].delta, 100)
  const item = request('storyboard', { script: [] })
  const q = await call('/quote', item)
  assert.equal(q.cost, 5)
  assert.deepEqual(await call(), wallet)
  await call('/run', confirm(q, { confirmed: false }), 400)
  await call('/run', confirm(q, { simulateFailure: true }), 400)
  await call('/run', confirm(q, { cost: 0 }), 400)
  const results = await Promise.all(Array.from({ length: 6 }, () => call('/run', confirm(q))))
  for (const result of results) assert.deepEqual(result, results[0])
  const { run } = results[0]
  assert.equal(run.sessionId, item.sessionId)
  assert.equal(run.status, 'completed')
  assert.equal(run.result.split('\n').length, 4)
  assert.match(run.result.split('\n')[1], /Linen cover/)
  const after = await call()
  assert.equal(after.balance, 95)
  assert.deepEqual(after.runs, [run])
  assert.deepEqual(
    after.ledger.map((v) => v.delta),
    [-5, 100],
  )
})

test('storyboard honors feature order and keeps each of four directions inside its card', async (t) => {
  const { browser } = await api(t)
  const call = browser()
  const draft = request('storyboard', {
    language: 'zh',
    instructions: '突出第 2 个卖点',
    features: ['圆角', '棉布封面', '点阵内页'.repeat(60)],
    script: ['one\ndetail', 'two', 'three', 'four'],
  })
  const q = await call('/quote', draft)
  const { run } = await call('/run', confirm(q))
  const lines = run.result.split('\n')
  assert.equal(lines.length, 4)
  assert.ok(lines.every((line) => line.length <= 180))
  assert.match(lines[1], /棉布封面/)
})

test('video handoffs validate the full preset and keep the quoted settings on the receipt', async (t) => {
  const { browser } = await api(t)
  const call = browser()
  for (const [videoModel, name, resolutions, durations] of [
    ['minimax-h3', 'MiniMax H3', ['720p'], [6, 10, 15]],
    ['seedance-2.5', 'Seedance 2.5', ['720p', '1080p'], [5, 10, 15]],
    ['seedance-2.0', 'Seedance 2.0', ['720p', '1080p'], [5, 10, 15]],
    ['seedance-2.0-mini', 'Seedance 2.0 mini', ['720p'], [5, 10, 15]],
  ]) {
    let first = true
    for (const resolution of resolutions) {
      for (const seconds of durations) {
        const language = videoModel === 'minimax-h3' ? 'zh' : 'en'
        const q = await call(
          '/quote',
          request('video', { videoModel, resolution, seconds, language }),
        )
        assert.equal(q.cost, 20)
        if (!first) continue
        first = false
        await call('/run', confirm(q, { seconds: 15 }), 400)
        const { run } = await call('/run', confirm(q))
        assert.equal(run.status, 'completed')
        assert.ok(run.result.includes([name, resolution, seconds + 's'].join(' · ')))
        assert.match(run.result, language === 'zh' ? /未提交渲染/ : /No render submitted/)
      }
    }
  }
  assert.equal((await call()).balance, 20)
})

test('partial, malformed or incompatible video settings fail before charging', async (t) => {
  const { browser } = await api(t)
  const call = browser()
  const wallet = await call()
  const preset = { videoModel: 'minimax-h3', resolution: '720p', seconds: 6 }
  for (const patch of [
    { videoModel: undefined },
    { resolution: undefined },
    { seconds: undefined },
    { videoModel: 'constructor' },
    { videoModel: ['minimax-h3'] },
    { resolution: '1080p' },
    { resolution: '720P' },
    { seconds: '6' },
    { seconds: 5 },
    { seconds: null },
    { videoModel: 'seedance-2.5' },
    { videoModel: 'seedance-2.0-mini', resolution: '1080p', seconds: 10 },
  ])
    await call('/quote', request('video', { ...preset, ...patch }), 400)
  assert.deepEqual(await call(), wallet)
})

test('simulated failure is refunded exactly once, then a fresh handoff returns a receipt', async (t) => {
  const { browser } = await api(t)
  const call = browser()
  const q = await call('/quote', request())
  const failed = await call('/run', confirm(q, { simulateFailure: true }))
  assert.equal(failed.run.status, 'failed')
  assert.equal(failed.balance, 100)
  assert.deepEqual(await call('/run', confirm(q)), failed)
  const handoff = await call('/quote', request())
  const ok = await call('/run', confirm(handoff))
  assert.equal(ok.balance, 80)
  assert.equal(ok.run.status, 'completed')
  assert.match(ok.run.result, /Test receipt/)
  assert.match(ok.run.result, /No render submitted/)
  const wallet = await call()
  assert.deepEqual(wallet.runs, [ok.run, failed.run])
  assert.deepEqual(
    wallet.ledger.map((e) => [e.reason, e.delta, e.balance]),
    [
      ['video', -20, 80],
      ['refund', 20, 100],
      ['video', -20, 80],
      ['welcome', 100, 100],
    ],
  )
  assert.doesNotMatch(JSON.stringify(wallet), /Lead with|First|Second|Fourth/)
})

test('re-checks balance at confirmation even when two quotes race for the last credits', async (t) => {
  const { browser } = await api(t)
  const call = browser()
  for (let i = 0; i < 4; i++) await call('/run', confirm(await call('/quote', request())))
  const a = await call('/quote', request())
  const b = await call('/quote', request())
  assert.equal(a.balance, 20)
  assert.equal(b.balance, 20)
  await call('/run', confirm(a))
  await call('/run', confirm(b), 409)
  await call('/quote', request('strategy'), 409)
  const wallet = await call()
  assert.equal(wallet.runs.length, 5)
  assert.equal(wallet.balance, 0)
  assert.equal(wallet.ledger.length, 6)
})

test('validates target, strategy, script, UUID and local request boundary before any debit', async (t) => {
  const { browser } = await api(t)
  const call = browser()
  const wallet = await call()
  await call('/run', undefined, 405)
  await call('/quote', request(), 403, { Origin: 'https://example.org' })
  await call('/quote', request(), 415, { 'Content-Type': 'text/plain' })
  await call('/quote', request(), 401, { 'X-Pitchwick-Account': '0'.repeat(64) })
  await call('/quote', request('constructor'), 400)
  await call('/quote', { ...request(), sessionId: 'fake' }, 400)
  await call('/quote', { ...request(), owner: 'guess' }, 400)
  for (const changes of [
    { market: 'CN' },
    { channel: 'constructor' },
    { strategy: '__proto__' },
    { images: 1.2 },
    { images: 9 },
    { images: 1, assetIds: [] },
    { images: 2, assetIds: ['Photo1', 'Photo1'] },
    { images: 1, assetIds: ['https://sample.example/image.png'] },
    { name: '' },
    { name: 'x'.repeat(121) },
    { instructions: 'x'.repeat(1201) },
    { sku: 5 },
    { features: [] },
    { features: Array(9).fill('a') },
    { features: ['x'.repeat(241)] },
    { script: [] },
    { script: ['one', 'two', 'three', 'x'.repeat(181)] },
    { language: 'de' },
    { images: ['https://example.org/sample.jpg'] },
    { url: 'https://example.org/' },
  ])
    await call('/quote', request('video', changes), 400)
  assert.deepEqual(await call(), wallet)
  const q = await call('/quote', request('strategy', { language: 'zh', script: [] }))
  assert.match((await call('/run', confirm(q))).run.result, /演示实际用法/)
})

test('guest identity and quotes are isolated, including after expiration', async (t) => {
  const { browser } = await api(t)
  const first = browser(),
    second = browser()
  let now = Date.now()
  t.mock.method(Date, 'now', () => now)
  const q = await first('/quote', request('strategy'))
  await second()
  await second('/run', confirm(q), 410)
  await first('/run', confirm(q))
  await second('/run', confirm(q), 410)
  const stale = await first('/quote', request())
  now += 301000
  await first('/run', confirm(stale), 410)
  assert.equal((await first()).balance, 98)
  assert.equal((await second()).balance, 100)
  assert.deepEqual((await second()).runs, [])
})

test('Google sessions do not charge the previous account or guest after expiry', async (t) => {
  const { browser } = await api(t)
  const call = browser()
  const q = await call('/quote', request('strategy'))
  let now = Date.now()
  t.mock.method(Date, 'now', () => now)
  t.mock.method(OAuth2Client.prototype, 'verifyIdToken', async ({ idToken }) => ({
    getPayload: () => ({
      sub: 'test-account',
      aud: client,
      iss: 'https://accounts.google.com',
      exp: now / 1000 + 3600,
      nonce: idToken,
      email_verified: true,
      email: 'seller@example.org',
    }),
  }))
  async function login() {
    const { nonce } = await call('/api/auth/challenge', {})
    const { user } = await call('/api/auth/google', { credential: nonce })
    return { 'X-Pitchwick-Account': user.id }
  }
  const account = await login()
  await call('/run', confirm(q), 410)
  await call('', undefined, 401, { 'X-Pitchwick-Account': 'guest' })
  const signed = await call('/quote', request('storyboard'), 200, account)
  await call('/run', confirm(signed), 200, account)
  const pending = await call('/quote', request(), 200, account)
  await call('/api/auth/logout', {})
  await call('/run', confirm(pending), 401, account)
  assert.equal((await call()).balance, 100)
  await login()
  await call('/run', confirm(pending), 410, account)
  assert.equal((await call()).balance, 95)
  now += 7201000
  await call('', undefined, 401, account)
  assert.equal((await call('/api/auth/session')).user, null)
  await call('/quote', request(), 401, account)
  assert.equal((await call()).balance, 100)
})

test('SQLite persists balances and idempotent receipts across a server restart, not unconfirmed drafts', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'pitchwick-tools-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  const { browser, restart } = await api(t, join(dir, 'wallet.sqlite'))
  const call = browser()
  const q = await call('/quote', request())
  const result = await call('/run', confirm(q))
  const unconfirmed = await call('/quote', request('strategy'))
  const before = await call()
  await restart()
  assert.deepEqual(await call(), before)
  assert.deepEqual(await call('/run', confirm(q)), result)
  await call('/run', confirm(unconfirmed), 410)
  assert.equal((await call()).balance, 80)
})

test('test refills are explicit, capped and isolated per wallet', async (t) => {
  const { browser } = await api(t)
  const a = browser(),
    b = browser()
  await a()
  const q = await a('/quote', request('video', { images: 2, assetIds: ['photo_1', 'photo-2'] }))
  assert.equal((await a('/run', confirm(q))).balance, 80)
  await a('/test-refill', { confirmed: false }, 400)
  await a('/test-refill', { confirmed: true, amount: 30 }, 400)
  assert.equal((await a()).balance, 80)
  for (let i = 0; i < 2; i++)
    assert.equal((await a('/test-refill', { confirmed: true })).balance, 100)
  assert.deepEqual(
    (await a()).ledger.map((x) => x.delta),
    [20, -20, 100],
  )
  assert.equal((await b()).ledger.length, 1)
})
