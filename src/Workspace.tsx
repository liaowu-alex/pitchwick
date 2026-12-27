import { MarketPicker, ChannelPicker } from './MarketPickers.tsx'
import { Picker } from './Picker.tsx'
import { mediaUrl } from './embedded.ts'
import { LanguagePicker } from './LanguagePicker.tsx'
import { Account, type AccountProps } from './Account.tsx'
import { starter } from './markets.ts'
import { useEffect, useState, useRef } from 'react'
import type { ReactNode } from 'react'
import {
  ArrowRight,
  ArrowUpRight,
  Boxes,
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  Download,
  FolderOpen,
  Globe2,
  House,
  ImagePlus,
  Layers3,
  LayoutGrid,
  Link2,
  LoaderCircle,
  Menu,
  PackageOpen,
  PencilLine,
  Play,
  Plus,
  Repeat2,
  Search,
  MessageSquare,
  SlidersHorizontal,
  Sparkles,
  SquarePen,
  Store,
  Upload,
  X,
  Zap,
} from 'lucide-react'
import { campaigns, type ProductKey, type Campaign, type MarketCode } from './campaigns.ts'
import {
  buildMarket,
  catalogue,
  channels,
  demoAssets,
  demoBrief,
  duration,
  fromSource,
  handoff,
  markets,
  message,
  methods,
  outlets,
  products,
  regions,
  validCopy,
  type Channel,
} from './markets.ts'
import { listProjects, download, makeSrt, parseProject } from './files.ts'
import { exportBoard } from './bridge.ts'
import { loadSources, upload, type Sources } from './render.ts'
import { Player } from './Media.tsx'
import { total, uid } from './story.ts'
import { inspectListing } from './listing.ts'
import { amazonProject, briefFromAmazon, readyToFilm, type AmazonSource } from './amazon.ts'
import { AmazonVideo } from './AmazonVideo.tsx'
import type { Asset, Brief, Direction, Lang, Project } from './types.ts'
import './workspace.css'
import { Network, Picture } from './ProductMedia.tsx'
import { amazonPhotos } from './amazonPhotos.ts'
import { Studio, StudioHead, Recent, StudioDialog } from './Studio.tsx'
import { useStudio } from './useStudio.ts'

type Screen =
  | 'studio'
  | 'home'
  | 'templates'
  | 'markets'
  | 'assets'
  | 'projects'
  | 'deliver'
  | 'source'
  | 'channel'
type Props = AccountProps & {
  saving: boolean
  saveFailed: boolean
  visible: boolean
  lang: Lang
  setLang: (language: Lang) => void
  ai: boolean
  onEdit: (p: Project, page?: 'export') => void
  current?: Project
  returnPage?: 'deliver' | 'home'
}
const tFn = (lang: Lang) => (zh: string, en: string) => (lang === 'zh' ? zh : en)
const order: Direction[] = ['hook', 'detail', 'ritual']
const channelList: Channel[] = ['tiktok', 'amazon', 'reels', 'shopify', 'tiktok']
const presets: ProductKey[] = ['audio', 'serum', 'jacket', 'lamp', 'fizz']
const unfilled: Brief = { name: '', selling: '', audience: '', cta: '', locale: 'en' }
const activeCut = (p: Project) => p.cuts.find((c) => c.id === p.active)!
function Live({ project }: { project: Project }) {
  const [sources, load] = useState<Sources>(new Map())
  const [time, seek] = useState(0)
  const [playing, setPlaying] = useState(false)
  const cut = activeCut(project)
  const len = total(cut)
  useEffect(() => {
    let ok = true
    loadSources(project.assets)
      .then((src) => {
        if (ok) load(src)
      })
      .catch(() => {})
    return () => {
      ok = false
    }
  }, [project.assets])
  useEffect(() => {
    if (!playing) return
    let id = 0
    const origin = performance.now() - time * 1000
    const frame = (now: number) => {
      const sec = (now - origin) / 1000
      seek(Math.min(len, sec))
      if (sec >= len) setPlaying(false)
      else id = requestAnimationFrame(frame)
    }
    id = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(id)
  }, [playing, len])
  return (
    <div className="mkpreview">
      <div className="mkscreen">
        <Player src={sources} cut={cut} ratio={project.ratio} time={time} />
      </div>
      <div className="mkflex mkbar">
        <button
          onClick={() => {
            if (time >= len) seek(0)
            setPlaying(!playing)
          }}
          aria-label={playing ? 'Pause' : 'Play'}
        >
          {playing ? 'Ⅱ' : <Play fill="currentColor" />}
        </button>
        <input
          type="range"
          aria-label="Timeline"
          min={0}
          max={len}
          step={0.05}
          value={time}
          onChange={(e) => {
            setPlaying(false)
            seek(+e.target.value)
          }}
        />
        <small>
          {Math.floor(time)} / {len}s
        </small>
      </div>
    </div>
  )
}
function readPrice(p: Project) {
  return p.distribution?.price.slice(4).replaceAll(',', '') ?? ''
}
function recordText(p: Project) {
  const info = p.distribution
  return info
    ? regions[info.market].flag +
        ' ' +
        outlets[info.channel].name +
        '  ·  ' +
        regions[info.market].language
    : p.ratio
}
const methodIndex = (l: Lang) => (l === 'zh' ? 0 : 1)
type Preset = { product: ProductKey; market: MarketCode; channel: Channel; direction: Direction }
const templates: Preset[] = presets
  .flatMap((product, i) =>
    [0, 1, 2].map((n) => ({
      product,
      market: markets[(i + n) % 4],
      channel: channels[(channels.indexOf(channelList[i]) + n) % 4],
      direction: order[(n + i) % 3],
    })),
  )
  .sort(
    (a, b) =>
      ((markets.indexOf(a.market) - presets.indexOf(a.product) + 8) % 4) -
      ((markets.indexOf(b.market) - presets.indexOf(b.product) + 8) % 4),
  )
function presetProject(v: Preset) {
  const k = v.product
  return buildMarket({
    ...v,
    copy: campaigns[k][v.market],
    assets: demoAssets(k),
    sku: catalogue[k].brand,
    price: '',
    source: catalogue[k].brand,
  })
}
type PageVersion = { copy: Campaign; origin: 'example' | 'manual' | 'model' }
export function Workspace({
  visible,
  lang,
  setLang,
  ai,
  onEdit,
  current,
  returnPage,
  session,
  onSession,
  saving,
  saveFailed,
}: Props) {
  const t = tFn(lang)
  const [screen, show] = useState<Screen>('studio'),
    [menu, openMenu] = useState(false)
  const [channel, pickChannel] = useState<Channel>('tiktok'),
    [market, pickMarket] = useState<MarketCode>('US')
  const [angle, setAngle] = useState<Direction>()
  const [product, setProduct] = useState<ProductKey | undefined>('audio')
  const [customSource, setSource] = useState<Brief>(unfilled),
    [assets, setAssets] = useState<Asset[]>(() => demoAssets('audio'))
  const source = product ? demoBrief(product, lang) : customSource
  const [prices, setPrices] = useState<Record<string, string>>({}),
    [sku, setSku] = useState('Riff')
  const [copies, setCopies] = useState<Record<string, PageVersion>>({})
  const [listing, setListing] = useState(''),
    [listingMessage, setListingMessage] = useState('')
  const [amazon, setAmazon] = useState<AmazonSource>()
  const [renderProject, setRenderProject] = useState<Project>()
  const importer = useRef<AbortController | null>(null)
  useEffect(() => () => importer.current?.abort(), [])
  const [draft, setDraft] = useState<Brief>(unfilled),
    [pics, setPics] = useState<Asset[]>([]),
    [code, setCode] = useState('')
  const [projects, setProjects] = useState<Project[]>([]),
    [pickProject, chooseProject] = useState('')
  const [preview, setPreview] = useState<Preset>()
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [notice, notify] = useState('')
  const [filter, selectFilter] = useState('all'),
    [query, search] = useState('')
  const [manual, showManual] = useState(false)
  const viewport = useRef<HTMLDivElement>(null),
    picker = useRef<HTMLInputElement>(null),
    fileInput = useRef<HTMLInputElement>(null)
  const prevVisible = useRef(visible)
  const studio = useStudio(lang, session.user?.id ?? 'guest', ai, () => go('studio'))
  const views: Record<'auto' | 'ask', [ReactNode, string]> = {
    auto: [<MessageSquare />, t('自动对话', 'Auto chat')],
    ask: [<Layers3 />, t('四步卡片', 'Cards')],
  }
  const tabs: Record<Screen, [ReactNode, string]> = {
    studio: views[studio.d.mode],
    home: [<House />, t('探索市场', 'Explore markets')],
    templates: [<LayoutGrid />, t('灵感模板', 'Templates')],
    markets: [<Globe2 />, t('多市场对照', 'Market versions')],
    assets: [<Boxes />, t('商品素材库', 'Product library')],
    projects: [<FolderOpen />, t('我的项目', 'My projects')],
    deliver: [<PackageOpen />, t('交付中心', 'Delivery')],
    source: [<Plus />, t('新建出海项目', 'New campaign')],
    channel: [<Store />, outlets[channel].name],
  }
  function go(s: Screen) {
    if (busy) return
    setError('')
    openMenu(false)
    setPreview(undefined)
    selectFilter('all')
    search('')
    showManual(false)
    show(s)
    viewport.current?.scrollTo(0, 0)
  }
  useEffect(() => {
    if (!visible) {
      prevVisible.current = false
      return
    }
    if (!prevVisible.current && returnPage) {
      go(returnPage)
      if (current) chooseProject(current.id)
    }
    prevVisible.current = true
    let ok = true
    listProjects(session.user?.id)
      .then((items) => {
        if (ok)
          setProjects(current ? [current, ...items.filter((x) => x.id !== current.id)] : items)
      })
      .catch(() => {
        if (ok && current) setProjects([current])
      })
    return () => {
      ok = false
    }
  }, [visible, current?.id])
  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => notify(''), 2800)
    return () => clearTimeout(timer)
  }, [notice])
  useEffect(() => {
    if (!visible) return
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        openMenu(false)
        setPreview(undefined)
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [visible])
  if (!visible) return null
  const m = regions[market],
    out = outlets[channel],
    dir = angle ?? out.default,
    verKey = market + channel
  const regionPrice = prices[market] || ''
  const version =
    copies[verKey] ??
    (product ? { copy: campaigns[product][market], origin: 'example' } : undefined)
  const working =
    version?.copy ??
    (source.locale === (market === 'JP' ? 'ja' : market === 'MX' ? 'es' : 'en')
      ? fromSource(source)
      : fromSource(unfilled))
  const full = validCopy(working)
  const player = preview ? presetProject(preview) : undefined
  const chosen = projects.find((p) => p.id === pickProject) ?? projects[0]
  const setChannel = (v: Channel) => {
    pickChannel(v)
    setAngle(undefined)
    showManual(false)
    setError('')
  }
  const setMarket = (v: MarketCode) => {
    pickMarket(v)
    showManual(false)
    setError('')
  }
  function resetVersions() {
    setCopies({})
    setPrices({})
    setAngle(undefined)
    setError('')
  }
  function selectProduct(key: ProductKey) {
    setProduct(key)
    resetVersions()
    setAssets(demoAssets(key))
    setSku(catalogue[key].brand)
  }
  function start(fresh = true) {
    setDraft(fresh ? { ...unfilled, locale: lang } : source)
    setPics(fresh ? [] : assets)
    setCode(fresh ? '' : sku)
    setListing('')
    setListingMessage('')
    setAmazon(undefined)
    go('source')
  }
  async function importAmazon(site: MarketCode, asin: string) {
    if (
      (draft.name || draft.selling || pics.length || draft.cta || draft.audience || code) &&
      !confirm(
        t(
          '用亚马逊商品资料替换当前草稿和图片？',
          'Replace this draft and its photos with the Amazon listing?',
        ),
      )
    )
      return
    const controller = new AbortController()
    importer.current = controller
    setBusy(true)
    setListingMessage('')
    try {
      const { source: item, photos } = await amazonPhotos(
        site,
        asin,
        AbortSignal.any([controller.signal, AbortSignal.timeout(35000)]),
      )
      setAmazon(item)
      setDraft(briefFromAmazon(item))
      setPics(photos)
      setCode(asin)
      setMarket(site)
      setChannel('amazon')
      setListingMessage(
        [
          'Amazon',
          site,
          asin,
          item.bullets.length + t(' 条卖点', ' highlights'),
          photos.length + t(' 张图片', ' photos'),
        ].join(' · '),
      )
      if (!photos.length)
        setError(
          t(
            '未能读取商品图，请上传商品照片。',
            'We could not load the gallery. Add your own product photos.',
          ),
        )
      else if (!readyToFilm(briefFromAmazon(item), item))
        setError(
          t(
            '请补齐三个简短的商品卖点。',
            'Add three short features, one per line, to generate your video.',
          ),
        )
    } catch {
      if (controller.signal.aborted) return
      setError(
        t(
          '无法读取该亚马逊详情页。原草稿已保留，可粘贴商品说明并上传照片。',
          'Could not read that Amazon listing. Your draft is unchanged. Paste the details and add photos manually.',
        ),
      )
      if (!code && !draft.name && !draft.selling && !pics.length) {
        setCode(asin)
        setMarket(site)
        setChannel('amazon')
        setListingMessage(
          'Amazon · ' + site + ' · ' + asin + ' · ' + t('只识别到链接', 'Link only'),
        )
      }
    } finally {
      importer.current = null
      setBusy(false)
    }
  }
  const direct = amazon && code === amazon.asin && market === amazon.market && channel === 'amazon'
  const readyForVideo = direct && pics.length > 0 && readyToFilm(draft, amazon)
  function importText() {
    if (busy) return
    try {
      const x = inspectListing(listing)
      setError('')
      if (x.platform === 'Amazon' && location.protocol !== 'file:') {
        if (x.market && x.sku) return void importAmazon(x.market, x.sku)
        return setError(
          t(
            '请粘贴包含商品编号的完整亚马逊链接。',
            'Paste a full Amazon product link containing the ASIN.',
          ),
        )
      }
      if (x.market) pickMarket(x.market)
      const inferred = channels.find((k) => outlets[k].name === x.platform)
      if (inferred) setChannel(inferred)
      if (x.sku) setCode(x.sku)
      if (x.name) setDraft({ ...draft, name: x.name, selling: x.selling })
      setListingMessage(
        x.name
          ? t('已填入商品名和卖点，请核对。', 'Check the imported details below.')
          : [
              x.platform,
              x.sku,
              x.market,
              t(
                '已识别链接。请补充商品信息与图片，本机不抓取网页。',
                'Link recognized. Add your product details and photos below.',
              ),
            ]
              .filter(Boolean)
              .join(' · '),
      )
    } catch {
      setError(t('请检查商品链接或商品资料。', 'Check the link or pasted product details.'))
    }
  }
  async function addPhotos(files: File[]) {
    if (!files.length || busy) return
    setBusy(true)
    setError('')
    try {
      setPics([...pics, ...(await upload(files, 8 - pics.length))])
    } catch {
      setError(
        t(
          '最多 8 张，每张不超过 18 MiB。请使用 JPG、PNG 或 WebP。',
          'Up to 8 JPG, PNG or WebP files, 18 MiB each.',
        ),
      )
    } finally {
      setBusy(false)
    }
  }
  function assignCopy(copy: Campaign, origin: PageVersion['origin'] = 'manual') {
    setCopies((old) => ({ ...old, [verKey]: { copy, origin } }))
    setError('')
  }
  async function localize() {
    if (!ai || busy) return
    setBusy(true)
    setError('')
    try {
      const res = await fetch('/api/localize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ brief: source, market, channel }),
        signal: AbortSignal.timeout(65000),
      })
      if (!res.ok) throw Error()
      const next = await res.json()
      if (!validCopy(next)) throw Error()
      assignCopy(next, 'model')
      showManual(true)
    } catch {
      setError(
        t(
          '未获得可用的当地文案，已保留当前内容。',
          'Could not localize the copy. Current version kept.',
        ),
      )
    } finally {
      setBusy(false)
    }
  }
  function launch() {
    try {
      if (!full) {
        showManual(true)
        throw Error('copy')
      }
      const project = buildMarket({
        market,
        channel,
        direction: dir,
        assets,
        copy: working,
        price: regionPrice,
        source: source.name,
        original: source,
        sku,
        product,
      })
      onEdit(project)
    } catch (e) {
      setError(
        e instanceof Error && e.message === 'price'
          ? t(
              '请检查当地售价。日元请填整数，其他币种最多两位小数。',
              'Enter a positive local price. Use whole yen or up to two decimals.',
            )
          : t('请补充所有当地文案再进入剪辑。', 'Complete the local copy first.'),
      )
    }
  }
  async function importFull(file?: File) {
    if (!file || busy) return
    setBusy(true)
    setError('')
    try {
      if (file.size > 48 * 1024 * 1024) throw Error()
      const p = parseProject(await file.text())
      await loadSources(p.assets)
      onEdit({ ...p, id: uid() })
    } catch {
      setError(
        t('无法导入项目。请选择完整 .pitchwick.json 文件。', 'Choose a full .pitchwick.json backup.'),
      )
    } finally {
      setBusy(false)
    }
  }
  function reuse(p: Project) {
    const r = p.distribution
    resetVersions()
    if (r?.product) {
      selectProduct(r.product)
      setAssets(p.assets)
    } else {
      setProduct(undefined)
      setAssets(p.assets)
      setSource(r?.original ?? p.brief)
      setSku(r?.sku ?? '')
    }
    if (r) {
      pickChannel(r.channel)
      pickMarket(r.market)
      setPrices({ [r.market]: readPrice(p) })
      if (r.local) setCopies({ [r.market + r.channel]: { origin: 'manual', copy: r.local } })
      setAngle(p.active)
    }
    go('markets')
  }
  function pickPreset(v: Preset, useSample: boolean) {
    if (useSample) selectProduct(v.product)
    pickChannel(v.channel)
    if (useSample) pickMarket(v.market)
    setAngle(v.direction)
    go('markets')
  }
  function exportFile(p: Project, kind: 'srt' | 'txt' | 'board' | 'project') {
    const name = p.label.replace(/[\\/:*?"<>|]/g, '-')
    const text =
      kind === 'srt'
        ? makeSrt(activeCut(p))
        : kind === 'txt'
          ? handoff(p)
          : JSON.stringify(kind === 'board' ? exportBoard(p) : p, null, 2)
    download(
      new Blob([text], {
        type:
          kind === 'board' || kind === 'project' ? 'application/json' : 'text/plain;charset=utf-8',
      }),
      name + (kind === 'project' ? '.pitchwick.json' : kind === 'board' ? '.board.json' : '.' + kind),
    )
  }
  const goOut = (c: Channel) => {
    setChannel(c)
    go('channel')
  }
  const shop = (channel: Channel) => (
    <>
      <Network channel={channel} />
      <span>{outlets[channel].name}</span>
    </>
  )
  const channelPick = (
    <ChannelPicker lang={lang} value={channel} disabled={busy} onChange={setChannel} />
  )
  const marketPick = (
    <MarketPicker lang={lang} value={market} disabled={busy} onChange={setMarket} />
  )
  const productName = product ? catalogue[product][lang] : source.name
  const marketBar = (
    <div className="mkmarkets">
      {markets.map((k) => {
        const r = regions[k]
        const line = product ? campaigns[product][k] : undefined
        const c = copies[k + channel]?.copy ?? line
        return (
          <button key={k} aria-pressed={market === k} disabled={busy} onClick={() => setMarket(k)}>
            <div className="mkflex">
              <i>{r.flag}</i>
              <div>
                <b>{r[lang]}</b>
                <small>{r.language}</small>
              </div>
              <span className="mkpush" />
              {market === k && <Check />}
            </div>
            <strong lang={r.locale}>
              {(c && c[dir === 'hook' ? 'hook' : dir === 'detail' ? 'detail' : 'situation']) ||
                t('待填写本地文案', 'Add local copy')}
            </strong>
            <small>
              {r.currency} {prices[k] || '—'}
            </small>
          </button>
        )
      })}
    </div>
  )
  const channelCards = (
    <div className="mkchannels">
      {channels.map((c) => (
        <button key={c} onClick={() => goOut(c)}>
          <Network channel={c} />
          <div>
            <b>{outlets[c].name}</b>
            <small>
              {outlets[c][lang]} · {outlets[c].ratio}
            </small>
          </div>
          <ArrowUpRight />
        </button>
      ))}
    </div>
  )
  function templateGrid(list: Preset[]) {
    return (
      <div className="mkgallery">
        {list.map((v) => {
          const a = catalogue[v.product],
            r = regions[v.market],
            o = outlets[v.channel]
          const img = demoAssets(v.product)[
            v.direction === 'detail' ? 1 : v.direction === 'ritual' && a.panel === -1 ? 2 : 0
          ]
          return (
            <button key={v.product + v.channel} className="mkcard" onClick={() => setPreview(v)}>
              <div className="mkcover">
                <Picture a={img} />
                <span className="mkbadge">
                  <Network channel={v.channel} />
                  {r.flag} {v.market}
                </span>
                <span className="mkplay">
                  <Play fill="currentColor" />
                </span>
                <span className="mkclock">{duration(v.channel)}s</span>
              </div>
              <b>
                {a.cat[methodIndex(lang)]} · {methods[v.direction][methodIndex(lang)]}
              </b>
              <small>
                {o.name}　/　{r.language}
              </small>
            </button>
          )
        })}
      </div>
    )
  }
  const title = (name: string, children?: ReactNode) => (
    <div className="mkline">
      <h2>{name}</h2>
      {children}
    </div>
  )
  const candidate = templates.filter(
    (v) =>
      (filter === 'all' || v.product === filter) &&
      [
        catalogue[v.product][lang],
        regions[v.market][lang],
        outlets[v.channel].name,
        regions[v.market].language,
        methods[v.direction][methodIndex(lang)],
        catalogue[v.product].brand,
      ]
        .join(' ')
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  )
  const homePicks = [
    ...new Set<ProductKey>([product ?? 'audio', 'audio', 'serum', 'jacket', 'fizz', 'lamp']),
  ].slice(0, 3)
  const lead = dir === 'hook' ? working.hook : dir === 'detail' ? working.detail : working.situation
  const inputs: (keyof Omit<Campaign, 'features'>)[] = [
    'name',
    'audience',
    'hook',
    'detail',
    'situation',
    'closer',
    'caption',
  ]
  const labels = [
    t('当地商品名', 'Local title'),
    t('使用人群或场合', 'Audience or occasion'),
    t('社媒开场', 'Social hook'),
    t('细节开场', 'Detail opener'),
    t('场景开场', 'Lifestyle opener'),
    t('行动引导', 'Call to action'),
    t('社媒帖文', 'Social caption'),
  ]
  const cover = (p: Project) => (
    <Picture a={p.assets.find((a) => a.id === activeCut(p).shots[0].assetId) ?? p.assets[0]} />
  )
  const heading = (h: string, s: string) => (
    <div className="mkheading">
      <h1>{h}</h1>
      <p>{s}</p>
    </div>
  )
  function recent(items: Project[]) {
    return (
      <div className="mkrows">
        {items.map((p) => (
          <div className="mkproject" key={p.id}>
            <button className="mkprojectLink" onClick={() => onEdit(p)}>
              <span className="mkmini">{cover(p)}</span>
              <div>
                <b>{p.label}</b>
                <small>{recordText(p)}</small>
              </div>
            </button>
            <div className="mksub">
              {p.ratio}　·　{total(activeCut(p))}s
            </div>
            <small>
              {new Date(p.updated).toLocaleDateString(lang === 'zh' ? 'zh-CN' : 'en-US')}
            </small>
            <button className="mka" onClick={() => reuse(p)}>
              <Repeat2 />
              {t('换市场', 'Reuse')}
            </button>
            <button
              className="mkborder"
              onClick={() => {
                chooseProject(p.id)
                go('deliver')
              }}
            >
              {t('交付', 'Deliver')}
              <ChevronRight />
            </button>
          </div>
        ))}
      </div>
    )
  }
  const categoryPills = (
    <div className="mkflex mkwrap">
      <button
        className="mkpill"
        aria-pressed={filter === 'all'}
        onClick={() => selectFilter('all')}
      >
        {t('全部', 'All')}
      </button>
      {products.map((k) => (
        <button
          key={k}
          className="mkpill"
          aria-pressed={filter === k}
          onClick={() => selectFilter(k)}
        >
          {catalogue[k].cat[methodIndex(lang)]}
        </button>
      ))}
    </div>
  )
  const newCampaign = () => start(true)
  const currentProject = (
    <div className="mkflex mkcurrent">
      <span className="mkmini">
        <Picture a={assets[0]} />
      </span>
      <div>
        <b>{productName}</b>
        <small>
          {sku || t('自有商品', 'Your product')} · {assets.length} {t('张图片', 'photos')}
        </small>
      </div>
      <button
        aria-label={t('更换商品', 'Choose product')}
        title={t('更换商品', 'Choose product')}
        className="mka"
        onClick={() => go('assets')}
      >
        <Repeat2 />
      </button>
    </div>
  )
  const noItems = (
    <div className="mkempty">
      <FolderOpen />
      <h2>{t('还没有出海项目', 'No projects yet')}</h2>
      <p>
        {t(
          '在多市场对照里确定版本，进入剪辑后会自动保存。',
          'Pick a market version and start editing to save a project.',
        )}
      </p>
      <button className="mkcta" onClick={() => go('markets')}>
        {t('查看市场版本', 'See market versions')}
        <ArrowRight />
      </button>
    </div>
  )
  return (
    <div
      className={'mkroot' + (menu ? ' mkopen' : '')}
      lang={lang}
      aria-busy={busy || !!studio.busy}
    >
      {menu && (
        <button className="mkmask" aria-label="Close menu" onClick={() => openMenu(false)} />
      )}
      <div className="mkrail">
        <button className="mkbrand" onClick={() => go('home')}>
          <img src={mediaUrl('/mark.svg')} alt="" />
          Pitchwick
        </button>
        <button
          className="mkcta mknew"
          disabled={!studio.loaded || !!studio.busy}
          onClick={() => studio.start('auto')}
        >
          <Plus />
          {t('新建对话', 'New chat')}
        </button>
        <div className="mkgroup">{t('工作台', 'WORKSPACE')}</div>
        <button
          className="mknav"
          aria-current={screen === 'home' ? 'page' : undefined}
          title={tabs.home[1]}
          onClick={() => go('home')}
        >
          {tabs.home[0]}
          {t('首页', 'Home')}
        </button>
        {(['auto', 'ask'] as const).map((mode) => (
          <button
            key={mode}
            className="mknav"
            aria-current={screen === 'studio' && studio.d.mode === mode ? 'page' : undefined}
            disabled={!studio.loaded || !!studio.busy || busy}
            onClick={() => {
              studio.mode(mode)
              go('studio')
            }}
          >
            {views[mode][0]}
            {views[mode][1]}
          </button>
        ))}
        <button
          className="mknav"
          disabled={!!studio.busy}
          onClick={() => {
            openMenu(false)
            studio.show('catalog')
          }}
        >
          <SlidersHorizontal />
          {t('工具箱', 'Tools')}
        </button>
        {(['templates', 'markets', 'assets', 'projects', 'deliver'] as Screen[]).map(
          (k) => (
            <button
              key={k}
              className="mknav"
              aria-current={screen === k ? 'page' : undefined}
              onClick={() => go(k)}
            >
              {tabs[k][0]}
              {tabs[k][1]}
              {k === 'projects' && projects.length > 0 && <small>{projects.length}</small>}
            </button>
          ),
        )}
        <Recent s={studio} />
        <details className="rs-outlets">
          <summary>
            {t('发布渠道', 'Channels')}
            <ChevronDown />
          </summary>
          {channels.map((c) => (
            <button
              key={c}
              className="mknav"
              aria-current={screen === 'channel' && c === channel ? 'page' : undefined}
              onClick={() => goOut(c)}
            >
              {shop(c)}
            </button>
          ))}
        </details>
        <div className="mkfoot">
          <div className="mkflex">
            <span className="mkicon">
              <Globe2 />
            </span>
            <div>
              <b>{t('跨境电商', 'Cross-border')}</b>
              <small>{t('本地工作区', 'Local workspace')}</small>
            </div>
          </div>
        </div>
      </div>
      <div className={'mkbody' + (screen === 'studio' ? ' rs-body' : '')} ref={viewport}>
        <div className="mkhead">
          <button className="mkmobile" aria-label="Menu" onClick={() => openMenu(!menu)}>
            <Menu />
          </button>
          <button className="mkcrumb" onClick={() => go('home')}>
            {t('跨境电商', 'Cross-border')}
          </button>
          <ChevronRight />
          <strong>{tabs[screen][1]}</strong>
          <span className="mkpush" />
          <StudioHead s={studio} />
          <LanguagePicker lang={lang} onChange={setLang} />
          <span className="mkdivider" />
          <button className="mkproj" onClick={() => go('projects')}>
            <FolderOpen />
            {t('项目库', 'Projects')}
          </button>
          <Account
            session={session}
            onSession={onSession}
            lang={lang}
            disabled={busy || saving || !!studio.busy}
            unsaved={
              studio.loadError ||
              saveFailed ||
              !product ||
              !!listing ||
              !!pics.length ||
              !!draft.name ||
              !!draft.selling ||
              !!draft.cta ||
              !!draft.audience ||
              !!code ||
              Object.keys(copies).length > 0 ||
              Object.keys(prices).length > 0
            }
          />
        </div>
        <div className="mkcontent" key={screen}>
          {screen === 'studio' && <Studio s={studio} />}
          {screen === 'home' && (
            <>
              <div className="mkhero">
                <div className="mkheroL">
                  <div className="mkroute">
                    <Globe2 />
                    　GLOBAL STUDIO <span /> {market} / {m.currency}
                  </div>
                  <h1>{t('这款商品，卖到哪里？', 'Where are you selling?')}</h1>
                  <p>
                    {t(
                      '选好市场和渠道，把商品资料变成当地受众看得懂的短视频。',
                      'Create product videos tailored to each market and sales channel.',
                    )}
                  </p>
                  <div className="mkcomposer">
                    <div className="mkflex mkchoice">
                      {marketPick}
                      {channelPick}
                    </div>
                    <div className="mkflex mkcomposebottom">
                      <button className="mkitem" onClick={() => go('assets')}>
                        <span className="mkmini">
                          <Picture a={assets[0]} />
                        </span>
                        <span>{productName}</span>
                        <ChevronDown />
                      </button>
                      <button className="mkcta" onClick={() => go('markets')}>
                        {t('查看当地方案', 'Plan campaign')}
                        <ArrowRight />
                      </button>
                    </div>
                  </div>
                  <div className="mkflex mklinks">
                    <button onClick={newCampaign}>
                      <Link2 />
                      {t('粘贴商品链接', 'Paste product link')}
                    </button>
                    <button
                      onClick={() => {
                        start()
                        requestAnimationFrame(() => picker.current?.click())
                      }}
                    >
                      <ImagePlus />
                      {t('上传商品图', 'Upload images')}
                    </button>
                    <button onClick={() => start(false)}>
                      <PencilLine />
                      {t('编辑商品资料', 'Edit brief')}
                    </button>
                  </div>
                </div>
                <div className="mkposters">
                  <svg className="mkorbit" viewBox="0 0 500 350" fill="none" aria-hidden="true">
                    <ellipse
                      cx="287"
                      cy="197"
                      rx="342"
                      ry="119"
                      transform="rotate(-26 287 197)"
                      stroke="white"
                      strokeDasharray="5 6"
                      strokeWidth="1.5"
                    />
                    <circle cx="396" cy="46" r="7" stroke="white" strokeWidth="4" fill="#616af3" />
                    <circle cx="17" cy="242" r="7" stroke="white" strokeWidth="4" fill="#6269d7" />
                  </svg>
                  {[1, 2, 0].map((n) => {
                    const k = homePicks[n],
                      a = n === 0 ? assets[0] : demoAssets(k)[0],
                      code = n === 0 ? market : markets[(markets.indexOf(market) + n) % 4]
                    return (
                      <button
                        key={n}
                        className={'mkposter mp' + n}
                        onClick={() => {
                          if (n) {
                            selectProduct(k)
                            setMarket(code)
                          }
                          go('markets')
                        }}
                        aria-label={
                          regions[code][lang] + ' ' + (n === 0 ? productName : catalogue[k][lang])
                        }
                      >
                        <Picture a={a} />
                        <span className="mkstamp">
                          {regions[code].flag}　{code}
                        </span>
                        {n === 0 && (
                          <>
                            <span className="mkpostertext" lang={m.locale}>
                              {lead || productName}
                            </span>
                            <span className="mkposterbottom">
                              <Network channel={channel} />
                              {out.name}　·　{duration(channel)}s
                            </span>
                          </>
                        )}
                      </button>
                    )
                  })}
                </div>
              </div>
              {title(
                t('按渠道创作', 'Create by channel'),
                <span className="mksoft">
                  {t('预设画幅与节奏可在剪辑时调整', 'Editable formats and pacing')}
                </span>,
              )}
              {channelCards}
              {title(
                t('全球创意灵感', 'Global inspiration'),
                <button className="mka" onClick={() => go('templates')}>
                  {t('所有模板', 'All templates')}
                  <ArrowRight />
                </button>,
              )}
              {templateGrid(templates.slice(0, 5))}
              {projects.length > 0 && (
                <>
                  {title(
                    t('最近项目', 'Recently edited'),
                    <button className="mka" onClick={() => go('projects')}>
                      {t('全部项目', 'View all')}
                      <ArrowRight />
                    </button>,
                  )}
                  {recent(projects.slice(0, 3))}
                </>
              )}
            </>
          )}
          {screen === 'templates' && (
            <>
              {heading(
                t('灵感模板', 'Creative templates'),
                t(
                  '按品类挑选开场与镜头节奏。可以直接预览，或将结构套到自己的商品上。',
                  'Preview an opening and reuse its pacing with your own product.',
                ),
              )}
              <div className="mkline mkwrap">
                {categoryPills}
                <label className="mksearch">
                  <Search />
                  <input
                    value={query}
                    placeholder={t('搜索市场、渠道或品牌', 'Market, channel or brand')}
                    onChange={(e) => search(e.target.value)}
                  />
                </label>
              </div>
              {candidate.length ? (
                templateGrid(candidate)
              ) : (
                <div className="mkempty">
                  <h2>{t('没有匹配的模板', 'No matching templates')}</h2>
                  <button
                    className="mkborder"
                    onClick={() => {
                      selectFilter('all')
                      search('')
                    }}
                  >
                    {t('清空筛选', 'Clear filters')}
                  </button>
                </div>
              )}
            </>
          )}
          {screen === 'assets' && (
            <>
              {heading(
                t('商品素材库', 'Product library'),
                t(
                  '选择商品后，可以为同一组素材制作不同市场的版本。',
                  'Select a product to use the same media across markets.',
                ),
              )}
              {title(
                t('示例商品', 'Sample products'),
                <button className="mkcta" onClick={newCampaign}>
                  <Plus />
                  {t('添加商品', 'Add product')}
                </button>,
              )}
              <div className="mkgallery">
                {products.map((k) => (
                  <button
                    className="mkcard"
                    key={k}
                    onClick={() => {
                      selectProduct(k)
                      go('markets')
                    }}
                  >
                    <div className="mkcover mkassets">
                      <Picture a={demoAssets(k)[1]} />
                      <span className="mkclock">
                        {demoAssets(k).length} {t('张图片', 'photos')}
                      </span>
                    </div>
                    <b>{catalogue[k][lang]}</b>
                    <small>
                      {catalogue[k].cat[methodIndex(lang)]} ·{' '}
                      {t('查看四个市场', 'See four markets')}
                    </small>
                  </button>
                ))}
              </div>
              {title(t('从已有项目复用', 'Reuse a saved project'))}
              {projects.length ? recent(projects) : noItems}
            </>
          )}
          {screen === 'channel' && (
            <>
              <div className="mkchannelhero">
                <div className="mkflex">
                  <Network channel={channel} />
                  <h1>{out.name}</h1>
                </div>
                <h2>
                  {t('为', 'For ')}
                  {m[lang]}
                  {t('市场制作', ' · ')}
                  {out[lang]}
                </h2>
                <p>
                  {
                    {
                      tiktok: t(
                        '从一个问题或醒目的卖点开头。先抓住注意力，再带出使用场景和购买引导。',
                        'Lead with a hook. Show a benefit, a use case and a call to action.',
                      ),
                      amazon: t(
                        '让顾客先看到商品全貌，再看细节和规格。画面保留完整商品，片尾回到品名。',
                        'Lead with a clear product view. Show details and specifications and close on the name.',
                      ),
                      reels: t(
                        '先展示使用场景，再把商品自然带进画面。短句配合更快的镜头切换。',
                        'Open on a moment from daily life, then reveal the product with short, quick cuts.',
                      ),
                      shopify: t(
                        '从商品细节切入，展示使用体验，以明确的下一步结束。',
                        'Start with a detail, show the experience and close on a clear next step.',
                      ),
                    }[channel]
                  }
                </p>
                <div className="mkflex mkwrap">
                  {marketPick}
                  <b>
                    {out.ratio}　·　{duration(channel)}s　·　{m.language}
                  </b>
                </div>
                <div className="mkflex mkwrap">
                  {currentProject}
                  <button className="mkcta" onClick={() => go('markets')}>
                    {t('按此方案创作', 'Use this format')}
                    <ArrowRight />
                  </button>
                </div>
              </div>
              {title(t('渠道模板', 'Channel templates'))}
              {templateGrid(templates.filter((v) => v.channel === channel))}
            </>
          )}
          {screen === 'projects' && (
            <>
              {heading(
                t('我的项目', 'My projects'),
                t(
                  '按市场分别保存。切换设备或清除浏览器数据前，请下载项目备份。',
                  'Each market has its own project. Back up projects before switching devices or clearing site data.',
                ),
              )}
              <div className="mkline mkwrap">
                <label className="mksearch">
                  <Search />
                  <input
                    value={query}
                    aria-label={t('搜索项目或渠道', 'Search projects or channels')}
                    placeholder={t('搜索项目或渠道', 'Search projects')}
                    onChange={(e) => search(e.target.value)}
                  />
                </label>
                <div className="mkflex">
                  <button className="mkborder" onClick={() => fileInput.current?.click()}>
                    <Upload />
                    {t('导入项目', 'Import project')}
                  </button>
                  <button className="mkcta" onClick={newCampaign}>
                    <Plus />
                    {t('新建', 'New')}
                  </button>
                </div>
              </div>
              <input
                ref={fileInput}
                type="file"
                hidden
                accept=".json"
                disabled={busy}
                onChange={(e) => {
                  importFull(e.target.files?.[0])
                  e.target.value = ''
                }}
              />
              {projects.length ? (
                projects.some((p) =>
                  (p.label + recordText(p)).toLowerCase().includes(query.toLowerCase()),
                ) ? (
                  recent(
                    projects.filter((p) =>
                      (p.label + recordText(p)).toLowerCase().includes(query.toLowerCase()),
                    ),
                  )
                ) : (
                  <div className="mkempty">{t('没有找到匹配的项目', 'No matching projects')}</div>
                )
              ) : (
                noItems
              )}
            </>
          )}
          {screen === 'source' && (
            <>
              {heading(
                t('新建出海项目', 'New campaign'),
                t(
                  '从商品页复制资料，或直接上传图片并填写卖点。',
                  'Add your product details and photos, then choose where to sell.',
                ),
              )}
              <div className="mkcols">
                <div className="mkbox">
                  <h2>{t('商品资料', 'Product details')}</h2>
                  <div className="mkfield">
                    <label htmlFor="paste">
                      {t('商品链接或详情页文字', 'Product link or listing text')}
                    </label>
                    <textarea
                      id="paste"
                      disabled={busy}
                      value={listing}
                      placeholder={t(
                        '粘贴 Amazon、TikTok Shop 等商品链接，或分行粘贴商品名和描述',
                        'Paste a product link, or enter the product name on the first line and the description below.',
                      )}
                      onChange={(e) => {
                        setListing(e.target.value)
                        setListingMessage('')
                        setAmazon(undefined)
                        setError('')
                      }}
                    />
                    <div className="mkflex">
                      <p>
                        {listingMessage ||
                          t(
                            location.protocol === 'file:'
                              ? '离线版只识别链接。自动导入商品资料和图片请使用本机服务版。'
                              : '亚马逊商品链接可自动导入商品名、卖点和图片。其他平台仅识别网址。',
                            location.protocol === 'file:'
                              ? 'Offline mode reads links only. Use the local server to import Amazon descriptions and photos.'
                              : 'Import the title, features and photos from an Amazon product page. Other links provide listing IDs only.',
                          )}
                      </p>
                      <button
                        className="mkborder"
                        disabled={!listing.trim() || busy}
                        onClick={importText}
                      >
                        <Link2 />
                        {t('识别', 'Extract')}
                      </button>
                    </div>
                  </div>
                  {amazon && (
                    <details className="amz-source">
                      <summary>
                        {t(
                          '查看亚马逊原始标题和卖点',
                          'View original title and product highlights',
                        )}
                      </summary>
                      <p>
                        <b>{amazon.title}</b>
                      </p>
                      <ul>
                        {amazon.bullets.map((bullet, i) => (
                          <li key={i}>{bullet}</li>
                        ))}
                      </ul>
                    </details>
                  )}
                  {(['name', 'selling', 'audience', 'cta'] as const).map((key, index) => (
                    <label className="mkfield" key={key}>
                      {
                        [
                          t('商品名 *', 'Product name *'),
                          amazon
                            ? t('视频卖点（每行一条）*', 'Video highlights (one per line) *')
                            : t('已知卖点与规格 *', 'Verified features and specs *'),
                          t('使用人群或场景', 'Audience or occasion'),
                          t('行动引导', 'Call to action'),
                        ][index]
                      }
                      {key === 'selling' ? (
                        <textarea
                          maxLength={240}
                          value={draft[key]}
                          onChange={(e) => setDraft({ ...draft, [key]: e.target.value })}
                          placeholder={
                            amazon
                              ? t(
                                  '视频使用前三行，每行一个卖点，最多 44 字。',
                                  'Use one highlight per line, up to 44 characters. The first three appear in the video.',
                                )
                              : t(
                                  '请用逗号分隔，缺少依据的描述先留空',
                                  'Separate features with commas, e.g. soft ear cushions, adjustable headband',
                                )
                          }
                        />
                      ) : (
                        <input
                          maxLength={key === 'audience' ? 80 : 44}
                          value={draft[key]}
                          onChange={(e) => setDraft({ ...draft, [key]: e.target.value })}
                        />
                      )}
                    </label>
                  ))}
                  <div className="mkdual">
                    <label className="mkfield">
                      {t('商品编号', 'SKU / ASIN')}
                      <input
                        maxLength={96}
                        value={code}
                        onChange={(e) => setCode(e.target.value)}
                      />
                    </label>
                    <div className="mkfield">
                      {t('资料语言', 'Brief language')}
                      <Picker<Brief['locale']>
                        label={t('资料语言', 'Brief language')}
                        value={draft.locale}
                        onChange={(locale) => setDraft({ ...draft, locale })}
                        choices={[
                          { id: 'en', label: 'English' },
                          { id: 'ja', label: '日本語' },
                          { id: 'es', label: 'Español' },
                          { id: 'zh', label: t('中文', 'Chinese') },
                        ]}
                      />
                    </div>
                  </div>
                </div>
                <div className="mkbox">
                  <button
                    className="mkcta mkfull"
                    disabled={!draft.name.trim() || !draft.selling.trim() || busy}
                    onClick={() =>
                      studio.accept({
                        name: draft.name,
                        features: draft.selling,
                        photos: pics,
                        market,
                        channel,
                        sku: code,
                        listing: amazon,
                      })
                    }
                  >
                    <MessageSquare />
                    {studio.d.mode === 'auto'
                      ? t('进入自动对话', 'Continue in Auto chat')
                      : t('进入四步卡片', 'Continue in Cards')}
                  </button>
                  {direct && (
                    <details className="rs-original">
                      <summary>{t('以前的本机导出选项', 'Local export options')}</summary>{' '}
                      <div className="amz-quick">
                        <div>
                          <b>{t('亚马逊商品视频', 'Amazon listing video')}</b>
                          <small>20s · 16:9 · 1080p · {t('静音', 'Silent')}</small>
                        </div>
                        <button
                          className="mkcta"
                          disabled={!readyForVideo || busy}
                          onClick={() => {
                            try {
                              setError('')
                              setRenderProject(amazonProject(amazon, draft, pics))
                            } catch {
                              setError(
                                t(
                                  '请检查商品名、图片及前三条卖点。',
                                  'Check the product name, photos and first three features.',
                                ),
                              )
                            }
                          }}
                        >
                          <Play />
                          {t('生成视频', 'Generate video')}
                        </button>
                        {!readyForVideo && (
                          <small>
                            {t(
                              '请确认商品名、资料语言、至少一张图片和三条短卖点（每条最多 44 字）。',
                              'Check the name and listing language. Add at least one photo and three highlights of up to 44 characters each.',
                            )}
                          </small>
                        )}
                      </div>
                    </details>
                  )}
                  <h2>{t('商品图片', 'Product photos')}</h2>
                  <input
                    type="file"
                    ref={picker}
                    accept="image/jpeg,image/png,image/webp"
                    hidden
                    multiple
                    disabled={busy}
                    onChange={(e) => {
                      addPhotos(Array.from(e.target.files ?? []))
                      e.target.value = ''
                    }}
                  />
                  <button
                    className={'mkdrop' + (amazon ? ' amz-drop' : '')}
                    disabled={busy || pics.length >= 8}
                    onClick={() => picker.current?.click()}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault()
                      addPhotos([...e.dataTransfer.files])
                    }}
                  >
                    <ImagePlus />
                    {t('选择或拖入商品照片', 'Choose or drop photos')}
                    <small>{pics.length}/8 · JPG / PNG / WebP · 18 MiB</small>
                  </button>
                  <div className={'mkpics' + (amazon ? ' amz-photos' : '')}>
                    {pics.map((a, i) => (
                      <button
                        key={a.id}
                        title={t('移除', 'Remove')}
                        disabled={busy}
                        onClick={() => setPics(pics.filter((x) => x.id !== a.id))}
                      >
                        <Picture a={a} />
                        <X />
                        <b>{i + 1}</b>
                      </button>
                    ))}
                  </div>
                  <p>
                    {amazon
                      ? t(
                          '点击缩略图可移除不合适的图片。请核对原商品资料，确认有权使用图片后再发布。',
                          'Click a thumbnail to remove it. Check the product claims and image rights before publishing.',
                        )
                      : t(
                          '按主图、细节、使用场景的顺序添加照片。图片只在浏览器中处理。',
                          'Add a hero shot, a detail and a lifestyle image in that order. Photos stay in this browser.',
                        )}
                  </p>
                  <div className="mkline">
                    <h2>{t('去哪里卖', 'Destination')}</h2>
                  </div>
                  <div className="mkflex mkwrap">
                    {marketPick}
                    {channelPick}
                  </div>
                  <p className="mkdescription">
                    {t(
                      '下一步逐市场确认文案和价格。进入剪辑后，项目自动保存在本机。',
                      'Next, review the copy and price for each market. Your project saves in this browser when you open the editor.',
                    )}
                  </p>
                  <button
                    className="mkcta mkfull"
                    disabled={busy || !pics.length || !draft.name.trim() || !draft.selling.trim()}
                    onClick={() => {
                      setSource(draft)
                      setAssets(pics)
                      setSku(code)
                      setProduct(undefined)
                      resetVersions()
                      go('markets')
                      showManual(!ai)
                    }}
                  >
                    {t('准备当地文案', 'Prepare market copy')}
                    <ArrowRight />
                  </button>
                  <button className="mka mkfull" disabled={busy} onClick={() => go('assets')}>
                    {t('先试用示例商品', 'Try a sample instead')}
                  </button>
                </div>
              </div>
            </>
          )}
          {screen === 'markets' && (
            <>
              <div className="mkflex mkwrap mkspread">
                {heading(
                  t('多市场对照', 'Market versions'),
                  t(
                    '切换市场，对照开场、售价与发布文案。每次进入剪辑都会新建一个独立版本。',
                    'Compare openings, prices and captions. Start a separate project for each cut.',
                  ),
                )}
                {channelPick}
              </div>
              {marketBar}
              <div className="mkcols mkmid">
                <div className="mkbox">
                  <div className="mkline">
                    {currentProject}
                    <button className="mka" onClick={() => start(false)}>
                      <PencilLine />
                      {t('原稿', 'Brief')}
                    </button>
                  </div>
                  <p className="mkquote">
                    {product
                      ? lang === 'zh'
                        ? catalogue[product].facts
                        : campaigns[product].US.features.join(' · ')
                      : source.selling}
                  </p>
                  <div className="mkline">
                    <h2>
                      {m.flag} {m[lang]}　/　{out.name}
                    </h2>
                    <small>{m.language}</small>
                  </div>
                  <p>
                    {t(
                      '选择先看的创意方向，另两版可在剪辑台同步比较。',
                      'Pick an opening. Compare all three in the editor.',
                    )}
                  </p>
                  <div className="mkdirections">
                    {order.map((key, i) => (
                      <button key={key} aria-pressed={dir === key} onClick={() => setAngle(key)}>
                        <span>{'ABC'[i]}</span>
                        <div>
                          <small>
                            {methods[key][methodIndex(lang)]}
                            {key === out.default ? ' · ' + t('渠道建议', 'Suggested') : ''}
                          </small>
                          <b lang={m.locale}>
                            {[working.hook, working.detail, working.situation][i] || '—'}
                          </b>
                        </div>
                        {key === dir ? <Check /> : <ChevronRight />}
                      </button>
                    ))}
                  </div>
                  <label className="mkfield">
                    {t('本站售价（选填）', 'Local price (optional)')} · {m.currency}
                    <input
                      inputMode="decimal"
                      maxLength={12}
                      value={regionPrice}
                      placeholder={t(
                        '留空不显示售价，各市场单独填写',
                        'Blank omits price. No automatic conversion.',
                      )}
                      onChange={(e) => {
                        setPrices({ ...prices, [market]: e.target.value })
                        setError('')
                      }}
                    />
                  </label>
                  <p>
                    {t(
                      '不同站点不自动换汇，未填写的折扣与库存不会补写。',
                      'Prices stay separate. There is no currency conversion or implied offer.',
                    )}
                  </p>
                </div>
                <div className="mkbox">
                  <div className="mkline">
                    <h2>{t('本地化内容', 'Local content')}</h2>
                    <span className="mkbadgeSm">
                      {version?.origin === 'example'
                        ? t('示例文案', 'Sample')
                        : version?.origin === 'model'
                          ? t('AI 草稿 · 请核对', 'AI draft · review')
                          : t('手动编辑', 'Manual')}
                    </span>
                  </div>
                  {ai && (
                    <div className="mkaibox">
                      <p>
                        {t(
                          '调用你配置的模型，只发送原稿文字、市场和渠道。可能产生费用。',
                          'Sends brief text, market and channel to your provider. Fees may apply.',
                        )}
                      </p>
                      <button
                        disabled={busy}
                        className="mkborder"
                        onClick={() => {
                          if (
                            version?.origin !== 'manual' ||
                            confirm(t('替换当地手写文案？', 'Replace manual copy for this market?'))
                          )
                            localize()
                        }}
                      >
                        <Sparkles />
                        {t('AI 本地化', 'Localize')}
                      </button>
                    </div>
                  )}
                  {!ai && !product && (
                    <p className="mkquote">
                      {t(
                        '尚未连接模型。请填写目标语言文案。要自动本地化，可按 README 配置兼容接口。',
                        'No model connected. Enter target-language copy or configure the optional model as described in the README.',
                      )}
                    </p>
                  )}
                  {!manual && full ? (
                    <>
                      <h3 className="mkbigcopy" lang={m.locale}>
                        {lead}
                      </h3>
                      <div className="mksummary">
                        <div>
                          <small>{t('当地商品名', 'Local title')}</small>
                          <b>{working.name}</b>
                        </div>
                        <div>
                          <small>{t('展示重点', 'Selling points')}</small>
                          <b>{working.features.join(' · ')}</b>
                        </div>
                        <div>
                          <small>{t('目标场景', 'Audience or occasion')}</small>
                          <b>{working.audience}</b>
                        </div>
                        <div>
                          <small>{t('渠道文案', 'Channel copy')}</small>
                          <b>{message(working, channel)}</b>
                        </div>
                      </div>
                      <button className="mka" onClick={() => showManual(true)}>
                        <SquarePen />
                        {t('调整此版文案', 'Edit this version')}
                      </button>
                    </>
                  ) : (
                    <>
                      {!product && !full && (
                        <p>
                          {t(
                            '填入当地商品名和三个卖点，再用模板补齐空白。模板不会翻译原稿。',
                            'Add the local name and three facts. Complete the rest with a template. This does not translate your brief.',
                          )}
                        </p>
                      )}
                      <label className="mkfield">
                        {labels[0]}
                        <input
                          maxLength={44}
                          value={working.name}
                          onChange={(e) => assignCopy({ ...working, name: e.target.value })}
                        />
                      </label>
                      {working.features.map((v, i) => (
                        <label key={i} className="mkfield">
                          {t('卖点', 'Feature')} {i + 1}
                          <input
                            maxLength={44}
                            value={v}
                            onChange={(e) => {
                              const features: [string, string, string] = [...working.features]
                              features[i] = e.target.value
                              assignCopy({ ...working, features })
                            }}
                          />
                        </label>
                      ))}
                      {!product && !full && (
                        <button
                          className="mkborder"
                          disabled={
                            !working.name.trim() || !working.features.every((f) => f.trim())
                          }
                          onClick={() => {
                            assignCopy(starter(working, market))
                            showManual(false)
                          }}
                        >
                          <Zap />
                          {t('使用当地模板补齐空白', 'Complete with local template')}
                        </button>
                      )}
                      {inputs.slice(1).map((key, i) => (
                        <label key={key} className="mkfield">
                          {labels[i + 1]}
                          {key === 'caption' ? (
                            <textarea
                              maxLength={150}
                              value={working[key]}
                              onChange={(e) => assignCopy({ ...working, [key]: e.target.value })}
                            />
                          ) : (
                            <input
                              maxLength={44}
                              value={working[key]}
                              onChange={(e) => assignCopy({ ...working, [key]: e.target.value })}
                            />
                          )}
                        </label>
                      ))}
                      <button
                        className="mkborder"
                        disabled={!full}
                        onClick={() => showManual(false)}
                      >
                        <Check />
                        {t('核对文案', 'Review copy')}
                      </button>
                    </>
                  )}
                  <div className="mkspace"></div>
                  <div className="mkline">
                    <small>
                      {out.ratio}　·　{duration(channel)}s　·　
                      {t('含字幕，无配音', 'Text on screen · silent')}
                    </small>
                    <small>{t('3 版分镜', '3 cuts')}</small>
                  </div>
                  <button className="mkcta mkfull" disabled={busy} onClick={launch}>
                    {t('生成分镜，进入剪辑', 'Build cuts and edit')}
                    <ArrowRight />
                  </button>
                </div>
              </div>
            </>
          )}
          {screen === 'deliver' && (
            <>
              {heading(
                t('交付中心', 'Delivery'),
                t(
                  '检查画面、字幕与当地刊登文案，按市场导出文件。不会自动发布到平台。',
                  'Review each cut, then download files for your storefront. Nothing is posted automatically.',
                ),
              )}
              {chosen ? (
                <>
                  <div className="mkline">
                    <div className="mkprojectPick">
                      <Picker
                        label={t('选择版本', 'Select version')}
                        value={chosen.id}
                        onChange={chooseProject}
                        choices={projects.map((p) => ({ id: p.id, label: p.label }))}
                      />
                    </div>
                    <button className="mkborder" onClick={() => onEdit(chosen)}>
                      <PencilLine />
                      {t('继续编辑', 'Edit cut')}
                    </button>
                  </div>
                  <div className="mkcols mkdelivery">
                    <Live project={chosen} key={chosen.id} />
                    <div className="mkbox">
                      <h2>{recordText(chosen)}</h2>
                      <p>
                        {[
                          chosen.distribution?.sku,
                          chosen.distribution?.price,
                          chosen.ratio,
                          total(activeCut(chosen)) + 's',
                          '24 fps',
                        ]
                          .filter(Boolean)
                          .join('　·　')}
                      </p>
                      {!!chosen.distribution && (
                        <>
                          <div className="mkline">
                            <b>{t('刊登文案', 'Channel copy')}</b>
                            <button
                              className="mka"
                              onClick={async () => {
                                try {
                                  await navigator.clipboard.writeText(chosen.distribution!.caption)
                                  notify(t('已复制', 'Copied'))
                                } catch {
                                  setError(
                                    t('请选中文字手动复制', 'Select the text and copy manually'),
                                  )
                                }
                              }}
                            >
                              <Copy />
                              {t('复制', 'Copy')}
                            </button>
                          </div>
                          <p className="mkquote">{chosen.distribution.caption}</p>
                        </>
                      )}
                      <div className="mksummary">
                        {activeCut(chosen).shots.map((shot, i) => (
                          <div key={shot.id}>
                            <small>
                              {i + 1}　/　{shot.seconds}s
                            </small>
                            <b>
                              {shot.title}　{shot.subtitle}
                            </b>
                          </div>
                        ))}
                      </div>
                      <button className="mkcta mkfull" onClick={() => onEdit(chosen, 'export')}>
                        <Download />
                        {t('导出 MP4', 'Export MP4')}
                      </button>
                      <div className="mkdual">
                        {(['srt', 'txt', 'board', 'project'] as const).map((k, i) => (
                          <button
                            key={k}
                            className="mkborder"
                            onClick={() => exportFile(chosen, k)}
                          >
                            <Download />
                            {
                              [
                                t('字幕 .srt', 'Subtitles'),
                                t('文案 .txt', 'Copy sheet'),
                                t('分镜 JSON', 'Storyboard'),
                                t('项目备份', 'Backup'),
                              ][i]
                            }
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </>
              ) : (
                noItems
              )}
            </>
          )}
        </div>
      </div>
      {preview && player && (
        <div
          className="mkmodal"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) setPreview(undefined)
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={t('模板预览', 'Template preview')}
            className="mkdialog"
          >
            <button
              className="mkclose"
              aria-label={t('关闭', 'Close')}
              onClick={() => setPreview(undefined)}
              autoFocus
            >
              <X />
            </button>
            <Live project={player} />
            <div className="mkbox">
              <div className="mkflex">
                {shop(preview.channel)}　{regions[preview.market].flag}
              </div>
              <h2>{catalogue[preview.product][lang]}</h2>
              <p>
                {methods[preview.direction][methodIndex(lang)]} · {regions[preview.market].language}{' '}
                · {duration(preview.channel)}s · {player.ratio}
              </p>
              <div className="mksummary">
                {activeCut(player).shots.map((s, i) => (
                  <div key={s.id}>
                    <small>
                      {i + 1} / {s.seconds}s
                    </small>
                    <b>{s.title}</b>
                  </div>
                ))}
              </div>
              <button className="mkcta mkfull" onClick={() => pickPreset(preview, true)}>
                {t('用示例商品创作', 'Use this sample')}
                <ArrowRight />
              </button>
              <button className="mkborder mkfull" onClick={() => pickPreset(preview, false)}>
                <Repeat2 />
                {t('套用到当前商品', 'Use with current product')}
              </button>
              <small>
                {productName} · {m[lang]}
              </small>
            </div>
          </div>
        </div>
      )}
      <StudioDialog s={studio} />
      {renderProject && (
        <AmazonVideo
          project={renderProject}
          lang={lang}
          accountId={session.user?.id}
          onSaved={(p) => {
            setProjects((old) => [p, ...old.filter((q) => q.id !== p.id)])
            chooseProject(p.id)
          }}
          onEdit={(p) => {
            setRenderProject(undefined)
            onEdit(p)
          }}
          close={() => setRenderProject(undefined)}
        />
      )}
      {busy && (
        <div className="mkbusy" role="status">
          <LoaderCircle />
          {importer.current
            ? t(
                '正在读取亚马逊商品信息和图片…',
                'Importing product details and photos from Amazon…',
              )
            : t('正在处理', 'Processing')}
          {importer.current && (
            <button className="mkborder" onClick={() => importer.current?.abort()}>
              {t('取消', 'Cancel')}
            </button>
          )}
        </div>
      )}
      {(error || notice) && (
        <div className="mktoast" role={error ? 'alert' : 'status'}>
          {error || notice}
          <button
            onClick={() => {
              setError('')
              notify('')
            }}
          >
            <X />
          </button>
        </div>
      )}
    </div>
  )
}
