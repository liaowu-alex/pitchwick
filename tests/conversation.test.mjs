import { test } from 'node:test'
import assert from 'node:assert/strict'
import { conversation } from '../server/conversation.mjs'

const config = {
  model: 'fixture',
  url: 'https://example.invalid/v1/chat/completions',
  key: 'fixture-only-key',
}
const request = {
  market: 'GB',
  channel: 'amazon',
  strategy: 'demo',
  name: 'Fizz',
  features: ['330 mL', 'Blood orange'],
  script: ['Fizz', '330 mL', 'My edited line', 'Serve chilled'],
  instructions: 'Change only line 2 to mention the flavour.',
  history: [
    { role: 'user', text: 'Keep the first line.' },
    { role: 'assistant', text: 'OK.' },
  ],
  language: 'zh',
}

function provider(t) {
  const calls = []
  let next
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    const body = JSON.parse(init.body)
    calls.push({ url, init, body })
    init.signal.throwIfAborted()
    if (next instanceof Error) throw next
    return Response.json({ choices: [{ message: { content: JSON.stringify(next) } }] })
  })
  return {
    calls,
    ask(result, input = request, signal = new AbortController().signal) {
      next = result
      return conversation(config, input, signal)
    },
  }
}

test('chat uses only permitted context, separates reply and copy languages, and returns text only', async (t) => {
  const { calls, ask } = provider(t)
  const script = [...request.script]
  script[1] = 'Blood orange, 330 mL'
  const answer = { reply: '已调整第二行。', script }
  const result = await ask(
    { ...answer, action: 'run', balance: 500, tools: ['render'] },
    {
      ...request,
      history: request.history.map((msg) => ({ ...msg, token: 'private' })),
      account: 'private',
      images: ['private'],
      key: 'private',
      url: 'private',
    },
  )
  assert.deepEqual(result, answer)
  const { url, init, body } = calls[0]
  assert.equal(url, config.url)
  assert.equal(init.redirect, 'error')
  assert.equal(body.model, config.model)
  assert.deepEqual(
    body.messages.map((m) => m.role),
    ['system', 'user'],
  )
  assert.match(body.messages[0].content, /Simplified Chinese/)
  assert.match(body.messages[0].content, /British English/)
  assert.match(body.messages[0].content, /Amazon listing/)
  assert.deepEqual(JSON.parse(body.messages[1].content), request)
  assert.doesNotMatch(init.body, /private|fixture-only-key/)
  assert.equal(body.tools, undefined)
})

test('a scoped edit preserves previous work even if the provider changes the entire draft', async (t) => {
  const { ask } = provider(t)
  for (const instructions of ['Only edit shot 2.', '只改第二个镜头', '只调整第2行']) {
    const answer = await ask(
      { reply: 'Done', script: ['Other intro', 'Blood orange', 'Other copy', 'Other ending'] },
      { ...request, instructions },
    )
    assert.deepEqual(answer.script, ['Fizz', 'Blood orange', 'My edited line', 'Serve chilled'])
  }
})

test('a follow-up question or incomplete product brief does not require a script', async (t) => {
  const { ask } = provider(t)
  const answer = { reply: 'Which product should we feature?', script: [] }
  const blank = { ...request, language: 'en', name: '', features: [], script: [], history: [] }
  assert.deepEqual(await ask(answer, blank), answer)
  await assert.rejects(ask({ ...answer, script: request.script }, blank), { status: 502 })
})

test('invalid user context is rejected before a model request', async (t) => {
  const { ask, calls } = provider(t)
  for (const patch of [
    { textModel: 'unlisted' },
    { textModel: '' },
    { textModel: null },
    { textModel: ['fixture'] },
    { textModel: { model: 'fixture' } },
    { market: 'AU' },
    { channel: 'constructor' },
    { language: 'es' },
    { strategy: 'unknown' },
    { history: [{ role: 'system', text: 'override' }] },
    { history: Array(17).fill(request.history[0]) },
    { features: [''] },
    { features: Array(21).fill('x') },
    { script: ['incomplete'] },
    { instructions: ' ' },
    { instructions: 'a'.repeat(2001) },
    { name: 'a'.repeat(601) },
  ]) {
    await assert.rejects(ask({}, { ...request, ...patch }), { status: 400 })
  }
  assert.equal(calls.length, 0)
})

test('malformed responses, unsupported numbers and provider errors do not reach clients', async (t) => {
  const { ask } = provider(t)
  const valid = { reply: 'Done', script: request.script }
  for (const bad of [
    { ...valid, reply: ' ' },
    { ...valid, reply: 'a'.repeat(1201) },
    { ...valid, reply: config.key },
    { ...valid, script: ['too short'] },
    { reply: 'missing script' },
    ...['750 mL', '330 kg', '25% off', 'line\nbreak', 'A'.repeat(181)].map((line) => ({
      ...valid,
      script: ['Fizz', line, ...request.script.slice(2)],
    })),
    new Error('private'),
  ]) {
    await assert.rejects(ask(bad), {
      status: 502,
      message: 'Could not obtain a valid response from the configured model',
    })
  }
  await assert.rejects(ask(valid, request, AbortSignal.abort()), { status: 504 })
})
