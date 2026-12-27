import assert from 'node:assert/strict'
import test from 'node:test'
import { AccountError, readSession, changeSession, challenge } from '../src/session.ts'
import { projectKeys } from '../src/files.ts'

const account = { id: 'a'.repeat(64), name: 'Taylor', email: 'taylor@example.org' }
const active = { configured: true, user: account }
const guest = { configured: true, user: null }
const localUser = { ...account, email: '', provider: 'local' }
const localSession = { configured: false, local: true, user: localUser }

test('local registration and login both confirm a session without Google', async (t) => {
  const posts = ['register', 'login']
  let checks = 0
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(options.credentials, 'same-origin')
    assert.equal(options.cache, 'no-store')
    if (options.method === 'GET') {
      checks++
      assert.equal(url, '/api/auth/session')
      assert.equal(options.body, undefined)
      return Response.json(localSession)
    }
    assert.equal(url, '/api/auth/' + posts.shift())
    assert.equal(options.method, 'POST')
    assert.deepEqual(JSON.parse(options.body), { username: 'Taylor', password: 'test placeholder' })
    return Response.json({ user: localUser })
  })
  for (const action of ['register', 'login']) {
    const result = await changeSession({
      action,
      username: ' Taylor ',
      password: 'test placeholder',
    })
    assert.deepEqual(result, localSession)
  }
  assert.equal(checks, 2)
  assert.deepEqual(posts, [])
})

test('local sign-in rejects wrong providers, switched accounts and missing cookies', async (t) => {
  const login = { action: 'login', username: 'Taylor', password: 'test placeholder' }
  const replies = [
    { user: localUser },
    active,
    { user: localUser },
    { ...localSession, user: { ...localUser, id: 'b'.repeat(64) } },
    { user: localUser },
    { ...localSession, user: null },
    { ...localSession, local: false },
    { ...localSession, user: { ...localUser, provider: 'other' } },
  ]
  t.mock.method(globalThis, 'fetch', async () => Response.json(replies.shift()))
  for (let i = 0; i < 3; i++) await assert.rejects(changeSession(login), /confirmed/)
  await assert.rejects(readSession(), /Invalid account/)
  await assert.rejects(readSession(), /Invalid account/)
  assert.equal(replies.length, 0)
})

test('auth status codes reach the form without exposing the response body', async (t) => {
  const codes = [401, 409, 429]
  t.mock.method(
    globalThis,
    'fetch',
    async () => new Response('private server detail', { status: codes.shift() }),
  )
  for (const status of [...codes]) {
    await assert.rejects(
      changeSession({
        action: status === 409 ? 'register' : 'login',
        username: 'Taylor',
        password: 'test placeholder',
      }),
      (error) =>
        error instanceof AccountError &&
        error.status === status &&
        !error.message.includes('private'),
    )
  }
  assert.equal(codes.length, 0)
})

test('signed-in libraries and active project IDs stay separate from existing guest data', () => {
  assert.deepEqual(projectKeys(), { db: 'pitchwick-studio', active: 'pitchwick-active' })
  const keys = [projectKeys(), projectKeys(account.id), projectKeys('b'.repeat(64))]
  assert.equal(new Set(keys.map((k) => k.db)).size, 3)
  assert.equal(new Set(keys.map((k) => k.active)).size, 3)
  assert.throws(() => projectKeys(account.email))
  assert.throws(() => projectKeys(''))
})

test('UI sends credentials once, checks the cookie, and confirms sign-out before returning to guest', async (t) => {
  const replies = [
    ['challenge', {}, { clientId: 'web', nonce: 'one' }],
    ['google', { credential: 'example' }, { user: account }],
    ['session', undefined, active],
    ['logout', {}, { user: null }],
    ['session', undefined, guest],
  ]
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    const [name, body, result] = replies.shift()
    assert.equal(url, '/api/auth/' + name)
    assert.equal(options.method, body ? 'POST' : 'GET')
    assert.equal(options.credentials, 'same-origin')
    assert.equal(options.redirect, 'error')
    assert.equal(options.body, JSON.stringify(body))
    return Response.json(result)
  })
  assert.equal((await challenge()).nonce, 'one')
  assert.deepEqual(await changeSession('example'), active)
  assert.deepEqual(await changeSession(), guest)
  assert.equal(replies.length, 0)
})

test('failed, blocked, and malformed sessions cannot open an account library', async (t) => {
  const responses = [
    Response.json({ user: account }),
    Response.json(guest),
    Response.json({ user: null }),
    Response.json(active),
    Response.json({ user: { ...account, id: '' }, configured: true }),
    Response.json({ error: 'No session' }, { status: 401 }),
  ]
  t.mock.method(globalThis, 'fetch', async () => responses.shift())
  await assert.rejects(changeSession('example'), /confirmed/)
  await assert.rejects(changeSession(), /confirmed/)
  await assert.rejects(readSession(), /Invalid account/)
  await assert.rejects(readSession(), /Account request failed/)
  await assert.rejects(changeSession(''), /Missing credential/)
  assert.equal(responses.length, 0)
})
