import { mediaUrl } from './embedded.ts'
import { LanguagePicker } from './LanguagePicker.tsx'
import { Account, SessionBoundary, type AccountProps } from './Account.tsx'
import { exportBoard, importBoard } from './bridge.ts'
import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  ArrowDownToLine,
  ArrowRight,
  Check,
  ChevronDown,
  CloudCheck,
  Copy,
  Download,
  Film,
  Folder,
  FolderOpen,
  Frame,
  ImagePlus,
  Images,
  Info,
  Layers,
  Lock,
  Maximize,
  Minus,
  MoreHorizontal,
  PanelLeft,
  PanelRight,
  Pause,
  Pencil,
  Play,
  Plus,
  Redo2,
  RotateCcw,
  SkipBack,
  SkipForward,
  Sparkles,
  SquareSplitHorizontal,
  Trash2,
  Undo2,
  Unlock,
  Upload,
  X,
} from 'lucide-react'
import type { ReactNode } from 'react'
import {
  sample,
  at,
  locate,
  uid,
  total,
  label,
  sceneName,
  names,
  styleNames,
  sampleBrief,
  makeProject,
  changeCut,
  patchShot,
  createCuts,
  applyCopy,
} from './story.ts'
import {
  getPreference,
  setPreference,
  interfaceLanguage,
  rememberInterfaceLanguage,
  projectRows,
  projectKeys,
  listProjects,
  saveProject,
  removeProject,
  parseProject,
  makeSrt,
  download,
} from './files.ts'
import { draw, loadSources, upload, resolution, type Sources } from './render.ts'
import { Player, Thumb } from './Media.tsx'
import { exportVideo } from './exportVideo.ts'
import {
  motions,
  type Brief,
  type Project,
  type Asset,
  type Cut,
  type Lang,
  type Ratio,
  type Shot,
} from './types.ts'
import './style.css'
import { House, PackageOpen } from 'lucide-react'
import { regions, outlets, handoff } from './markets.ts'
import { Workspace } from './Workspace.tsx'

const two = (n: number) => String(n).padStart(2, '0')
const seconds = (n: number) => '00:' + two(Math.floor(n)) + '.' + two(Math.floor(n * 100) % 100)
const letters = ['A', 'B', 'C']
const options: Ratio[] = ['9:16', '1:1', '16:9']
type Page =
  | 'brief'
  | 'new'
  | 'library'
  | 'compare'
  | 'export'
  | 'projects'
  | 'ai'
  | 'info'
  | 'screen'
  | 'rename'
const active = (p: Project) => p.cuts.find((c) => c.id === p.active)!
const empty = (): Sources => new Map()
const field = (name: string, content: ReactNode) => (
  <label className="field">
    <span>{name}</span>
    {content}
  </label>
)
function Overlay({
  title,
  children,
  onClose,
  name,
  closeText,
}: {
  title: string
  children: ReactNode
  onClose: () => void
  name: Page
  closeText: string
}) {
  const el = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const x = el.current!
    x.showModal()
    return () => x.close()
  }, [])
  return (
    <dialog
      ref={el}
      className={name}
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      onClick={(e) => {
        if (e.target === el.current) onClose()
      }}
    >
      <section>
        <header>
          <h2>{title}</h2>
          <button className="ic" aria-label={closeText} onClick={onClose}>
            <X />
          </button>
        </header>
        {children}
      </section>
    </dialog>
  )
}
function App({ session, onSession }: AccountProps) {
  const accountId = session.user?.id
  const activeKey = projectKeys(accountId).active
  const [desk, setDesk] = useState<'home' | 'deliver' | null>('home')
  const [visited, setVisited] = useState(false)
  function leaveEditor(next: 'home' | 'deliver') {
    if (
      status === 'failed' &&
      !confirm(
        t(
          '项目尚未保存。建议先备份，仍要返回？',
          'Not saved. Back up the project first. Leave anyway?',
        ),
      )
    )
      return
    play(false)
    setPanel(null)
    setPage(null)
    setDesk(next)
  }
  function enterEditor(item: Project, modal?: 'export') {
    if (item.id !== p.id) {
      setUndo([])
      setRedo([])
      setTime(0)
      setP({ ...item, updated: Date.now() })
    }
    setVisited(true)
    setDesk(null)
    setPage(modal ?? null)
    setError('')
    setPanel(null)
    setPct(0)
    play(false)
  }
  const [lang, setLang] = useState<Lang>(interfaceLanguage)
  function changeLanguage(next: Lang) {
    rememberInterfaceLanguage(next)
    setLang(next)
  }
  const t = (a: string, b: string) => (lang === 'zh' ? a : b)
  const [p, setP] = useState(() => sample(lang))
  const [src, setSrc] = useState(empty)
  const [loaded, setLoaded] = useState(false),
    [status, setStatus] = useState('saving')
  const [undo, setUndo] = useState<Project[]>([]),
    [redo, setRedo] = useState<Project[]>([])
  const [time, setTime] = useState(0),
    [playing, play] = useState(false)
  const [guides, setGuides] = useState(false),
    [page, setPage] = useState<Page | null>(null)
  const [panel, setPanel] = useState<'left' | 'right' | null>(null)
  const [draft, setDraft] = useState<Brief>(p.brief),
    [temp, setTemp] = useState<Asset[]>([])
  const [rename, setRename] = useState(''),
    [list, setList] = useState<Project[]>([])
  const [accepted, accept] = useState<Set<string>>(new Set())
  const [toast, setToast] = useState(''),
    [quality, qualitySet] = useState(1080)
  const [busy, setBusy] = useState(false),
    [pct, setPct] = useState(0)
  const [ai, setAI] = useState(false),
    [prompt, setPrompt] = useState(''),
    [proposal, setProposal] = useState<Cut | null>(null)
  const cancel = useRef<AbortController | null>(null)
  const noteClock = useRef(0),
    playRef = useRef(0)
  const saveChain = useRef(Promise.resolve())
  const cut = active(p),
    { s: shot, i: idx } = locate(cut, time)
  const duration = page === 'compare' ? Math.max(...p.cuts.map(total)) : total(cut)
  const ready = p.assets.every((a) => src.get(a.id)?.a.src === a.src)
  const cancelText = t('取消', 'Cancel')
  const note = (str: string) => {
    window.clearTimeout(noteClock.current)
    setToast(str)
    noteClock.current = window.setTimeout(() => setToast(''), 3600)
  }
  const [error, setError] = useState('')
  useEffect(() => {
    let ok = true
    listProjects(accountId)
      .then((ps) => {
        if (!ok) return
        const last = getPreference(activeKey)
        if (ps[0]) setP(ps.find((item) => item.id === last) ?? ps[0])
      })
      .catch(() => setStatus('failed'))
      .finally(() => {
        if (ok) setLoaded(true)
      })
    if (location.protocol !== 'file:')
      fetch('/api/status')
        .then((r) => r.json())
        .then((x) => setAI(x.ai === true))
        .catch(() => {})
    return () => {
      ok = false
    }
  }, [])
  useEffect(() => {
    document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en'
  }, [lang])
  useEffect(() => {
    let ok = true
    loadSources(p.assets)
      .then((m) => {
        if (ok) setSrc(m)
      })
      .catch(() => {
        if (ok) note(t('无法读取商品图片', 'Cannot load an image'))
      })
    return () => {
      ok = false
    }
  }, [p.assets])
  useEffect(() => {
    if (!loaded || !visited) return
    let current = true
    setPreference(activeKey, p.id)
    setStatus('saving')
    saveChain.current = saveChain.current
      .then(() => saveProject(p, accountId))
      .then(() => {
        if (current) setStatus('saved')
      })
      .catch(() => {
        if (current) setStatus('failed')
      })
    return () => {
      current = false
    }
  }, [p, loaded, visited])
  useEffect(() => {
    if (!playing) return
    let handle = 0
    const start = performance.now() - 1000 * playRef.current
    function tick(now: number) {
      const n = Math.max(0, (now - start) / 1000)
      setTime(Math.min(duration, n))
      if (n >= duration) {
        play(false)
        return
      }
      handle = requestAnimationFrame(tick)
    }
    handle = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(handle)
  }, [playing, duration])
  function seek(n: number) {
    play(false)
    setTime(Math.max(0, Math.min(n, duration)))
  }
  function toggle() {
    if (playing) play(false)
    else {
      playRef.current = time >= duration ? 0 : time
      play(true)
    }
  }
  function move(i: number) {
    seek(at(cut, Math.max(0, Math.min(i, 3))))
  }
  function edit(next: Project) {
    play(false)
    setUndo((us) => [...us.slice(-24), p])
    setRedo([])
    setP({ ...next, updated: Date.now() })
  }
  function history(back = true) {
    const prior = back ? undo : redo
    if (!prior.length) return
    const item = prior[prior.length - 1]
    if (back) {
      setUndo(undo.slice(0, -1))
      setRedo([...redo, p])
    } else {
      setRedo(redo.slice(0, -1))
      setUndo([...undo, p])
    }
    play(false)
    setTime(Math.min(time, total(active(item))))
    setP({ ...item, updated: Date.now() })
  }
  function patch(v: Partial<Omit<Shot, 'id'>>) {
    edit(patchShot(p, idx, v))
    if (v.seconds) setTime(at(cut, idx))
  }
  function switchCut(c: Cut) {
    play(false)
    setTime(0)
    setP({ ...p, active: c.id, updated: Date.now() })
    setPanel(null)
    setPage(null)
  }
  function switchProject(next: Project) {
    if (next.id === p.id) return close()
    if (
      status === 'failed' &&
      !confirm(
        t(
          '当前项目没有保存。建议先导出项目备份，仍要离开吗？',
          'This project has not been saved. Export a backup first. Leave anyway?',
        ),
      )
    )
      return
    play(false)
    setTime(0)
    setUndo([])
    setRedo([])
    setP({ ...next, updated: Date.now() })
    setPage(null)
    setPanel(null)
    setError('')
  }
  function open(next: Page) {
    play(false)
    setPanel(null)
    setError('')
    setPct(0)
    if (next === 'new') {
      setDraft({ name: '', selling: '', audience: '', cta: '', locale: lang })
      setTemp([])
    }
    if (next === 'brief') setDraft(p.brief)
    if (next === 'rename') setRename(p.label)
    if (next === 'ai') {
      setPrompt('')
      setProposal(null)
    }
    if (next === 'compare') setTime(0)
    if (next === 'projects') {
      setList([p])
      saveChain.current
        .then(() => listProjects(accountId))
        .then((rows) => setList(projectRows(p, rows)))
        .catch(() => setError(t('本地存储不可用', 'Local storage unavailable')))
    }
    setPage(next)
  }
  function close() {
    if (busy) {
      cancel.current?.abort()
      return
    }
    if (page === 'compare') setTime(Math.min(time, total(cut)))
    setError('')
    play(false)
    setPage(null)
  }
  useEffect(() => {
    const handle = (e: KeyboardEvent) => {
      if (desk || document.querySelector('.acct-page, .acct-panel')) return
      if ((e.target as Element)?.closest('input,select,textarea,[contenteditable]')) return
      if (
        e.code === 'Space' &&
        !(e.target as Element)?.closest('button') &&
        (!page || page === 'screen' || page === 'compare')
      ) {
        e.preventDefault()
        toggle()
      }
      if (e.key === 'Escape') setPanel(null)
      if (page) return
      if (e.key === 'ArrowRight') move(idx + 1)
      if (e.key === 'ArrowLeft') move(idx - 1)
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault()
        history(!e.shiftKey)
      }
    }
    window.addEventListener('keydown', handle)
    return () => window.removeEventListener('keydown', handle)
  })
  async function add(files: File[], isNew = false) {
    if (busy || !files.length) return
    setError('')
    setBusy(true)
    try {
      const arr = isNew ? temp : p.assets,
        items = await upload(files, 8 - arr.length)
      if (isNew) setTemp([...arr, ...items])
      else edit({ ...p, assets: [...arr, ...items] })
    } catch {
      setError(
        t(
          '最多 8 张。请使用 18 MB 以内的 JPG、PNG 或 WebP 图片。',
          'Use up to 8 JPEG, PNG or WebP images under 18 MB each.',
        ),
      )
    } finally {
      setBusy(false)
    }
  }
  function uploader(fresh = false) {
    const n = fresh ? temp.length : p.assets.length
    return (
      <label
        className="upload"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault()
          if (!busy) add([...e.dataTransfer.files], fresh)
        }}
      >
        <ImagePlus />
        {t('上传商品图', 'Add images')} · {n}/8
        <input
          type="file"
          multiple
          hidden
          accept="image/jpeg,image/png,image/webp"
          disabled={busy || n >= 8}
          onChange={(e) => {
            add(Array.from(e.target.files ?? []), fresh)
            e.target.value = ''
          }}
        />
      </label>
    )
  }
  async function restore(f?: File) {
    if (busy || !f) return
    setBusy(true)
    try {
      if (f.size > 48 * 1024 * 1024) throw Error()
      const copy = parseProject(await f.text())
      await loadSources(copy.assets)
      switchProject({ ...copy, id: uid() })
    } catch {
      setError(
        t('无法读取这个项目，请检查 JSON 文件和图片。', 'Check your project JSON and images.'),
      )
    } finally {
      setBusy(false)
    }
  }
  async function loadBoard(f?: File) {
    if (busy || !f) return
    setBusy(true)
    try {
      if (f.size > 65536) throw Error()
      const result = importBoard(await f.text(), p)
      edit(result)
      setTime(0)
      setPage(null)
      note(t('已套用分镜，锁定镜头保持原样。', 'Storyboard applied. Locked shots preserved.'))
    } catch {
      setError(
        t(
          '分镜格式不兼容。请检查图片编号、秒数和字段，文件应小于 64 KiB。',
          'Check shot timing, image numbers and fields. Maximum size is 64 KiB.',
        ),
      )
    } finally {
      setBusy(false)
    }
  }
  function board() {
    try {
      saveJson(exportBoard(p), file + '-storyboard.json')
    } catch {
      setError(
        t(
          '分镜交换文件不支持网址。可改用完整项目备份。',
          'URLs are not supported in shot lists. Use Full project instead.',
        ),
      )
    }
  }
  async function rewrite() {
    setError('')
    setBusy(true)
    const ac = new AbortController()
    cancel.current = ac
    try {
      const r = await fetch('/api/rewrite', {
        method: 'POST',
        signal: ac.signal,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          brief: p.brief,
          cut,
          instruction: prompt,
          market: p.distribution?.market,
          channel: p.distribution?.channel,
        }),
      })
      if (!r.ok) throw Error()
      const revised = applyCopy(cut, (await r.json()).shots)
      setProposal(revised)
      const changes = revised.shots.filter(
        (x, i) => x.title !== cut.shots[i].title || x.subtitle !== cut.shots[i].subtitle,
      )
      accept(new Set(changes.map((s) => s.id)))
    } catch {
      if (!ac.signal.aborted)
        setError(
          t(
            '改写失败，请检查模型配置。原文已保留。',
            'Check your model settings. Original copy preserved.',
          ),
        )
    } finally {
      cancel.current = null
      setBusy(false)
    }
  }
  const file =
    p.label
      .replace(/[^\p{L}\p{N}._ -]/gu, '')
      .trim()
      .slice(0, 60) || 'pitchwick'
  function saveJson(item: unknown, filename: string) {
    download(new Blob([JSON.stringify(item, null, 2)], { type: 'application/json' }), filename)
  }
  async function renderMovie() {
    const ac = new AbortController()
    cancel.current = ac
    setBusy(true)
    setPct(0)
    setError('')
    try {
      const [width, height] = resolution(p.ratio, quality)
      const blob = await exportVideo({
        width,
        height,
        duration: total(cut),
        draw: (canvas, sec) => draw(canvas, cut, sec, src),
        signal: ac.signal,
        onProgress: (n) => setPct(Math.floor(n * 100)),
      })
      download(blob, file + '-' + cut.id + '-' + quality + 'p.mp4')
      note(t('MP4 已生成', 'MP4 ready'))
      setPage(null)
    } catch {
      if (!ac.signal.aborted)
        setError(
          t(
            '浏览器无法完成 H.264 编码。请用桌面 Chrome 打开本地地址，或尝试 720p。',
            'H.264 export failed. Open localhost in desktop Chrome or try 720p.',
          ),
        )
    } finally {
      cancel.current = null
      setBusy(false)
    }
  }
  const ic = (
    name: string,
    node: ReactNode,
    onClick: () => void,
    disabled = false,
    sel = false,
  ) => (
    <button
      type="button"
      title={name}
      aria-label={name}
      className={'ic' + (sel ? ' selected' : '')}
      disabled={disabled}
      onClick={onClick}
    >
      {node}
    </button>
  )
  const side = (name: string, node: ReactNode, fn: () => void, sel = false) => (
    <button onClick={fn} className={'side' + (sel ? ' sel' : '')}>
      {node}
      <span>{name}</span>
    </button>
  )
  const transport = (
    <div className="transport">
      {ic(
        t('上一镜', 'Previous shot'),
        <SkipBack />,
        () => move(idx - 1),
        idx === 0 || page === 'compare',
      )}
      <button
        className="play"
        aria-label={playing ? t('暂停', 'Pause') : t('播放', 'Play')}
        disabled={!ready}
        onClick={toggle}
      >
        {playing ? <Pause fill="currentColor" /> : <Play fill="currentColor" />}
      </button>
      {ic(
        t('下一镜', 'Next shot'),
        <SkipForward />,
        () => move(idx + 1),
        idx === 3 || page === 'compare',
      )}
      <output>
        {seconds(time)}
        <span> / {seconds(duration)}</span>
      </output>
    </div>
  )
  const slider = (
    <input
      className="seek"
      type="range"
      aria-label={t('播放进度', 'Seek')}
      value={time}
      min={0}
      max={duration}
      step={0.01}
      onChange={(e) => seek(+e.target.value)}
      style={{
        background:
          'linear-gradient(90deg,var(--accent) ' + (100 * time) / duration + '%,#383a40 0)',
      }}
    />
  )
  const titles = {
    brief: t('商品信息', 'Product brief'),
    new: t('创建新项目', 'New project'),
    library: t('素材库', 'Media library'),
    compare: t('同步对比', 'Compare cuts'),
    export: t('导出作品', 'Export'),
    projects: t('本地项目', 'Local projects'),
    ai: t('AI 改写文案', 'AI copy editor'),
    info: t('关于工作台', 'About this studio'),
    screen: p.label,
    rename: t('项目名称', 'Project name'),
  }
  const primary = t('导出', 'Export')
  const aiName = t('AI 改写', 'AI rewrite')
  const editName = t('编辑商品信息', 'Edit product brief')
  const shotHeading = t('镜头', 'Shot') + ' ' + two(idx + 1)
  const locked = shot.locked
  if (!loaded) return <main className="loading">Pitchwick</main>
  return (
    <>
      <Workspace
        session={session}
        onSession={onSession}
        saving={visited && status === 'saving'}
        saveFailed={visited && status === 'failed'}
        visible={desk !== null}
        lang={lang}
        setLang={changeLanguage}
        ai={ai}
        onEdit={enterEditor}
        current={visited ? p : undefined}
        returnPage={desk ?? undefined}
      />
      {desk === null && (
        <div className={'app ' + (panel ?? '')} lang={lang}>
          <header className="topbar">
            <button
              className="logo"
              onClick={() => leaveEditor('home')}
              aria-label={t('返回创作首页', 'Back to home')}
            >
              <picture>
                <source media="(max-width: 670px)" srcSet={mediaUrl('/wick.svg')} />
                <img src={mediaUrl('/mark.svg')} alt="Pitchwick" />
              </picture>
            </button>
            <span className="line" />
            <button className="projectName" onClick={() => open('rename')} title={titles.rename}>
              <span>{p.label}</span>
              <Pencil />
            </button>
            <span
              className={'saved ' + status}
              title={t('按站点保存在当前浏览器', 'Saved in this browser for this site')}
            >
              <CloudCheck />
              {status === 'saved'
                ? t('已保存到本地', 'Saved locally')
                : status === 'failed'
                  ? t('保存失败，请导出项目', 'Save failed. Export JSON')
                  : t('保存中', 'Saving')}
            </span>
            <div className="spacer" />
            <div className="history">
              {ic(t('撤销', 'Undo'), <Undo2 />, () => history(), !undo.length)}
              {ic(t('重做', 'Redo'), <Redo2 />, () => history(false), !redo.length)}
            </div>
            <span className="line hideSmall" />
            <LanguagePicker lang={lang} onChange={changeLanguage} />
            <button className="outline compareBtn" onClick={() => open('compare')}>
              <SquareSplitHorizontal />
              {t('对比方案', 'Compare')}
            </button>
            <button className="primary" onClick={() => open('export')}>
              <ArrowDownToLine />
              {primary}
            </button>
            <Account
              editor
              lang={lang}
              session={session}
              onSession={onSession}
              onOpen={() => play(false)}
              disabled={busy || status === 'saving'}
              unsaved={status === 'failed'}
            />
          </header>
          <nav>
            {side(t('首页', 'Home'), <House />, () => leaveEditor('home'))}
            {side(t('交付', 'Delivery'), <PackageOpen />, () => leaveEditor('deliver'))}
            {side(
              t('创作', 'Studio'),
              <Layers />,
              () => setPanel(panel === 'left' ? null : 'left'),
              panel !== 'right',
            )}
            {side(t('项目', 'Projects'), <Folder />, () => open('projects'))}
            {side(t('素材', 'Media'), <Images />, () => open('library'))}
            {side(t('对比', 'Compare'), <SquareSplitHorizontal />, () => open('compare'))}
            <div className="spacer" />
            {side(t('帮助', 'Help'), <Info />, () => open('info'))}
          </nav>
          <aside className="leftDock">
            <div className="sectionHead">
              <h3>{t('创意方案', 'Creative cuts')}</h3>
              <span className="pill">03</span>
              <div className="spacer" />
              <button className="mobile ic" onClick={() => setPanel(null)}>
                <X />
              </button>
            </div>
            <button
              className="brief"
              title={p.distribution ? t('查看交付信息', 'View delivery') : editName}
              onClick={() => (p.distribution ? leaveEditor('deliver') : open('brief'))}
            >
              <div className="product">
                <div>
                  <small>
                    {p.distribution
                      ? regions[p.distribution.market].flag +
                        ' ' +
                        outlets[p.distribution.channel].name
                      : t('商品信息', 'PRODUCT BRIEF')}
                  </small>
                  <b>{p.brief.name || p.label}</b>
                </div>
                <Pencil />
              </div>
              <div className="tags">
                <span>
                  {p.distribution
                    ? regions[p.distribution.market].language
                    : {
                        zh: t('中文', 'Chinese'),
                        en: t('英文', 'English'),
                        es: 'Español',
                        ja: '日本語',
                      }[p.brief.locale]}
                </span>
                <span>
                  {p.assets.length} {t('张素材', 'images')}
                </span>
              </div>
            </button>
            <div className="choices">
              {p.cuts.map((c, k) => (
                <button
                  key={c.id}
                  className={'choice' + (c === cut ? ' on' : '')}
                  aria-pressed={c === cut}
                  onClick={() => switchCut(c)}
                >
                  <span className="mini">
                    <Thumb src={src} id={c.shots[0].assetId} />
                  </span>
                  <div>
                    <small>
                      {'0' + (k + 1)}　/　{total(c)}s
                    </small>
                    <strong>{label(c.id, lang)}</strong>
                    <p>{names(c.id, lang)}</p>
                  </div>
                  {c === cut && (
                    <span className="selectedMark">
                      <Check />
                    </span>
                  )}
                </button>
              ))}
            </div>
            <button className="outline wide" onClick={() => open('compare')}>
              <SquareSplitHorizontal />
              {t('同步对比三版', 'Compare all three')}
            </button>
          </aside>
          <main className="stage">
            <div className="stageTools">
              <button
                className="mobile ic"
                onClick={() => setPanel('left')}
                aria-label={t('打开方案', 'Open cuts')}
              >
                <PanelLeft />
              </button>
              <span className="stageTag">{letters[p.cuts.indexOf(cut)]}</span>
              <b>{label(cut.id, lang)}</b>
              <span className="spacer" />
              <label className="ratio">
                <Frame />
                <select
                  value={p.ratio}
                  aria-label={t('画幅', 'Aspect ratio')}
                  onChange={(e) => edit({ ...p, ratio: e.target.value as Ratio })}
                >
                  {options.map((r) => (
                    <option key={r}>{r}</option>
                  ))}
                </select>
                <ChevronDown />
              </label>
              {ic(
                t('显示安全区域', 'Show safe area'),
                <ScanIcon />,
                () => setGuides(!guides),
                false,
                guides,
              )}
              {ic(t('放大预览', 'Expand preview'), <Maximize />, () => open('screen'))}
              <button
                className="mobile ic"
                onClick={() => setPanel('right')}
                aria-label={t('镜头编辑', 'Edit shot')}
              >
                <PanelRight />
              </button>
            </div>
            <div
              className="viewport"
              onClick={() => {
                if (ready) toggle()
              }}
            >
              <Player cut={cut} ratio={p.ratio} src={src} time={time} guides={guides} />
            </div>
            <div className="stageFoot">{transport}</div>
          </main>
          <aside className="rightDock">
            <div className="sectionHead">
              <h3>{shotHeading}</h3>
              <span className="pill">{sceneName(idx, lang)}</span>
              <div className="spacer" />
              {ic(
                locked ? t('解锁镜头', 'Unlock shot') : t('锁定镜头', 'Lock shot'),
                locked ? <Lock /> : <Unlock />,
                () => patch({ locked: !locked }),
                false,
                locked,
              )}
              <button className="mobile ic" onClick={() => setPanel(null)}>
                <X />
              </button>
            </div>
            {locked && (
              <p className="lockhint">
                {t('已锁定，重写时保留这个镜头。', 'Locked. Rewrites preserve this shot.')}
              </p>
            )}
            <fieldset disabled={locked}>
              <div className="field">
                <span className="fitBar">
                  {t('镜头素材', 'Shot image')}
                  <button
                    aria-pressed={!!shot.fit}
                    onClick={() => patch({ fit: !shot.fit })}
                    title={t(
                      '保留整张图片，留白处用虚化背景补足',
                      'Preserve the full image against a blurred backdrop',
                    )}
                  >
                    {shot.fit && <Check />}
                    {t('完整入镜', 'Fit image')}
                  </button>
                </span>
                <div className="assets">
                  {p.assets.slice(0, 4).map((a) => (
                    <button
                      key={a.id}
                      title={a.name}
                      className={shot.assetId === a.id ? 'hit' : ''}
                      onClick={() => patch({ assetId: a.id })}
                    >
                      <Thumb src={src} id={a.id} />
                    </button>
                  ))}
                  <button className="dashed" onClick={() => open('library')} title={titles.library}>
                    {p.assets.length > 4 ? <MoreHorizontal /> : <Plus />}
                  </button>
                </div>
              </div>
              {field(
                t('主标题', 'Headline'),
                <input
                  value={shot.title}
                  maxLength={44}
                  onChange={(e) => patch({ title: e.target.value })}
                />,
              )}
              {field(
                t('副标题', 'Subheading'),
                <input
                  value={shot.subtitle}
                  maxLength={80}
                  onChange={(e) => patch({ subtitle: e.target.value })}
                />,
              )}
              <div className="twins">
                {field(
                  t('运镜', 'Motion'),
                  <select
                    value={shot.motion}
                    onChange={(e) => patch({ motion: e.target.value as Shot['motion'] })}
                  >
                    {motions.map((m, i) => (
                      <option key={m} value={m}>
                        {
                          (lang === 'zh'
                            ? ['推进', '拉远', '左移', '右移', '静止']
                            : ['Push in', 'Pull out', 'Pan left', 'Pan right', 'Still'])[i]
                        }
                      </option>
                    ))}
                  </select>,
                )}
                <div className="field">
                  <span>{t('时长', 'Duration')}</span>
                  <div className="step">
                    {ic(
                      t('缩短', 'Shorter'),
                      <Minus />,
                      () => patch({ seconds: shot.seconds - 0.5 }),
                      shot.seconds <= 1,
                    )}
                    <b>{shot.seconds}s</b>
                    {ic(
                      t('延长', 'Longer'),
                      <Plus />,
                      () => patch({ seconds: shot.seconds + 0.5 }),
                      shot.seconds >= 8,
                    )}
                  </div>
                </div>
              </div>
            </fieldset>
            <div className="field">
              <span>{t('整片字效', 'Cut typography')}</span>
              <div className="styles">
                {styleNames.map((v, i) => (
                  <button
                    key={v}
                    className={v + (cut.style === v ? ' hit' : '')}
                    onClick={() => edit(changeCut(p, (c) => ({ ...c, style: v })))}
                  >
                    <b>Aa</b>
                    {(lang === 'zh' ? ['醒目', '简洁', '杂志'] : ['Bold', 'Clean', 'Editorial'])[i]}
                  </button>
                ))}
              </div>
            </div>
            <button className="outline wide aiAction" onClick={() => open('ai')}>
              <Sparkles />
              {aiName}
            </button>
          </aside>
          <footer>
            <div className="tlHead">
              <Film />
              <h3>{t('分镜时间线', 'Storyboard')}</h3>
              <span>
                {cut.shots.length} {t('个镜头', 'shots')}
              </span>
              <div className="spacer" />
              {ic(t('回到开头', 'Restart'), <RotateCcw />, () => seek(0))}
              <span className="line" />
              <button className="text" onClick={() => open('library')}>
                <Images />
                {titles.library}
              </button>
            </div>
            <div className="track">
              <div className="ticks">
                {Array.from({ length: 7 }, (_, i) => (
                  <span key={i}>{+((total(cut) * i) / 6).toFixed(1)}s</span>
                ))}
              </div>
              {page !== 'compare' && slider}
              <div className="clips">
                {cut.shots.map((s, i) => (
                  <button
                    key={s.id}
                    style={{ flex: s.seconds + ' 1 0' }}
                    aria-label={t('选择镜头 ', 'Select shot ') + two(i + 1)}
                    className={'clip' + (idx === i ? ' current' : '')}
                    onClick={() => move(i)}
                  >
                    <div className="frames">
                      {[0, 1, 2, 3, 4, 5].map((n) => (
                        <Thumb key={n} src={src} id={s.assetId} />
                      ))}
                    </div>
                    <span className="clipTag">
                      {two(i + 1)} {s.locked && <Lock />}
                    </span>
                    <small>{s.seconds}s</small>
                    <b>{s.title || sceneName(i, lang)}</b>
                  </button>
                ))}
              </div>
              <i className="head" style={{ left: 100 * Math.min(1, time / total(cut)) + '%' }} />
            </div>
          </footer>
          {panel && <div className="scrim" onClick={() => setPanel(null)} />}
          {page && (
            <Overlay
              title={titles[page]}
              name={page}
              onClose={close}
              closeText={t('关闭', 'Close')}
            >
              {page === 'rename' && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault()
                    if (rename.trim()) {
                      edit({ ...p, label: rename.trim() })
                      close()
                    }
                  }}
                >
                  <input
                    aria-label={titles.rename}
                    autoFocus
                    value={rename}
                    maxLength={64}
                    onChange={(e) => setRename(e.target.value)}
                  />
                  <button className="primary" disabled={!rename.trim()}>
                    {t('保存', 'Save')}
                  </button>
                </form>
              )}
              {(page === 'brief' || page === 'new') && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault()
                    if (busy || !draft.name.trim() || (page === 'new' && !temp.length)) return
                    if (page === 'new') switchProject(makeProject(draft, temp))
                    else {
                      edit({ ...p, brief: draft, cuts: createCuts(draft, p.assets, p.cuts) })
                      close()
                    }
                  }}
                >
                  {page === 'new' && (
                    <>
                      {uploader(true)}
                      <div className="addPics">
                        {temp.map((a) => (
                          <button
                            title={t('移除', 'Remove')}
                            key={a.id}
                            type="button"
                            disabled={busy}
                            onClick={() => setTemp(temp.filter((x) => x !== a))}
                          >
                            <img src={mediaUrl(a.src)} alt={a.name} />
                            <X />
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                  {field(
                    t('商品名称', 'Product name'),
                    <input
                      required
                      value={draft.name}
                      maxLength={44}
                      onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                    />,
                  )}
                  {field(
                    t('核心卖点 · 用逗号分隔', 'Selling points · separated by commas'),
                    <textarea
                      rows={3}
                      value={draft.selling}
                      maxLength={240}
                      onChange={(e) => setDraft({ ...draft, selling: e.target.value })}
                    />,
                  )}
                  {field(
                    t('目标人群或使用场景', 'Audience or occasion'),
                    <input
                      value={draft.audience}
                      maxLength={80}
                      onChange={(e) => setDraft({ ...draft, audience: e.target.value })}
                    />,
                  )}
                  <div className="twins">
                    {field(
                      t('行动引导', 'Call to action'),
                      <input
                        value={draft.cta}
                        maxLength={44}
                        onChange={(e) => setDraft({ ...draft, cta: e.target.value })}
                      />,
                    )}
                    {field(
                      t('文案语言', 'Copy language'),
                      <select
                        value={draft.locale}
                        onChange={(e) =>
                          setDraft({ ...draft, locale: e.target.value as Brief['locale'] })
                        }
                      >
                        <option value="en">English</option>
                        <option value="ja">日本語</option>
                        <option value="es">Español</option>
                        <option value="zh">{t('中文', 'Chinese')}</option>
                      </select>,
                    )}
                  </div>
                  <p>
                    {page === 'brief'
                      ? t(
                          '将重排三版未锁定镜头的文案，保留素材、时长和运镜。',
                          'Rebuilds unlocked copy across three cuts. Images, timing and motion stay in place.',
                        )
                      : t(
                          '至少上传一张图片。前三张按不同顺序编排，其余可逐镜替换。',
                          'Add at least one image. The first three set the initial sequence. Swap in the rest per shot.',
                        )}
                    {t(
                      '本地模板保留你输入的语言。',
                      'Local templates preserve your input language.',
                    )}
                  </p>
                  <button
                    className="primary wide"
                    disabled={busy || !draft.name.trim() || (page === 'new' && !temp.length)}
                  >
                    <Layers />
                    {page === 'new'
                      ? t('生成三版分镜', 'Create three cuts')
                      : t('更新三版文案', 'Update all three cuts')}
                  </button>
                </form>
              )}
              {page === 'projects' && (
                <div className="body">
                  <div className="buttons">
                    <button className="primary" disabled={busy} onClick={() => open('new')}>
                      <Plus />
                      {t('新建', 'New')}
                    </button>
                    <label className="outline">
                      <Upload />
                      {t('导入项目', 'Import JSON')}
                      <input
                        type="file"
                        hidden
                        accept=".json"
                        disabled={busy}
                        onChange={(e) => {
                          restore(e.target.files?.[0])
                          e.target.value = ''
                        }}
                      />
                    </label>
                    <button
                      className="outline"
                      disabled={busy}
                      onClick={() => switchProject(sample(lang))}
                    >
                      {t('打开新示例', 'Fresh example')}
                    </button>
                  </div>
                  <label className="outline">
                    <Film />
                    {t('套用分镜', 'Apply board')}
                    <input
                      type="file"
                      hidden
                      disabled={busy}
                      accept=".json"
                      onChange={(e) => {
                        loadBoard(e.target.files?.[0])
                        e.target.value = ''
                      }}
                    />
                  </label>
                  <p>
                    {t(
                      '套用分镜会修改当前项目中未锁定的镜头，可撤销。导入项目则新建一个副本。',
                      'Apply board updates unlocked shots in this project. You can undo it. Import JSON opens a full project as a new copy.',
                    )}
                  </p>
                  {list.map((item) => (
                    <div key={item.id} className="projectRow">
                      <button className="item" disabled={busy} onClick={() => switchProject(item)}>
                        <FolderOpen />
                        <div>
                          <b>{item.label}</b>
                          <small>
                            {new Date(item.updated).toLocaleString(
                              lang === 'zh' ? 'zh-CN' : 'en-US',
                            )}{' '}
                            · {item.ratio}
                          </small>
                        </div>
                      </button>
                      {p.id === item.id && <Check />}
                      {ic(
                        t('创建副本', 'Duplicate'),
                        <Copy />,
                        () =>
                          switchProject({
                            ...item,
                            id: uid(),
                            label: item.label.slice(0, 100) + t(' 副本', ' copy'),
                          }),
                        busy,
                      )}
                      {ic(
                        t('删除', 'Delete'),
                        <Trash2 />,
                        async () => {
                          if (confirm(t('删除本地项目？', 'Delete this local project?'))) {
                            setBusy(true)
                            try {
                              await removeProject(item.id, accountId)
                              setList(list.filter((x) => x.id !== item.id))
                            } catch {
                              setError(
                                t('无法删除本地项目。', 'Could not delete the local project.'),
                              )
                            } finally {
                              setBusy(false)
                            }
                          }
                        },
                        busy || item.id === p.id,
                      )}
                    </div>
                  ))}
                  <p>
                    {t(
                      '项目只保存在此浏览器。清除站点数据前，请在导出面板备份项目。',
                      'Projects live in this browser. Export a backup before clearing site data.',
                    )}
                  </p>
                </div>
              )}
              {page === 'library' && (
                <div className="body">
                  {uploader()}
                  <p>
                    {locked
                      ? t('当前镜头已锁定。', 'Unlock this shot to replace its image.')
                      : t(
                          '点击一张图片，替换当前镜头的素材。',
                          'Choose an image for the current shot.',
                        )}
                  </p>
                  <div className="assetList">
                    {p.assets.map((a) => {
                      const used = p.cuts.some((c) => c.shots.some((s) => s.assetId === a.id))
                      return (
                        <div key={a.id}>
                          <button
                            disabled={busy || locked}
                            className={shot.assetId === a.id ? 'hit' : ''}
                            onClick={() => {
                              patch({ assetId: a.id })
                              close()
                            }}
                          >
                            <Thumb src={src} id={a.id} />
                          </button>
                          <div>
                            <small>{a.name}</small>
                            {ic(
                              used ? t('分镜使用中', 'In use') : t('移除', 'Remove'),
                              <Trash2 />,
                              () => edit({ ...p, assets: p.assets.filter((x) => x.id !== a.id) }),
                              busy || used,
                            )}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}
              {(page === 'compare' || page === 'screen') && (
                <div className="body">
                  {page === 'compare' ? (
                    <div className={'comparison ' + (p.ratio === '9:16' ? '' : 'flat')}>
                      {p.cuts.map((c, i) => (
                        <div key={c.id}>
                          <b>
                            <span>{letters[i]} · {label(c.id, lang)}</span>
                            <span className="cut-duration">{total(c)}s</span>
                          </b>
                          <div className="viewport">
                            <Player
                              src={src}
                              cut={c}
                              time={Math.min(time, total(c))}
                              ratio={p.ratio}
                            />
                          </div>
                          <button
                            className={c === cut ? 'primary' : 'outline'}
                            onClick={() => switchCut(c)}
                          >
                            {c === cut ? <Check /> : <ArrowRight />}
                            {t('编辑此版', 'Edit cut')} {letters[i]}
                          </button>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div
                      className="viewport"
                      onClick={() => {
                        if (ready) toggle()
                      }}
                    >
                      <Player src={src} cut={cut} time={time} ratio={p.ratio} />
                    </div>
                  )}
                  {slider}
                  {transport}
                </div>
              )}
              {page === 'export' && (
                <div className="body">
                  <div className="exportBox">
                    <div className="viewport">
                      <Player src={src} cut={cut} time={time} ratio={p.ratio} />
                    </div>
                    <div>
                      <h3>{label(cut.id, lang)}</h3>
                      <p>
                        {p.ratio}　·　{duration}s　·　24 fps
                      </p>
                      <p>{t('静音 MP4，画面包含文案', 'Silent MP4 with on-screen text')}</p>
                      <select
                        aria-label={t('分辨率', 'Resolution')}
                        value={quality}
                        disabled={busy}
                        onChange={(e) => qualitySet(+e.target.value)}
                      >
                        {[1080, 720].map((v) => (
                          <option key={v} value={v}>
                            {resolution(p.ratio, v).join(' × ')} px
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  {busy ? (
                    <>
                      <progress value={pct} max={100} />
                      <button className="outline wide" onClick={close}>
                        {cancelText} · {pct}%
                      </button>
                    </>
                  ) : (
                    <>
                      <button disabled={!ready} className="primary wide" onClick={renderMovie}>
                        <Download />
                        {t('导出 MP4', 'Export MP4')}
                      </button>
                      <div className="buttons">
                        <button
                          className="outline"
                          onClick={() =>
                            download(
                              new Blob([makeSrt(cut)], { type: 'text/plain;charset=utf-8' }),
                              file + '-' + cut.id + '.srt',
                            )
                          }
                        >
                          {t('字幕 SRT', 'SRT subtitles')}
                        </button>
                        {p.distribution && (
                          <button
                            className="outline"
                            onClick={() =>
                              download(
                                new Blob([handoff(p)], { type: 'text/plain;charset=utf-8' }),
                                file + '-copy.txt',
                              )
                            }
                          >
                            {t('刊登文案', 'Copy sheet')}
                          </button>
                        )}
                        <button className="outline" onClick={() => board()}>
                          {t('分镜清单', 'Shot list')}
                        </button>
                        <button
                          className="outline"
                          onClick={() => saveJson(p, file + '.pitchwick.json')}
                        >
                          {t('备份项目', 'Full project')}
                        </button>
                      </div>
                      <p>
                        {t(
                          '备份项目包含三版分镜和上传的商品图，可在项目页面重新导入。',
                          'Full project includes all three cuts and uploaded photos. Import it in Projects.',
                        )}
                      </p>
                    </>
                  )}
                </div>
              )}
              {page === 'ai' && (
                <div className="body">
                  {ai ? (
                    <>
                      {field(
                        t('修改要求', 'Direction'),
                        <textarea
                          rows={3}
                          value={prompt}
                          maxLength={1200}
                          placeholder={t(
                            '例如，只把开头改成一个问句',
                            'Example: Make only the opener a question',
                          )}
                          onChange={(e) => {
                            setPrompt(e.target.value)
                            setProposal(null)
                          }}
                          disabled={busy}
                        />,
                      )}
                      <p>
                        {t(
                          '只向已配置的模型发送商品信息、当前分镜文字和修改要求。锁定的镜头不会被改写。',
                          'Sends the brief, shot text and instructions to your configured model. Locked shots stay unchanged.',
                        )}
                      </p>
                      {proposal && (
                        <p>{t('仅采纳勾选的改动。', 'Only checked edits will be applied.')}</p>
                      )}
                      {proposal &&
                        proposal.shots.map((s, i) => {
                          const orig = cut.shots[i]
                          const changed = s.title !== orig.title || s.subtitle !== orig.subtitle
                          return (
                            <label key={s.id} className="result">
                              <input
                                type="checkbox"
                                disabled={!changed}
                                checked={accepted.has(s.id)}
                                onChange={(e) => {
                                  const ids = new Set(accepted)
                                  if (e.target.checked) ids.add(s.id)
                                  else ids.delete(s.id)
                                  accept(ids)
                                }}
                              />
                              <small>
                                {two(i + 1)} {s.locked && <Lock />}
                              </small>
                              <div>
                                {changed && (
                                  <del>
                                    {orig.title} {orig.subtitle}
                                  </del>
                                )}
                                <b>
                                  {s.title}　{s.subtitle}
                                </b>
                              </div>
                            </label>
                          )
                        })}
                      {proposal ? (
                        <button
                          className="primary wide"
                          disabled={!accepted.size}
                          onClick={() => {
                            edit(
                              changeCut(p, (c) => ({
                                ...c,
                                shots: c.shots.map((s, i) =>
                                  accepted.has(s.id) && !s.locked ? proposal.shots[i] : s,
                                ),
                              })),
                            )
                            close()
                          }}
                        >
                          {t('应用文案', 'Apply changes')}
                        </button>
                      ) : (
                        <button
                          className="primary wide"
                          disabled={busy || !prompt.trim() || cut.shots.every((s) => s.locked)}
                          onClick={rewrite}
                        >
                          {busy ? t('正在改写…', 'Rewriting…') : t('预览修改', 'Preview changes')}
                        </button>
                      )}
                    </>
                  ) : (
                    <>
                      <p>
                        {t(
                          '当前使用本地模板。要启用 AI 改写，请在项目根目录将 .env.example 复制为 .env，填入兼容 OpenAI 的服务配置，再运行 npm start。',
                          'You are using local templates. For AI rewrites, copy .env.example to .env, enter your OpenAI-compatible settings and restart with npm start.',
                        )}
                      </p>
                      <pre>
                        PITCHWICK_BASE_URL{String.fromCharCode(10)}PITCHWICK_MODEL
                        {String.fromCharCode(10)}
                        PITCHWICK_API_KEY
                      </pre>
                      <button
                        className="outline wide"
                        onClick={() => (p.distribution ? close() : open('brief'))}
                      >
                        {p.distribution
                          ? t('逐镜修改文案', 'Edit each shot')
                          : t('用本地模板修改文案', 'Use local templates')}
                      </button>
                    </>
                  )}
                </div>
              )}
              {page === 'info' && (
                <div className="body">
                  <h3>Pitchwick　0.2</h3>
                  <p>
                    {t(
                      '从创作首页新建出海项目，上传商品图片、填入卖点。每个项目包含三版可编辑的四镜头短片。点时间线选镜头，锁定后可以保留已确认的内容。',
                      'On the home screen, start a campaign, add product images and a brief. Compare three four-shot cuts, select a shot on the timeline and lock the ones you want to keep.',
                    )}
                  </p>
                  <p>
                    {t(
                      '本地模式用图片、运镜和字幕合成视频。AI 文案改写需要另行配置，只有主动请求改写时才会发送文本。',
                      'Local mode composes motion, photos and captions. AI rewriting is optional and only sends text on request.',
                    )}
                  </p>
                  <p>
                    {t(
                      '空格 播放或暂停　← → 切换镜头　⌘ / Ctrl Z 撤销',
                      'Space to play or pause · ← → to select shots · ⌘ / Ctrl Z to undo',
                    )}
                  </p>
                </div>
              )}
              {error && (
                <div className="error" role="alert">
                  {error}
                </div>
              )}
            </Overlay>
          )}
          {toast && (
            <div className="toast" role="status">
              {toast}
            </div>
          )}
        </div>
      )}
    </>
  )
}
function ScanIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M3 8V3h5m8 0h5v5m0 8v5h-5m-8 0H3v-5" />
      <rect x="7" y="7" width="10" height="10" rx="1" />
    </svg>
  )
}
createRoot(document.getElementById('root')!).render(
  <SessionBoundary>
    {(account) => <App key={account.session.user?.id ?? 'guest'} {...account} />}
  </SessionBoundary>,
)
