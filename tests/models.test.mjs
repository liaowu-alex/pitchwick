import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createServer as httpServer } from 'node:http'
import { once } from 'node:events'
import { createServer } from '../server/index.mjs'

async function listen(t, server) {
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => {
    server.closeAllConnections()
    server.close()
  })
  return 'http://127.0.0.1:' + server.address().port
}

const env = {
  PITCHWICK_TOOLS_DB: ':memory:',
  PITCHWICK_MODEL: 'default',
  PITCHWICK_API_KEY: 'fixture-secret',
  PITCHWICK_BASE_URL: 'https://invalid.example/v1',
  PITCHWICK_CHAT_MODELS:
    'default, vendor/quick:2, ,deep, vendor/quick:2, https://invalid.example/v1, fixture-secret',
}

test('the picker is empty unless the server has a complete chat configuration', async (t) => {
  for (const patch of [
    { PITCHWICK_API_KEY: '' },
    { PITCHWICK_MODEL: '' },
    { PITCHWICK_BASE_URL: '' },
    { PITCHWICK_BASE_URL: 'http://invalid.example' },
    { PITCHWICK_MODEL: env.PITCHWICK_API_KEY },
    { PITCHWICK_MODEL: env.PITCHWICK_BASE_URL },
  ]) {
    const base = await listen(t, createServer({ env: { ...env, ...patch } }))
    const response = await fetch(base + '/api/models')
    assert.equal(response.status, 200)
    assert.deepEqual(await response.json(), { textModels: [] })
  }
})

test('the picker returns only public IDs and each chat turn can select one on the fixed server', async (t) => {
  const calls = []
  const endpoint = await listen(
    t,
    httpServer(async (req, res) => {
      let raw = ''
      for await (const chunk of req) raw += chunk
      const { model, messages } = JSON.parse(raw)
      calls.push({ model, messages, path: req.url, auth: req.headers.authorization })
      const content = JSON.stringify({ reply: 'OK', script: [] })
      res.end(JSON.stringify({ choices: [{ message: { content } }] }))
    }),
  )
  const base = await listen(
    t,
    createServer({ env: { ...env, PITCHWICK_BASE_URL: endpoint + '/v1' } }),
  )
  const response = await fetch(base + '/api/models')
  assert.deepEqual(await response.json(), { textModels: ['default', 'vendor/quick:2', 'deep'] })
  assert.equal(response.headers.get('cache-control'), 'no-store')
  assert.equal((await fetch(base + '/api/models', { headers: { Origin: endpoint } })).status, 403)
  const chat = (textModel) =>
    fetch(base + '/api/conversation', {
      method: 'POST',
      headers: { Origin: base, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        textModel,
        name: 'Tea',
        features: ['Green tea'],
        market: 'US',
        channel: 'amazon',
        strategy: 'demo',
        history: [],
        script: [],
        language: 'en',
        instructions: 'Any tips?',
        url: 'https://invalid.example',
        key: 'ignored',
      }),
    })
  assert.equal((await chat('unconfigured')).status, 400)
  assert.equal(calls.length, 0)
  assert.equal((await chat('vendor/quick:2')).status, 200)
  assert.equal((await chat()).status, 200)
  assert.deepEqual(
    calls.map((call) => call.model),
    ['vendor/quick:2', 'default'],
  )
  for (const call of calls) {
    assert.equal(call.path, '/v1/chat/completions')
    assert.equal(call.auth, 'Bearer fixture-secret')
    assert.doesNotMatch(JSON.stringify(call.messages), /ignored|invalid\.example|textModel/)
  }
})
