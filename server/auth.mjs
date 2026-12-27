import { createHash, randomBytes } from 'node:crypto'
import { OAuth2Client } from 'google-auth-library'
import { RequestError } from './model.mjs'

const challengeTTL = 5 * 60
const sessionTTL = 2 * 60 * 60
const key = () => randomBytes(32).toString('base64url')
const invalid = () => new RequestError(401, 'Google sign-in failed. Please try again.')

// The local server is restricted to HTTP loopback. Cookies are host-only and port-namespaced.
export function cookies(req, res) {
  const prefix = 'pitchwick_' + req.socket.localPort + '_'
  const values = (req.headers.cookie || '').split(/;\s*/)
  return {
    get(name) {
      const start = prefix + name + '='
      return values.find((pair) => pair.startsWith(start))?.slice(start.length)
    },
    set(name, value, seconds, path = '/api/auth') {
      const secure = req.socket.encrypted ? '; Secure' : ''
      res.appendHeader(
        'Set-Cookie',
        prefix +
          name +
          '=' +
          value +
          '; Path=' +
          path +
          '; HttpOnly; SameSite=Strict; Max-Age=' +
          seconds +
          secure,
      )
    },
  }
}

function store(ttl) {
  const records = new Map()
  return {
    get(id) {
      const record = records.get(id)
      if (record && record.expires > Date.now()) return record.value
      records.delete(id)
    },
    put(value) {
      const now = Date.now()
      for (const [id, record] of records) {
        if (record.expires <= now) records.delete(id)
      }
      if (records.size >= 256) records.delete(records.keys().next().value)
      const id = key()
      records.set(id, { value, expires: now + ttl * 1000 })
      return id
    },
    remove: (id) => records.delete(id),
  }
}

async function verify(client, clientId, credential, nonce) {
  let claims
  try {
    const ticket = await client.verifyIdToken({ idToken: credential, audience: clientId })
    claims = ticket.getPayload()
  } catch {
    // Provider errors can include the original credential.
    throw invalid()
  }
  if (
    !claims ||
    claims.nonce !== nonce ||
    claims.aud !== clientId ||
    !['accounts.google.com', 'https://accounts.google.com'].includes(claims.iss) ||
    !Number.isFinite(claims.exp) ||
    claims.exp * 1000 <= Date.now() ||
    typeof claims.sub !== 'string' ||
    !claims.sub.trim() ||
    claims.sub.length > 255 ||
    claims.email_verified !== true ||
    typeof claims.email !== 'string' ||
    !claims.email.trim() ||
    claims.email.length > 320
  )
    throw invalid()
  return {
    id: createHash('sha256')
      .update('pitchwick:google:' + claims.sub)
      .digest('hex'),
    name: typeof claims.name === 'string' ? claims.name.trim().slice(0, 120) : '',
    email: claims.email,
  }
}

export function googleAuth(env, local) {
  const clientId = env.PITCHWICK_GOOGLE_CLIENT_ID?.trim() || ''
  const configured = /^\d+(?:-[a-zA-Z0-9_-]+)?\.apps\.googleusercontent\.com$/.test(clientId)
  const client = configured ? new OAuth2Client(clientId) : null
  const challenges = store(challengeTTL)
  const sessions = store(sessionTTL)

  // Never charge a guest or another account when a signed-in tab goes stale.
  // The header can reject a request, but cannot identify or authenticate a user.
  function toolPrincipal(req, res) {
    const token = cookies(req, res).get('session')
    const user = sessions.get(token)
    const expected = req.headers['x-pitchwick-account']
    if ((token && !user) || (expected !== undefined && expected !== (user?.id ?? 'guest')))
      throw new RequestError(401, 'Account changed. Refresh the workspace.')
    if (!user) return null
    const prefix = user.provider === 'local' ? 'local:' : 'google:'
    return { owner: prefix + user.id, binding: token }
  }

  async function handle(path, req, res, jsonBody) {
    const cookie = cookies(req, res)
    const sessionId = cookie.get('session')
    const challengeId = cookie.get('challenge')
    if (path === '/api/auth/session' && req.method === 'GET') {
      const user = sessions.get(sessionId) ?? null
      if (sessionId && !user) cookie.set('session', '', 0, '/api')
      return { configured, local: !!local, user }
    }
    if (req.method !== 'POST') throw new RequestError(405, 'Method not allowed')
    const body = await jsonBody(req)
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      throw new RequestError(400, 'Expected a JSON object')
    }
    if (path === '/api/auth/logout') {
      sessions.remove(sessionId)
      challenges.remove(challengeId)
      cookie.set('session', '', 0, '/api')
      cookie.set('challenge', '', 0)
      return { user: null }
    }
    function signIn(user) {
      challenges.remove(challengeId)
      sessions.remove(sessionId)
      cookie.set('challenge', '', 0)
      cookie.set('session', sessions.put(user), sessionTTL, '/api')
      return { user }
    }
    if (path === '/api/auth/register' || path === '/api/auth/login') {
      if (!local) throw new RequestError(503, 'Local accounts are disabled.')
      const user = await local.authenticate(body, path === '/api/auth/register')
      if (res.destroyed) return
      return signIn(user)
    }
    if (!client) throw new RequestError(503, 'Google sign-in is not configured')
    if (path === '/api/auth/challenge') {
      challenges.remove(challengeId)
      const nonce = key()
      cookie.set('challenge', challenges.put({ nonce, used: false }), challengeTTL)
      return { clientId, nonce }
    }
    if (path !== '/api/auth/google') throw new RequestError(404, 'Unknown sign-in operation')
    const challenge = challenges.get(challengeId)
    if (!challenge || challenge.used) throw invalid()
    // Consume before yielding to the verifier so two simultaneous requests cannot both succeed.
    challenge.used = true
    if (typeof body.credential !== 'string' || !body.credential || body.credential.length > 16384) {
      throw new RequestError(400, 'Invalid credential')
    }
    const user = await verify(client, clientId, body.credential, challenge.nonce)
    if (challenges.get(challengeId) !== challenge || res.destroyed) throw invalid()
    return signIn(user)
  }
  return { configured, handle, toolPrincipal }
}
