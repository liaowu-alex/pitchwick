export type User = { id: string; name: string; email: string; provider?: 'local' | 'google' }
// configured describes Google only. Local access is advertised separately.
export type Session = {
  configured: boolean
  local?: boolean
  user: User | null
  unavailable?: boolean
}
export const guest: Session = { configured: false, user: null }

export class AccountError extends Error {
  status: number
  constructor(status: number) {
    super('Account request failed')
    this.status = status
  }
}

async function request(action: string, body?: object) {
  const response = await fetch('/api/auth/' + action, {
    method: body ? 'POST' : 'GET',
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body: body ? JSON.stringify(body) : undefined,
    cache: 'no-store',
    credentials: 'same-origin',
    redirect: 'error',
    signal: AbortSignal.timeout(action === 'google' ? 30000 : 6000),
  })
  if (!response.ok) throw new AccountError(response.status)
  return response.json()
}

export async function readSession(): Promise<Session> {
  const { configured, local, user } = await request('session')
  if (
    typeof configured !== 'boolean' ||
    (local !== undefined && typeof local !== 'boolean') ||
    (user !== null &&
      (!user ||
        (user.provider === 'local'
          ? !local || !user.name || user.email !== ''
          : !configured ||
            (user.provider !== undefined && user.provider !== 'google') ||
            !user.email) ||
        typeof user.id !== 'string' ||
        !/^[a-f0-9]{64}$/.test(user.id) ||
        typeof user.name !== 'string' ||
        typeof user.email !== 'string'))
  )
    throw Error('Invalid account')
  return local ? { configured, local, user } : { configured, user }
}

export type LocalLogin = { action: 'login' | 'register'; username: string; password: string }

export async function changeSession(credential?: string | LocalLogin) {
  const signingIn = credential !== undefined
  if (signingIn && !credential) throw Error('Missing credential')
  const { user } = !signingIn
    ? await request('logout', {})
    : typeof credential === 'string'
      ? await request('google', { credential })
      : await request(credential.action, {
          username: credential.username.trim(),
          password: credential.password,
        })
  // Verify the browser accepted the HttpOnly cookie before switching databases.
  const current = await readSession()
  if (
    signingIn
      ? !current.user ||
        current.user.id !== user?.id ||
        (current.user.provider === 'local') !== (typeof credential === 'object')
      : current.user !== null
  )
    throw Error('Session change could not be confirmed')
  return current
}

type GoogleIdentity = {
  initialize: (options: {
    client_id: string
    nonce: string
    auto_select: false
    ux_mode: 'popup'
    callback: (response: { credential: string }) => void
  }) => void
  renderButton: (
    target: HTMLElement,
    options: {
      type: 'standard'
      size: 'large'
      theme: 'outline'
      text: 'continue_with'
      locale: string
    },
  ) => void
  disableAutoSelect: () => void
}

const identity = () =>
  (window as Window & { google?: { accounts: { id: GoogleIdentity } } }).google?.accounts?.id

let library: Promise<GoogleIdentity> | undefined
export function googleIdentity() {
  const loaded = identity()
  if (loaded) return Promise.resolve(loaded)
  if (library) return library
  library = new Promise<GoogleIdentity>((resolve, reject) => {
    const script = document.createElement('script')
    const fail = () => {
      clearTimeout(timer)
      script.remove()
      library = undefined
      reject(Error('Unable to load Google Identity Services'))
    }
    const timer = window.setTimeout(fail, 15000)
    script.async = true
    script.src = 'https://accounts.google.com/gsi/client'
    script.onerror = fail
    script.onload = () => {
      clearTimeout(timer)
      const client = identity()
      if (client) resolve(client)
      else fail()
    }
    document.head.append(script)
  })
  return library
}

export function stopAutoSignIn() {
  identity()?.disableAutoSelect()
}

export async function challenge(): Promise<{ clientId: string; nonce: string }> {
  const data = await request('challenge', {})
  if (!data?.clientId || !data?.nonce) throw Error('Missing sign-in challenge')
  return data
}
