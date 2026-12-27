import { test } from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createServer } from '../server/index.mjs'

const credentials = { username: 'Lab.Sample', password: '  sample account passphrase  ' }
const guest = { configured: false, local: true, user: null }

async function api(t, overrides = {}) {
  const env = { PITCHWICK_TOOLS_DB: ':memory:', ...overrides }
  const server = createServer({ env })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const origin = 'http://127.0.0.1:' + server.address().port
  t.after(() => {
    server.closeAllConnections()
    server.close()
  })
  return async (path, body, cookie = '', headers = {}) => {
    const url = path === 'tools' ? '/api/tools' : '/api/auth/' + path
    const res = await fetch(origin + url, {
      method: body === undefined ? 'GET' : 'POST',
      headers: { Origin: origin, 'Content-Type': 'application/json', Cookie: cookie, ...headers },
      body: JSON.stringify(body),
    })
    const session = res.headers.getSetCookie().find((line) => line.includes('_session='))
    return { status: res.status, data: await res.json(), session, cookie: session?.split(';')[0] }
  }
}

test('local sign-in rotates the session, separates tool wallets and revokes access on logout', async (t) => {
  const call = await api(t)
  assert.deepEqual((await call('session')).data, guest)
  const registered = await call('register', credentials)
  assert.equal(registered.status, 200)
  const { user } = registered.data
  assert.match(user.id, /^[a-f0-9]{64}$/)
  assert.deepEqual(user, { id: user.id, name: credentials.username, provider: 'local', email: '' })
  assert.match(registered.session, /Path=\/api; HttpOnly; SameSite=Strict; Max-Age=7200/)
  const account = { ...guest, user }
  assert.deepEqual((await call('session', undefined, registered.cookie)).data, account)
  const wallet = await call('tools', undefined, registered.cookie)
  assert.notEqual((await call('tools')).data.ledger[0].id, wallet.data.ledger[0].id)
  const current = await call('login', { ...credentials, username: 'lab.sample' }, registered.cookie)
  assert.deepEqual(current.data, { user })
  assert.notEqual(registered.cookie, current.cookie)
  assert.deepEqual((await call('session', undefined, registered.cookie)).data, guest)
  assert.deepEqual((await call('tools', undefined, current.cookie)).data, wallet.data)
  const out = await call('logout', {}, current.cookie)
  assert.match(out.session, /Max-Age=0/)
  assert.deepEqual((await call('session', undefined, current.cookie)).data, guest)
  const stale = await call('tools', undefined, '', { 'X-Pitchwick-Account': user.id })
  assert.equal(stale.status, 401)
})

test('local registration validates input, requires the local origin and can be disabled', async (t) => {
  const call = await api(t)
  for (const invalid of [
    { username: 'ab' },
    { username: 'test user' },
    { username: '-example' },
    { username: 'a'.repeat(33) },
    { password: '🔒'.repeat(11) },
    { password: 'x'.repeat(129) },
    { password: 'ok'.repeat(8) + '\ud800' },
    { provider: 'google' },
  ]) {
    const r = await call('register', { ...credentials, ...invalid })
    assert.equal(r.status, 400)
    assert.equal(r.cookie, undefined)
  }
  const disabled = await api(t, { PITCHWICK_LOCAL_ACCOUNTS: '0' })
  assert.deepEqual((await disabled('session')).data, { ...guest, local: false })
  for (const action of ['login', 'register']) {
    assert.equal((await call(action, credentials, '', { Origin: 'https://invalid.example' })).status, 403)
    assert.equal((await call(action, credentials, '', { 'Content-Type': 'text/plain' })).status, 415)
    assert.equal((await disabled(action, credentials)).status, 503)
  }
})

test('duplicate names cannot race and incorrect credentials never expose account data', async (t) => {
  const call = await api(t)
  const responses = await Promise.all([
    call('register', credentials),
    call('register', { ...credentials, username: 'LAB.SAMPLE' }),
  ])
  assert.deepEqual(responses.map((r) => r.status).sort(), [200, 409])
  const wrong = await call('login', { ...credentials, password: credentials.password.trim() })
  const unknown = await call('login', { ...credentials, username: 'Unknown' })
  assert.equal(wrong.status, 401)
  assert.deepEqual(unknown, wrong)
  assert.equal(wrong.cookie, undefined)
  assert.deepEqual(Object.keys(wrong.data), ['error'])
  assert.doesNotMatch(JSON.stringify(wrong.data), /passphrase|lab.sample/i)
})

test('repeated failures are throttled for one minute, even when the name changes case', async (t) => {
  const call = await api(t)
  let now = Date.now()
  t.mock.method(Date, 'now', () => now)
  for (let i = 0; i < 5; i++) assert.equal((await call('login', credentials)).status, 401)
  const response = await call('login', { ...credentials, username: 'lab.sample' })
  assert.equal(response.status, 429)
  now += 60_001
  assert.equal((await call('login', credentials)).status, 401)
})

test('a second server can use the saved account but never the old session or a plaintext password', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'pitchwick-local-accounts-'))
  const file = join(dir, 'accounts.sqlite')
  const env = { PITCHWICK_ACCOUNTS_DB: file }
  try {
    const first = await api(t, env)
    const created = await first('register', credentials)
    assert.equal(created.status, 200)
    assert.equal((await readFile(file)).includes(credentials.password), false)
    const second = await api(t, env)
    assert.deepEqual((await second('session', undefined, created.cookie)).data, guest)
    assert.deepEqual((await second('login', credentials)).data, created.data)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})
