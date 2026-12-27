import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import {
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  CircleUserRound,
  LogIn,
  LogOut,
  Monitor,
  RefreshCw,
  TriangleAlert,
} from 'lucide-react'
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
import { MarketPreview } from './MarketPreview.tsx'
import './account.css'

export type AccountProps = {
  session: Session
  onSession: (credential?: string | LocalLogin) => Promise<void>
}
const standalone = location.protocol === 'file:'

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
  if (!session)
    return (
      <main className="acct-wait" aria-busy="true">
        <Wordmark />
      </main>
    )
  if (expired)
    return (
      <main className="acct-wait" role="alert">
        <Wordmark />
        <div>
          <p>
            {zh
              ? '登录已过期或账号已切换，请重新打开工作区。'
              : 'Your session expired or changed in another tab.'}
          </p>
          <button className="acct-submit" onClick={() => location.reload()}>
            <RefreshCw />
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

type Props = AccountProps & {
  lang: Lang
  disabled: boolean
  unsaved: boolean
  editor?: boolean
  onOpen?: () => void
}
function Wordmark() {
  return (
    <div className="logo">
      <img src={mediaUrl('/mark.svg')} alt="Pitchwick" />
    </div>
  )
}

function License({ lang }: { lang: Lang }) {
  return (
    <a
      className="acct-license"
      href={mediaUrl('/licenses/MiSans-License.pdf')}
      download="MiSans-License.pdf"
    >
      {lang === 'zh' ? '小米 MiSans 字体许可' : 'Xiaomi MiSans license'}
    </a>
  )
}

function Warning({ lang }: { lang: Lang }) {
  return (
    <p className="acct-warning">
      <TriangleAlert aria-hidden />
      {lang === 'zh'
        ? '切换工作区会关闭未保存的内容。请先返回保存。'
        : 'Switching workspaces closes unsaved changes. Go back to save them first.'}
    </p>
  )
}

export function Account(props: Props) {
  const {
    session: { user },
    lang,
    disabled,
    onOpen,
  } = props
  const [open, show] = useState(false)
  const trigger = useRef<HTMLButtonElement>(null)
  const t = (zh: string, en: string) => (lang === 'zh' ? zh : en)
  const name = user?.name || user?.email
  const label = user
    ? t('我的账号', 'My account') + ' · ' + name
    : standalone
      ? t('离线工作区', 'Offline workspace')
      : t('登录', 'Sign in')
  const page = !user && !standalone
  return (
    <div className="acct-anchor">
      <button
        ref={trigger}
        className={'acct-trigger' + (page ? ' acct-login' : '')}
        onClick={() => {
          if (!open) onOpen?.()
          show(!open)
        }}
        aria-expanded={page ? undefined : open}
        aria-controls={open ? 'acct-view' : undefined}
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
      {open &&
        (page ? (
          createPortal(<SignInPage {...props} close={() => show(false)} />, document.body)
        ) : (
          <AccountPanel
            {...props}
            close={() => show(false)}
            restoreFocus={() => trigger.current?.focus()}
          />
        ))}
    </div>
  )
}

function SignInPage({
  session,
  onSession,
  lang,
  unsaved,
  close,
  editor,
}: Props & { close: () => void }) {
  const [pending, setPending] = useState(false)
  const [register, setRegister] = useState(false)
  const page = useRef<HTMLElement>(null)
  const busy = useRef(false)
  const t = (zh: string, en: string) => (lang === 'zh' ? zh : en)
  const available = session.local || session.configured
  const title = !available
    ? t('登录暂不可用', 'Sign-in unavailable')
    : register
      ? t('创建本机账号', 'Create a local account')
      : t('欢迎回来', 'Welcome back')
  const back = editor ? t('返回编辑器', 'Back to editor') : t('返回工作区', 'Back to workspace')
  useLayoutEffect(() => {
    busy.current = pending
  }, [pending])

  // Keep unsent text, selections and editor state mounted behind this page.
  useLayoutEffect(() => {
    const root = document.getElementById('root')!
    const previous = document.activeElement
    root.inert = true
    page.current?.focus({ preventScroll: true })
    const marker = { ...history.state, pitchwickSignIn: Date.now() }
    history.pushState(marker, '')
    const back = () => {
      if (busy.current) history.pushState(marker, '')
      else close()
    }
    window.addEventListener('popstate', back)
    return () => {
      window.removeEventListener('popstate', back)
      if (history.state?.pitchwickSignIn === marker.pitchwickSignIn) history.back()
      root.inert = false
      if (previous instanceof HTMLElement && previous.isConnected)
        previous.focus({ preventScroll: true })
    }
  }, [])
  useEffect(() => {
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.stopPropagation()
      if (!pending) close()
    }
    document.addEventListener('keydown', escape)
    return () => document.removeEventListener('keydown', escape)
  }, [pending, close])

  return (
    <main
      id="acct-view"
      className="acct-page"
      ref={page}
      lang={lang}
      tabIndex={-1}
      aria-labelledby="acct-title"
    >
      <div className="acct-side">
        <header className="acct-nav">
          <Wordmark />
          <button disabled={pending} onClick={close} aria-label={back}>
            <ArrowLeft aria-hidden />
            <span>{back}</span>
            <span>{t('返回', 'Back')}</span>
          </button>
        </header>
        <section className="acct-center">
          <div className="acct-entry">
            <div className="acct-heading">
              <h1 id="acct-title">{title}</h1>
              <p>
                {!available
                  ? t(
                      '请检查本机服务。你也可以返回工作区，继续以访客身份创作。',
                      'Check the local server or return to your workspace to continue as a guest.',
                    )
                  : register
                    ? t(
                        '账号仅在此服务上可用。访客草稿会单独保留。',
                        'Your account belongs to this server. Your guest drafts stay separate.',
                      )
                    : t(
                        '登录后继续编辑你的项目，查看历史对话。',
                        'Sign in to reopen your projects and chats.',
                      )}
              </p>
            </div>
            {unsaved && available && <Warning lang={lang} />}
            {available ? (
              <LoginForm
                {...{ session, onSession, lang, register, setRegister, pending, setPending }}
              />
            ) : (
              <button className="acct-submit" onClick={close}>
                {t('继续以访客身份使用', 'Continue as guest')}
              </button>
            )}
          </div>
        </section>
        <footer className="acct-foot">
          <span>
            <Monitor aria-hidden />
            {t('访客草稿留在当前浏览器', 'Guest drafts stay in this browser')}
          </span>
          <License lang={lang} />
        </footer>
      </div>
      <MarketPreview lang={lang} />
    </main>
  )
}

function AccountPanel({
  session: { user },
  lang,
  unsaved,
  onSession,
  close,
  restoreFocus,
}: Props & { close: () => void; restoreFocus: () => void }) {
  const [pending, setPending] = useState(false)
  const [failed, setFailed] = useState(false)
  const panel = useRef<HTMLElement>(null)
  const t = (zh: string, en: string) => (lang === 'zh' ? zh : en)
  useEffect(() => {
    const anchor = panel.current?.parentElement
    const outside = (event: Event) => {
      if (!pending && !anchor?.contains(event.target as Node)) close()
    }
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.stopPropagation()
      if (!pending) {
        close()
        restoreFocus()
      }
    }
    document.addEventListener('pointerdown', outside, true)
    document.addEventListener('focusin', outside)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', outside, true)
      document.removeEventListener('focusin', outside)
      document.removeEventListener('keydown', escape)
    }
  }, [pending, close, restoreFocus])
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
    <section
      id="acct-view"
      ref={panel}
      className="acct-panel"
      lang={lang}
      aria-label={user ? t('我的账号', 'My account') : t('离线工作区', 'Offline workspace')}
    >
      {user ? (
        <>
          <div className="acct-identity">
            <span className="acct-initial">
              {(user.name || user.email).slice(0, 1).toUpperCase()}
            </span>
            <div>
              <strong>{user.name || user.email}</strong>
              {user.name && user.email && <small>{user.email}</small>}
              <small>{user.provider === 'local' ? t('本机账号', 'Local account') : 'Google'}</small>
            </div>
          </div>
          <p>{t('退出后将返回访客工作区。', 'Sign out to return to guest drafts.')}</p>
          {unsaved && <Warning lang={lang} />}
          {failed && (
            <p className="acct-error" role="alert">
              {t(
                '未能确认退出，请检查连接并重试。',
                'Could not confirm sign-out. Check your connection and try again.',
              )}
            </p>
          )}
          <button className="acct-out" onClick={signOut} disabled={pending}>
            <LogOut />
            {pending ? t('正在退出…', 'Signing out…') : t('退出登录', 'Sign out')}
          </button>
        </>
      ) : (
        <>
          <strong>{t('离线工作区', 'Offline workspace')}</strong>
          <p>
            {t(
              '项目保存在当前浏览器。请通过本机服务打开应用以登录。',
              'Projects stay in this browser. Open the local server to sign in.',
            )}
          </p>
        </>
      )}
      {!user && <License lang={lang} />}
    </section>
  )
}
