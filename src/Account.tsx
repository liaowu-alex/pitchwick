import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { CheckCircle2, ChevronDown, CircleUserRound, LogIn, LogOut, X } from 'lucide-react'
import type { Lang } from './types.ts'
import {
  changeSession,
  guest,
  readSession,
  stopAutoSignIn,
  type LocalLogin,
  type Session,
} from './session.ts'
import { interfaceLanguage } from './files.ts'
import { mediaUrl } from './embedded.ts'
import { LoginForm } from './LoginForm.tsx'
import './account.css'

export type AccountProps = {
  session: Session
  onSession: (credential?: string | LocalLogin) => Promise<void>
}
const standalone = location.protocol === 'file:'
const hintKey = 'pitchwick-guest-prompt'

export function SessionBoundary({ children }: { children: (p: AccountProps) => ReactNode }) {
  const [session, setSession] = useState<Session | null>(standalone ? guest : null)
  const [expired, setExpired] = useState(false)
  const [notice, setNotice] = useState('')
  const revision = useRef(0)
  const changing = useRef(false)
  const zh = interfaceLanguage() === 'zh'
  useEffect(() => {
    if (!notice) return
    const timer = window.setTimeout(() => setNotice(''), 4000)
    return () => clearTimeout(timer)
  }, [notice])

  useEffect(() => {
    if (standalone || expired) return
    let live = true
    async function refresh() {
      if (changing.current) return
      const seq = ++revision.current
      try {
        const next = await readSession()
        if (!live || seq !== revision.current) return
        if (!session) setSession(next)
        else if (session.user?.id !== next.user?.id) setExpired(true)
        else if (
          session.unavailable ||
          next.configured !== session.configured ||
          next.local !== session.local
        )
          setSession(next)
      } catch {
        if (live && !session) setSession({ ...guest, unavailable: true })
      }
    }
    if (!session) void refresh()
    const timer = window.setInterval(refresh, 60_000)
    window.addEventListener('focus', refresh)
    const channel =
      typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('pitchwick-session') : null
    channel?.addEventListener('message', refresh)
    return () => {
      live = false
      window.clearInterval(timer)
      window.removeEventListener('focus', refresh)
      channel?.close()
    }
  }, [session, expired])

  async function onSession(credential?: string | LocalLogin) {
    if (changing.current) throw Error('Session change in progress')
    changing.current = true
    revision.current++
    try {
      const next = await changeSession(credential)
      if (!next.user && session?.user?.provider !== 'local') stopAutoSignIn()
      setExpired(false)
      setSession(next)
      const zh = interfaceLanguage() === 'zh'
      const name = next.user?.name || next.user?.email
      setNotice(
        next.user
          ? (zh ? '已登录 · ' : 'Signed in as ') + name
          : zh
            ? '已退出登录，已返回访客工作区。'
            : 'Signed out. You’re back in the guest workspace.',
      )
      if (typeof BroadcastChannel !== 'undefined') {
        const channel = new BroadcastChannel('pitchwick-session')
        channel.postMessage('refresh')
        channel.close()
      }
    } finally {
      changing.current = false
    }
  }
  if (!session) return <main className="loading">Pitchwick</main>
  if (expired)
    return (
      <main className="loading" role="alert">
        <div>
          <p>
            {zh
              ? '登录已过期或账号已切换，请重新打开工作区。'
              : 'Your session expired or changed in another tab.'}
          </p>
          <button className="primary" onClick={() => location.reload()}>
            {zh ? '重新打开工作区' : 'Reopen workspace'}
          </button>
        </div>
      </main>
    )
  return (
    <>
      {children({ session, onSession })}
      {notice && (
        <div className="acct-toast" role="status">
          <CheckCircle2 aria-hidden /> {notice}
        </div>
      )}
    </>
  )
}

function showHint() {
  try {
    return !sessionStorage.getItem(hintKey)
  } catch {
    return false
  }
}
function dismissHint() {
  try {
    sessionStorage.setItem(hintKey, '1')
  } catch {
    // Storage can be blocked in a private window.
  }
}

type Props = AccountProps & {
  lang: Lang
  disabled: boolean
  unsaved: boolean
  editor?: boolean
  onOpen?: () => void
}
export function Account({ session, onSession, lang, disabled, unsaved, editor, onOpen }: Props) {
  const { user, configured, local } = session
  const [open, show] = useState(false)
  const [hint, setHint] = useState(() => !editor && !user && !!(configured || local) && showHint())
  const anchor = useRef<HTMLDivElement>(null)
  const t = (zh: string, en: string) => (lang === 'zh' ? zh : en)
  const name = user?.name || user?.email
  const label = user
    ? t('我的账号', 'My account') + ' · ' + name
    : standalone
      ? t('离线工作区', 'Offline workspace')
      : t('登录', 'Sign in')
  function hideHint() {
    setHint(false)
    dismissHint()
  }
  useEffect(() => {
    if (!hint) return
    const outside = (e: Event) => {
      if (!anchor.current?.contains(e.target as Node)) hideHint()
    }
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') hideHint()
    }
    document.addEventListener('pointerdown', outside, true)
    document.addEventListener('focusin', outside)
    document.addEventListener('keydown', key)
    return () => {
      document.removeEventListener('pointerdown', outside, true)
      document.removeEventListener('focusin', outside)
      document.removeEventListener('keydown', key)
    }
  }, [hint])
  function launch() {
    hideHint()
    onOpen?.()
    show(true)
  }
  return (
    <div className="acct-anchor" ref={anchor}>
      <button
        className={'acct-trigger' + (!user && !standalone ? ' acct-login' : '')}
        onClick={launch}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={label}
        disabled={disabled}
        title={label}
      >
        {user ? (
          <span className="acct-initial">{name?.slice(0, 1).toUpperCase()}</span>
        ) : standalone ? (
          <CircleUserRound />
        ) : (
          <LogIn />
        )}
        <span className="acct-label">{name || (standalone ? t('离线', 'Offline') : label)}</span>
        {user && <ChevronDown />}
      </button>
      {hint && !open && !disabled && (
        <div className="acct-hint" role="region" aria-label={t('访客提示', 'Guest workspace')}>
          <div className="acct-heading">
            <strong>{t('你正在以访客身份使用', 'You’re in guest mode')}</strong>
            <button
              className="acct-x"
              aria-label={t('关闭提示', 'Dismiss reminder')}
              onClick={hideHint}
            >
              <X />
            </button>
          </div>
          <p>
            {t(
              '登录后可打开自己的项目和对话。访客草稿会留在这里。',
              'Sign in to open your own projects and chats. Guest drafts stay here.',
            )}
          </p>
          <div className="acct-hint-actions">
            <button onClick={launch}>{t('登录', 'Sign in')}</button>
            <button onClick={hideHint}>{t('继续以访客身份使用', 'Continue as guest')}</button>
          </div>
        </div>
      )}
      {open &&
        createPortal(
          <AccountDialog {...{ session, onSession, lang, unsaved }} close={() => show(false)} />,
          document.body,
        )}
    </div>
  )
}

function AccountDialog({
  session,
  onSession,
  lang,
  unsaved,
  close,
}: Omit<Props, 'disabled'> & { close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [pending, setPending] = useState(false)
  const [failed, setFailed] = useState(false)
  const [register, setRegister] = useState(false)
  const { user, local, configured } = session
  const t = (zh: string, en: string) => (lang === 'zh' ? zh : en)
  const title = user
    ? t('我的账号', 'My account')
    : standalone
      ? t('离线工作区', 'Offline workspace')
      : register
        ? t('创建本机账号', 'Create a local account')
        : t('登录', 'Sign in')

  useEffect(() => {
    const el = dialog.current!
    el.showModal()
    return () => el.close()
  }, [])

  async function signOut() {
    if (pending) return
    setPending(true)
    setFailed(false)
    try {
      await onSession()
    } catch {
      setPending(false)
      setFailed(true)
    }
  }
  return (
    <dialog
      className="acct-modal"
      lang={lang}
      aria-labelledby="acct-title"
      ref={dialog}
      onCancel={(e) => {
        e.preventDefault()
        if (!pending) close()
      }}
      onClick={(event) => {
        if (event.target === dialog.current && !pending) close()
      }}
    >
      <div className="acct-content">
        <div className="acct-heading">
          <h2 id="acct-title">{title}</h2>
          <button
            className="acct-x"
            aria-label={t('关闭', 'Close')}
            disabled={pending}
            onClick={close}
          >
            <X />
          </button>
        </div>
        {user && (
          <div className="acct-identity">
            <span className="acct-initial">
              {(user.name || user.email).slice(0, 1).toUpperCase()}
            </span>
            <div>
              <strong>{user.name || user.email}</strong>
              {user.email && <small>{user.email}</small>}
              <small>
                {user.provider === 'local' ? t('本机账号', 'Local account') : 'Google'} ·{' '}
                {t('已登录', 'Signed in')}
              </small>
            </div>
          </div>
        )}
        {standalone ? (
          <p>
            {t(
              '离线版仅支持访客。请在本机服务中登录，离线项目保存在当前浏览器中。',
              'The offline file supports guest access only. Open the local server to sign in. Offline projects stay in this browser.',
            )}
          </p>
        ) : user ? (
          <p>
            {t(
              '退出后将返回访客工作区。在这个浏览器重新登录同一账号，即可打开原有项目和对话。',
              'Signing out returns you to the guest workspace. Sign back in on this browser to reopen your projects and chats.',
            )}
          </p>
        ) : !configured && !local ? (
          <p role="alert">
            {t(
              '账号服务暂不可用，请检查本机服务。你仍可继续以访客身份使用。',
              'Sign-in is unavailable. Check the local server or continue as a guest.',
            )}
          </p>
        ) : (
          <p>
            {register
              ? t(
                  '账号仅在这台电脑上可用。请设置一个独立密码，访客草稿不会迁移。',
                  'This account works on this computer. Use a unique password. Guest drafts stay separate.',
                )
              : t(
                  '登录以打开个人工作区，访客草稿会单独保留。',
                  'Open your workspace on this browser. Guest drafts stay separate.',
                )}
          </p>
        )}
        {unsaved && !standalone && (
          <p className="acct-warning">
            {t(
              '切换工作区将关闭未保存的内容。请先保存需要的版本。',
              'Switching workspaces closes unsaved work. Save any changes you want to keep first.',
            )}
          </p>
        )}
        {user ? (
          <>
            {failed && (
              <p role="alert">
                {t(
                  '未能确认退出，请检查连接并重试。',
                  'Could not confirm sign-out. Check your connection and try again.',
                )}
              </p>
            )}
            <button className="acct-out" onClick={signOut} disabled={pending}>
              <LogOut /> {pending ? t('正在退出…', 'Signing out…') : t('退出登录', 'Sign out')}
            </button>
          </>
        ) : (
          <>
            {(local || configured) && (
              <LoginForm
                {...{ session, onSession, lang, register, setRegister, pending, setPending }}
              />
            )}
            <button className="acct-guest" disabled={pending} onClick={close}>
              {t('继续以访客身份使用', 'Continue as guest')}
            </button>
          </>
        )}
        <details className="acct-about">
          <summary>{t('关于此工作区', 'About this workspace')}</summary>
          {!standalone && !configured && (
            <p>
              {t('尚未配置 Google 登录。在 ', 'Google sign-in is not configured. In ')}
              <a
                href="https://console.cloud.google.com/auth/clients"
                target="_blank"
                rel="noopener noreferrer"
              >
                Google Cloud ↗
              </a>
              {t(
                ' 创建 Web 客户端，添加以下 JavaScript 来源。',
                ', create a web client and authorize this JavaScript origin.',
              )}
              <code>{location.origin}</code>
              {t(
                '在 .env 中设置 PITCHWICK_GOOGLE_CLIENT_ID 后重启本机服务。',
                'Set PITCHWICK_GOOGLE_CLIENT_ID in .env and restart the server.',
              )}
            </p>
          )}
          <small>
            {t('界面使用小米 MiSans 字体。', 'Pitchwick uses MiSans by Xiaomi.')}{' '}
            <a href={mediaUrl('/licenses/MiSans-License.pdf')} download="MiSans-License.pdf">
              {t('字体许可', 'Font license')}
            </a>
          </small>
        </details>
      </div>
    </dialog>
  )
}
