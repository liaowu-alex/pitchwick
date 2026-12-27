import { test } from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { createServer as httpServer } from 'node:http'
import { createServer } from '../server/index.mjs'

const request = {
  market: 'US',
  channel: 'tiktok',
  brief: {
    name: 'FIZZ 血橙气泡水',
    selling: '血橙香，细腻气泡，330 mL',
    cta: '',
    audience: '',
    locale: 'zh',
  },
}

const campaign = {
  name: 'FIZZ Blood Orange',
  features: ['Blood orange', 'Fine bubbles', '330 mL'],
  audience: 'Afternoon break',
  hook: 'How about a little fizz?',
  closer: 'Try FIZZ.',
  detail: 'Blood orange, fine bubbles.',
  situation: 'Time for a break?',
  caption: 'Chilled FIZZ with a bright blood orange note.',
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

function post(url, data, path = 'localize', headers = {}) {
  return fetch(url + '/api/' + path, {
    method: 'POST',
    headers: { Origin: url, 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(data),
  })
}

async function mock(t, handle) {
  const messages = []
  const base = await listen(
    t,
    httpServer(async (req, res) => {
      let data = ''
      for await (const chunk of req) data += chunk
      const body = JSON.parse(data)
      messages.push(body.messages)
      const result = await handle()
      const content = JSON.stringify(result)
      res.end(JSON.stringify({ choices: [{ message: { content } }] }))
    }),
  )
  const env = { PITCHWICK_MODEL: 'mock', PITCHWICK_BASE_URL: base, PITCHWICK_API_KEY: 'test-secret' }
  return { url: await listen(t, createServer({ env })), messages }
}

test('market and channel select writing instructions independently of the source language', async (t) => {
  let expected = campaign
  const { url, messages } = await mock(t, () => ({ ...expected, extra: 'never forward' }))
  for (const [market, channel, language, platform, hook] of [
    ['US', 'tiktok', 'American English', 'TikTok Shop', 'How about a little fizz?'],
    ['GB', 'amazon', 'British English', 'Amazon listing', 'Fancy a little fizz?'],
    ['JP', 'shopify', 'Japanese', 'Shopify storefront', 'ひと息つきませんか？'],
    ['MX', 'reels', 'Mexican Spanish', 'Instagram Reels', '¿Un poco de burbujas?'],
  ]) {
    expected = { ...campaign, hook }
    const input = { ...request, market, channel }
    const res = await post(url, {
      ...input,
      assets: ['private'],
      brief: { ...input.brief, images: ['private'] },
    })
    assert.equal(res.status, 200)
    assert.deepEqual(await res.json(), expected)
    const [system, data] = messages.at(-1)
    assert.ok(system.content.includes(language))
    assert.ok(system.content.includes(platform))
    assert.deepEqual(JSON.parse(data.content), input)
  }
})

test('localization requires configuration, same origin and valid target fields before any call', async (t) => {
  const offline = await listen(t, createServer({ env: {} }))
  assert.equal((await post(offline, request)).status, 503)
  const { url, messages } = await mock(t, () => campaign)
  assert.equal((await fetch(url + '/api/localize')).status, 405)
  assert.equal(
    (await post(url, request, 'localize', { Origin: 'https://example.invalid' })).status,
    403,
  )
  assert.equal((await post(url, request, 'localize', { 'Content-Type': 'text/plain' })).status, 415)
  assert.equal((await post(url, { text: 'x'.repeat(65536) })).status, 413)
  for (const body of [
    null,
    {},
    { ...request, market: '__proto__' },
    { ...request, market: ['US'] },
    { ...request, channel: 'constructor' },
    { ...request, channel: undefined },
    { ...request, brief: { ...request.brief, name: ' ' } },
    { ...request, brief: { ...request.brief, locale: 'fr' } },
    { ...request, brief: { ...request.brief, selling: 'x'.repeat(241) } },
  ])
    assert.equal((await post(url, body)).status, 400)
  assert.equal(messages.length, 0)
})

test('incomplete, overlong, unlocalized and unsupported numeric or promotional claims fail closed', async (t) => {
  let patch
  const { url } = await mock(t, () => ({ ...campaign, ...patch }))
  for (patch of [
    { features: ['one', 'two'] },
    { features: ['one', 'two', ' '] },
    { name: 'y'.repeat(45) },
    { closer: '   ' },
    { audience: 2 },
    { caption: 'x'.repeat(151) },
    { hook: 'test-secret' },
    { caption: '中文' },
    { caption: 'Now $330' },
    { detail: '10% off' },
    { situation: 'FDA certified' },
    { hook: '750 mL' },
    { detail: '330 kg' },
    { detail: '330% off' },
    { features: ['a', 'b', 'c\nd'] },
  ]) {
    const response = await post(url, request)
    assert.equal(response.status, 502)
    assert.doesNotMatch(await response.text(), /test-secret|FDA|750/)
  }
  patch = {}
  assert.equal((await post(url, { ...request, market: 'JP' })).status, 502)
})

test('brand instructions preserve the requested market during a rewrite and keep locks', async (t) => {
  const { url, messages } = await mock(t, () => ({
    shots: [
      { id: 'one', title: 'ひと休み。' },
      { id: 'two', title: 'Change' },
    ],
  }))
  const body = {
    ...request,
    market: 'JP',
    channel: 'reels',
    instruction: '只改第一个镜头',
    cut: {
      id: 'hook',
      shots: [
        { id: 'one', title: 'FIZZ', subtitle: '', seconds: 2, locked: false },
        { id: 'two', title: 'Keep', subtitle: '', seconds: 2, locked: true },
      ],
    },
  }
  const res = await post(url, body, 'rewrite')
  assert.equal(res.status, 200)
  assert.deepEqual(
    (await res.json()).shots.map((x) => x.title),
    ['ひと休み。', 'Keep'],
  )
  assert.match(messages[0][0].content, /Japanese/)
  assert.match(messages[0][0].content, /Instagram Reels/)
  assert.equal((await post(url, { ...body, market: 'invalid' }, 'rewrite')).status, 400)
  assert.equal(messages.length, 1)
})

test('localization shares the rewrite concurrency limit and releases it on completion', async (t) => {
  const started = Promise.withResolvers()
  const release = Promise.withResolvers()
  const { url } = await mock(t, async () => {
    started.resolve()
    await release.promise
    return campaign
  })
  const pending = post(url, request)
  try {
    await started.promise
    assert.equal((await post(url, request, 'rewrite')).status, 429)
  } finally {
    release.resolve()
  }
  assert.equal((await pending).status, 200)
  assert.equal((await post(url, request)).status, 200)
})
