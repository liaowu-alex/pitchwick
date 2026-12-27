import { useEffect, useRef, useState, type FormEvent } from 'react'
import { ArrowRight, Eye, EyeOff } from 'lucide-react'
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
    // Load the provider only on the sign-in page when Google is enabled.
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
        <div className="acct-error" role="alert">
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
  const [usernameError, setUsernameError] = useState('')
  const [passwordError, setPasswordError] = useState('')
  const password = useRef<HTMLInputElement>(null)
  const username = useRef<HTMLInputElement>(null)
  const rule = t(
    '3–32 位，以英文字母或数字开头，可使用点、下划线和短横线。',
    'Use 3–32 characters. Start with a letter or number. Dots, hyphens and underscores are allowed.',
  )
  const length = t('密码需为 12–128 个字符。', 'Use 12–128 characters.')
  function switchForm() {
    warn('')
    setUsernameError('')
    setPasswordError('')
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
    const size = [...secret].length
    const nameIssue = !name
      ? t('请输入用户名。', 'Enter your username.')
      : /^[A-Za-z0-9][A-Za-z0-9._-]{2,31}$/.test(name)
        ? ''
        : rule
    const passwordIssue = !secret
      ? t('请输入密码。', 'Enter your password.')
      : size < 12 || size > 128
        ? length
        : ''
    setUsernameError(nameIssue)
    setPasswordError(passwordIssue)
    warn('')
    if (nameIssue || passwordIssue) {
      const field = nameIssue ? username : password
      field.current?.focus()
      return
    }
    setPending(true)
    try {
      await onSession({ action: register ? 'register' : 'login', username: name, password: secret })
    } catch (err) {
      setPending(false)
      const code = err instanceof AccountError ? err.status : 0
      if (code === 401) warn(t('用户名或密码不正确。', 'Incorrect username or password.'))
      else if (code === 409) {
        username.current?.focus()
        setUsernameError(
          t(
            '此用户名已存在，请直接登录或换个用户名。',
            'Username taken. Sign in or choose another name.',
          ),
        )
      } else if (code === 429)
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
        <form className="acct-form" onSubmit={submit} noValidate>
          <div className="acct-field">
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
              placeholder={
                register
                  ? t('设置用户名', 'Choose a username')
                  : t('输入用户名', 'Enter your username')
              }
              aria-invalid={!!usernameError}
              aria-describedby={usernameError || register ? 'acct-user-help' : undefined}
              onChange={() => {
                setUsernameError('')
                warn('')
              }}
            />
            {usernameError ? (
              <small id="acct-user-help" className="acct-error" role="alert">
                {usernameError}
              </small>
            ) : (
              register && <small id="acct-user-help">{rule}</small>
            )}
          </div>
          <div className="acct-field">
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
                  register
                    ? t('设置密码', 'Choose a password')
                    : t('输入密码', 'Enter your password')
                }
                readOnly={pending}
                aria-invalid={!!passwordError}
                aria-describedby={passwordError || register ? 'acct-password-help' : undefined}
                onChange={() => {
                  setPasswordError('')
                  warn('')
                }}
              />
              <button
                type="button"
                className="acct-x"
                aria-label={
                  visible ? t('隐藏密码', 'Hide password') : t('显示密码', 'Show password')
                }
                disabled={pending}
                onClick={() => reveal(!visible)}
              >
                {visible ? <EyeOff /> : <Eye />}
              </button>
            </div>
            {passwordError ? (
              <small id="acct-password-help" className="acct-error" role="alert">
                {passwordError}
              </small>
            ) : (
              register && <small id="acct-password-help">{length}</small>
            )}
          </div>
          {error && (
            <p className="acct-error" role="alert">
              {error}
            </p>
          )}
          <button className="acct-submit" disabled={pending} type="submit">
            {pending
              ? t('正在连接…', 'Connecting…')
              : register
                ? t('创建账号并登录', 'Create account and sign in')
                : t('登录', 'Sign in')}
            {!pending && <ArrowRight size={16} aria-hidden="true" />}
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
