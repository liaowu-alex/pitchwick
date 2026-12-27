import { test } from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { OAuth2Client } from 'google-auth-library'
import { createServer } from '../server/index.mjs'

const clientId = '123456789-localtest.apps.googleusercontent.com'
const profile = {
  iss: 'https://accounts.google.com',
  aud: clientId,
  sub: 'private-subject',
  name: 'Test seller',
  email: 'seller@example.org',
  email_verified: true,
}

async function api(t, env = { PITCHWICK_GOOGLE_CLIENT_ID: clientId }) {
  const server = createServer({ env })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => {
    server.closeAllConnections()
    server.close()
  })
  const origin = 'http://127.0.0.1:' + server.address().port
  return async (path, cookie = '', body = {}, headers = {}) => {
    const read = path === 'session'
    const response = await fetch(origin + '/api/auth/' + path, {
      method: read ? 'GET' : 'POST',
      headers: { Origin: origin, 'Content-Type': 'application/json', Cookie: cookie, ...headers },
      body: read ? undefined : JSON.stringify(body),
    })
    const cookies = response.headers.getSetCookie()
    return {
      status: response.status,
      headers: response.headers,
      cookies,
      cookie: cookies
        .filter((v) => !v.includes('Max-Age=0'))
        .map((v) => v.split(';')[0])
        .join('; '),
      body: await response.json(),
    }
  }
}

function fakeGoogle(t, values = {}) {
  return t.mock.method(OAuth2Client.prototype, 'verifyIdToken', async ({ audience, idToken }) => {
    if (idToken === 'rejected') throw new Error('Never expose this credential: ' + idToken)
    assert.equal(audience, clientId)
    return {
      getPayload: () => ({
        ...profile,
        nonce: idToken,
        exp: Date.now() / 1000 + 3600,
        ...values,
      }),
    }
  })
}

test('guest access is preserved without a configured Google web client', async (t) => {
  for (const env of [{}, { PITCHWICK_GOOGLE_CLIENT_ID: 'invalid' }]) {
    const call = await api(t, env)
    const guest = await call('session')
    assert.deepEqual(guest.body, { configured: false, local: true, user: null })
    assert.equal(guest.headers.get('referrer-policy'), 'no-referrer')
    assert.equal((await call('challenge')).status, 503)
    assert.equal((await call('google')).status, 503)
    assert.deepEqual((await call('logout')).body, { user: null })
  }
})

test('nonce, verified identity, session rotation and sign-out work through HTTP', async (t) => {
  const call = await api(t)
  const verifier = fakeGoogle(t)
  const challenge = await call('challenge')
  assert.equal(challenge.body.clientId, clientId)
  assert.equal(challenge.headers.get('cross-origin-opener-policy'), 'same-origin-allow-popups')
  assert.equal(challenge.headers.get('cache-control'), 'no-store')
  assert.match(challenge.cookies[0], /HttpOnly; SameSite=Strict; Max-Age=300/)
  assert.ok(!challenge.cookie.includes(challenge.body.nonce))
  const body = { credential: challenge.body.nonce }
  assert.equal((await call('google', '', body)).status, 401)
  assert.equal(verifier.mock.callCount(), 0)
  const [first, second] = await Promise.all([
    call('google', challenge.cookie, body),
    call('google', challenge.cookie, body),
  ])
  const success = [first, second].find((x) => x.status === 200)
  assert.deepEqual([first.status, second.status].sort(), [200, 401])
  assert.equal(verifier.mock.callCount(), 1)
  assert.match(success.cookie, /_session=/)
  assert.match(success.cookies.join('; '), /HttpOnly; SameSite=Strict; Max-Age=7200/)
  const { user } = success.body
  assert.match(user.id, /^[a-f0-9]{64}$/)
  assert.deepEqual(user, { id: user.id, email: profile.email, name: profile.name })
  assert.deepEqual((await call('session', success.cookie)).body, { configured: true, local: true, user })
  assert.deepEqual((await call('session')).body, { configured: true, local: true, user: null })
  const fresh = await call('challenge', success.cookie)
  const next = await call('google', success.cookie + '; ' + fresh.cookie, {
    credential: fresh.body.nonce,
  })
  assert.deepEqual(next.body.user, user)
  assert.notEqual(success.cookie, next.cookie)
  assert.equal((await call('session', success.cookie)).body.user, null)
  const out = await call('logout', next.cookie)
  assert.deepEqual(out.body, { user: null })
  assert.ok(out.cookies.every((v) => v.includes('Max-Age=0')))
  assert.equal((await call('session', next.cookie)).body.user, null)
})

test('reject untrusted origins, missing credentials, mismatched challenges and failed verification', async (t) => {
  const call = await api(t)
  const verifier = fakeGoogle(t)
  for (const path of ['challenge', 'google', 'logout']) {
    assert.equal((await call(path, '', {}, { Origin: 'https://elsewhere.example' })).status, 403)
  }
  assert.equal((await call('challenge', '', {}, { 'Content-Type': 'text/plain' })).status, 415)
  const invalid = await call('challenge')
  assert.equal((await call('google', invalid.cookie, {})).status, 400)
  assert.equal(verifier.mock.callCount(), 0)
  const one = await call('challenge')
  const two = await call('challenge')
  assert.equal((await call('google', two.cookie, { credential: one.body.nonce })).status, 401)
  const error = await call('google', one.cookie, { credential: 'rejected' })
  assert.equal(error.status, 401)
  assert.doesNotMatch(JSON.stringify(error.body), /rejected|Never expose/)
  assert.equal((await call('google', one.cookie, { credential: one.body.nonce })).status, 401)
})

test('sign-in requires a valid issuer, audience, subject, expiry and verified email', async (t) => {
  const call = await api(t)
  for (const invalid of [
    { iss: 'other' },
    { aud: 'other' },
    { sub: '' },
    { exp: 1 },
    { email_verified: false },
  ]) {
    const verifier = fakeGoogle(t, invalid)
    const c = await call('challenge')
    assert.equal((await call('google', c.cookie, { credential: c.body.nonce })).status, 401)
    verifier.mock.restore()
  }
})

test('challenge and session expire independently', async (t) => {
  const call = await api(t)
  const verifier = fakeGoogle(t)
  let now = Date.now()
  t.mock.method(Date, 'now', () => now)
  const c = await call('challenge')
  now += 301000
  assert.equal((await call('google', c.cookie, { credential: c.body.nonce })).status, 401)
  assert.equal(verifier.mock.callCount(), 0)
  const next = await call('challenge')
  const session = await call('google', next.cookie, { credential: next.body.nonce })
  assert.equal(session.status, 200)
  now += 7201000
  assert.equal((await call('session', session.cookie)).body.user, null)
})
