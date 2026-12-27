import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import type { Lang } from './types.ts'
import type { AccountProps } from './Account.tsx'
import { AccountError, challenge, googleIdentity } from './session.ts'

type Props = AccountProps & {
  lang: Lang
  pending: boolean
  setPending: (flag: boolean) => void
  register: boolean
  setRegister: (flag: boolean) => void
}

function GoogleButton({ onSession, lang, pending, setPending }: Props) {
  const button = useRef<HTMLDivElement>(null)
  const [attempt, retry] = useState(0)
  const [ready, setReady] = useState(false)
  const [failed, setFailed] = useState(false)
  const t = (zh: string, en: string) => (lang === 'zh' ? zh : en)

  useEffect(() => {
    const node = button.current!
    let active = true
    let consumed = false
    setFailed(false)
    setReady(false)
    // Load the provider only when the sign-in dialog is open and Google is enabled.
    Promise.all([googleIdentity(), challenge()])
      .then(([google, params]) => {
        if (!active) return
        google.initialize({
          client_id: params.clientId,
          auto_select: false,
          nonce: params.nonce,
          ux_mode: 'popup',
          callback: ({ credential }) => {
            if (!active || consumed) return
            consumed = true
            if (!credential) return setFailed(true)
            setPending(true)
            void onSession(credential).catch(() => {
              if (active) {
                setPending(false)
                setFailed(true)
              }
            })
          },
        })
        google.renderButton(node, {
          type: 'standard',
          size: 'large',
          theme: 'outline',
          text: 'continue_with',
          locale: lang === 'zh' ? 'zh_CN' : 'en',
        })
        setReady(true)
      })
      .catch(() => {
        if (active) setFailed(true)
      })
    return () => {
      active = false
      node.replaceChildren()
    }
  }, [attempt, lang])
  return (
    <>
      <div className="acct-provider" ref={button} hidden={pending || failed} />
      {failed ? (
        <div role="alert">
          {t('Google 登录失败。', 'Google sign-in failed.')}{' '}
          <button className="acct-link" onClick={() => retry(attempt + 1)} disabled={pending}>
            {t('重试', 'Try again')}
          </button>
        </div>
      ) : !ready && !pending ? (
        <small role="status">{t('正在连接 Google…', 'Connecting to Google…')}</small>
      ) : null}
    </>
  )
}

export function LoginForm(props: Props) {
  const { session, onSession, lang, register, setRegister, pending, setPending } = props
  const t = (zh: string, en: string) => (lang === 'zh' ? zh : en)
  const [visible, reveal] = useState(false)
  const [error, warn] = useState('')
  const password = useRef<HTMLInputElement>(null)
  const username = useRef<HTMLInputElement>(null)
  const rule = t(
    '用户名限 3–32 位，以英文字母或数字开头，可包含点、下划线和短横线。',
    'Use 3–32 letters, numbers, dots, underscores or hyphens. Start with a letter or number.',
  )
  const length = t('密码需为 12–128 个字符。', 'Use 12–128 characters.')
  function switchForm() {
    warn('')
    reveal(false)
    if (password.current) password.current.value = ''
    setRegister(!register)
    username.current?.focus()
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (pending) return
    const name = username.current!.value.trim()
    const secret = password.current!.value
    if (!/^[A-Za-z0-9][A-Za-z0-9._-]{2,31}$/.test(name)) {
      username.current?.focus()
      return warn(rule)
    }
    if ([...secret].length < 12 || [...secret].length > 128) {
      password.current?.focus()
      return warn(length)
    }
    setPending(true)
    warn('')
    try {
      await onSession({ action: register ? 'register' : 'login', username: name, password: secret })
    } catch (err) {
      setPending(false)
      const code = err instanceof AccountError ? err.status : 0
      if (code === 401) warn(t('用户名或密码不正确。', 'Incorrect username or password.'))
      else if (code === 409)
        warn(
          t(
            '此用户名已存在，请直接登录或换个用户名。',
            'Username taken. Sign in or choose another name.',
          ),
        )
      else if (code === 429)
        warn(t('尝试次数过多，请稍后再试。', 'Too many attempts. Please try again later.'))
      else if (code === 400)
        warn(t('请核对用户名和密码格式。', 'Check your username and password.'))
      else
        warn(
          t(
            '未能确认登录，请检查连接和 Cookie 设置。',
            'Could not confirm sign-in. Check your connection and browser cookies.',
          ),
        )
    }
  }

  return (
    <>
      {session.configured && !register && (
        <>
          <GoogleButton {...props} />
          {session.local && (
            <div className="acct-separator">{t('或使用本机账号', 'or use a local account')}</div>
          )}
        </>
      )}
      {session.local && (
        <form className="acct-form" onSubmit={submit}>
          <label htmlFor="acct-user">{t('用户名', 'Username')}</label>
          <input
            type="text"
            id="acct-user"
            name="username"
            autoComplete="username"
            ref={username}
            required
            autoCapitalize="none"
            spellCheck={false}
            readOnly={pending}
            placeholder={t('输入本机用户名', 'Local username')}
          />
          {register && <small>{rule}</small>}
          <label htmlFor="acct-password">{t('密码', 'Password')}</label>
          <div className="acct-password">
            <input
              id="acct-password"
              name="password"
              type={visible ? 'text' : 'password'}
              autoComplete={register ? 'new-password' : 'current-password'}
              ref={password}
              required
              placeholder={
                register ? t('设置密码', 'Choose a password') : t('输入密码', 'Enter your password')
              }
              readOnly={pending}
            />
            <button
              type="button"
              className="acct-x"
              aria-label={visible ? t('隐藏密码', 'Hide password') : t('显示密码', 'Show password')}
              disabled={pending}
              onClick={() => reveal(!visible)}
            >
              {visible ? <EyeOff /> : <Eye />}
            </button>
          </div>
          {register && <small>{length}</small>}
          {error && <p role="alert">{error}</p>}
          <button className="acct-submit" disabled={pending} type="submit">
            {pending
              ? t('正在连接…', 'Connecting…')
              : register
                ? t('创建账号并登录', 'Create account and sign in')
                : t('登录', 'Sign in')}
          </button>
          <div className="acct-switch">
            {register ? t('已有账号？', 'Already have an account?') : t('首次使用？', 'New here?')}{' '}
            <button className="acct-link" type="button" onClick={switchForm} disabled={pending}>
              {register ? t('登录', 'Sign in') : t('创建账号', 'Create account')}
            </button>
          </div>
        </form>
      )}
    </>
  )
}
