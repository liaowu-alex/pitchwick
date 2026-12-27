import { videoSpec, type VideoSpec } from './studioModels.ts'
import { campaigns, type ProductKey, type MarketCode } from './campaigns.ts'
import { demoAssets, outlets, regions, type Channel } from './markets.ts'
import type { Asset, Lang } from './types.ts'
import { planCampaign, type parseRequest, type Strategy } from './adPlan.ts'
import type { AmazonSource } from './amazon.ts'

export type Mode = 'auto' | 'ask'
export function entryMode(search: string, fallback: Mode = 'auto'): Mode {
  const mode = new URLSearchParams(search).get('mode')
  return mode === 'cards' ? 'ask' : mode === 'auto' ? 'auto' : fallback
}

export type Tool = 'strategy' | 'storyboard' | 'video'
export type Sheet =
  | Tool
  | 'models'
  | 'skills'
  | 'wallet'
  | 'jobs'
  | 'catalog'
  | 'history'
  | 'product'
  | 'remove'
  | 'receipt'
export type Turn = {
  role: 'user' | 'assistant'
  text: string
  script?: string[]
  tool?: Tool
  at: number
}
export type SessionData = Partial<VideoSpec> & {
  pickedSkill?: boolean
  pickedChannel?: boolean
  pickedMarket?: boolean
  id: string
  updated: number
  mode: Mode
  stage: number
  turns: Turn[]
  name: string
  features: string
  photos: Asset[]
  market: MarketCode
  channel: Channel
  strategy: Strategy
  script: string[]
  instructions: string
  sku: string
  listing?: AmazonSource
  sample?: ProductKey
  previewLang?: Lang
  changed: boolean
  lastRun?: string
  prompt: string
  link: string
}
export type Summary = Pick<SessionData, 'id' | 'updated' | 'mode'> & { title: string }
export type Receipt = {
  id: string
  tool: Tool
  title: string
  status: 'completed' | 'failed'
  cost: number
  at: number
  sessionId: string
  result: string
}
export type AccountData = {
  tools: { key: Tool; cost: number }[]
  balance: number
  ledger: { id: string; delta: number; balance: number; reason: string; at: number }[]
  runs: Receipt[]
}
export type Quote = { quoteId: string; cost: number; balance: number }
export const strategies: Record<Strategy, [string, string]> = {
  pitch: ['直接推介', 'Product pitch'],
  demo: ['使用演示', 'Product demo'],
  ugc: ['达人测评', 'Creator review'],
  problem: ['痛点解决', 'Problem & solution'],
  story: ['故事场景', 'Storytelling'],
  before: ['前后对比', 'Before & after'],
  reaction: ['第一反应', 'First reaction'],
  drama: ['迷你短剧', 'Mini-drama'],
}
export const tools: Record<Tool, [string, string]> = {
  strategy: ['营销策略', 'Sales angle'],
  storyboard: ['分镜文案', 'Storyboard'],
  video: ['视频任务交接', 'Video handoff'],
}
export const labels = (language: Lang) => (words: [string, string]) =>
  words[language === 'zh' ? 0 : 1]
export const lines = (value: string) =>
  value
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean)
export const valid = (d: SessionData) =>
  !!(
    d.name.trim() &&
    lines(d.features).length &&
    lines(d.features).length <= 8 &&
    lines(d.features).every((f) => f.length <= 240)
  )
export const scripted = (d: SessionData) =>
  valid(d) &&
  !d.changed &&
  d.script.length === 4 &&
  d.script.every((s) => s.trim() && s.length <= 180)
// Only the latest saved reply may represent the current cut. Manual edits
// can diverge from it, even when they happen to match an older reply.
export function currentScriptTurn(d: SessionData) {
  if (d.mode !== 'auto' || !scripted(d)) return -1
  for (let i = d.turns.length - 1; i >= 0; i--) {
    const saved = d.turns[i].script
    if (!saved?.length) continue
    return saved.length === d.script.length && saved.every((line, j) => line === d.script[j])
      ? i
      : -1
  }
  return -1
}

export const turn = (role: Turn['role'], text: string, script?: string[], tool?: Tool): Turn => ({
  role,
  text,
  script,
  tool,
  at: Date.now(),
})
export function blank(mode: Mode = 'auto'): SessionData {
  return {
    id: crypto.randomUUID(),
    updated: 0,
    mode,
    stage: 0,
    turns: [],
    name: '',
    features: '',
    market: 'US',
    channel: 'tiktok',
    strategy: 'pitch',
    script: [],
    photos: [],
    instructions: '',
    sku: '',
    prompt: '',
    link: '',
    changed: false,
  }
}
export function summary(d: SessionData): Summary {
  const title = (
    d.name.trim() ||
    d.turns.find((t) => t.role === 'user')?.text ||
    d.prompt ||
    d.link ||
    (d.pickedMarket || d.pickedChannel ? d.market + ' / ' + outlets[d.channel].name : '')
  ).slice(0, 90)
  return { id: d.id, updated: d.updated, mode: d.mode, title }
}
// Use the same destination on the visible sample card and the resulting brief.
export function sampleTarget(market: MarketCode, channel: Channel, preferences?: SessionData) {
  return {
    market: preferences?.pickedMarket ? preferences.market : market,
    channel: preferences?.pickedChannel ? preferences.channel : channel,
  }
}

// A sample product may belong to a real draft. Only the built-in conversations
// are previews, and only until the user changes them.
export function isSamplePreview(d: SessionData) {
  return d.previewLang !== undefined
}

export function previewChat(
  current: SessionData,
  key: ProductKey,
  market: MarketCode,
  channel: Channel,
  lang: Lang,
) {
  if (
    current.previewLang === lang &&
    current.sample === key &&
    current.market === market &&
    current.channel === channel
  )
    return current
  return example(key, market, channel, current.mode, lang, true)
}

export function editedSession(data: SessionData): SessionData {
  const { previewLang, ...draft } = data
  return { ...draft, updated: Date.now() }
}

export function example(
  key: ProductKey,
  market: MarketCode,
  channel: Channel,
  mode: Mode,
  language: Lang,
  history = false,
  preferences?: SessionData,
) {
  const target = sampleTarget(market, channel, preferences)
  market = target.market
  channel = target.channel
  const data = blank(mode)
  const c = campaigns[key][market]
  const strategy: Strategy = preferences?.pickedSkill
    ? preferences.strategy
    : ({ audio: 'ugc', lamp: 'demo', jacket: 'story', fizz: 'reaction', serum: 'pitch' } as const)[
        key
      ]
  const message =
    language === 'zh'
      ? '帮我为 ' + c.name + ' 做一版 ' + outlets[channel].name + ' 商品推广方案。'
      : 'Plan a ' + outlets[channel].name + ' campaign for ' + c.name + '.'
  const d: SessionData = {
    ...data,
    ...videoSpec(preferences ?? {}),
    pickedSkill: preferences?.pickedSkill,
    pickedChannel: preferences?.pickedChannel,
    pickedMarket: preferences?.pickedMarket,
    name: c.name,
    market,
    channel,
    sample: key,
    strategy,
    sku: key,
    features: c.features.join('\n'),
    photos: demoAssets(key),
    turns: [turn('user', message)],
  }
  if (mode === 'auto' || history) {
    const p = plan(d, language)
    d.turns.push(turn('assistant', p.reason, p.script))
    d.script = p.script
    d.stage = 2
    if (history) {
      d.previewLang = language
      d.turns.push(
        turn(
          'user',
          language === 'zh'
            ? '开头换成「' + c.hook + '」'
            : 'Change the opening to “' + c.hook + '”',
        ),
      )
      d.script = [c.hook, ...p.script.slice(1)]
      d.turns.push(
        turn(
          'assistant',
          language === 'zh'
            ? '已更换开头，其余三个镜头保持不变。'
            : 'Updated the opening and kept the other three shots.',
          d.script,
        ),
      )
    }
  } else d.turns.push(productSummary(d, language))
  return d
}

const focusFeature =
  /(?:lead with|focus on|emphasi[sz]e|突出|主打|强调)\s*(?:feature|selling point|卖点)?\s*(?:第|#)?\s*([1-8一二三四五六七八])(?!\d)(?:\s*(?:条|个)?卖点)?/i
function requestsDraft(text: string) {
  if (/\b(?:do not|don['’]t|never|without)\b|不要|别|无需|不用/i.test(text)) return false
  return (
    /(?:生成|重写|重做|起草|写|制作|出)(?:一[版份个])?(?:分镜|脚本)|^(?:重写|重做|再来一版)$/.test(
      text,
    ) ||
    /\b(?:generate|build|draft|make|write|create|prepare|redraft|regenerate|rebuild|rewrite)\b.*\b(?:storyboard|script|four shots|4 shots)\b/i.test(
      text,
    ) ||
    /^(?:draft|storyboard|script|redraft|regenerate|rebuild)[!.]?$/i.test(text)
  )
}
function focusIndex(text: string) {
  const digit = focusFeature.exec(text)?.[1]
  if (!digit) return -1
  return /[1-8]/.test(digit) ? Number(digit) - 1 : '一二三四五六七八'.indexOf(digit)
}
export function leadFeatureIndex(d: SessionData) {
  const index = focusIndex(d.instructions)
  return index >= 0 && index < lines(d.features).length ? index : 0
}
export function plan(d: SessionData, language: Lang) {
  // Keep the facts in their original order in the product card and handoff.
  // Apply the chosen lead once, including facts 4–8 outside the default three.
  const features = lines(d.features)
  const lead = leadFeatureIndex(d)
  if (lead) features.unshift(...features.splice(lead, 1))
  const instructions = d.instructions.replace(focusFeature, '')
  const p = planCampaign({ ...d, features, instructions, language })
  return { ...p, script: p.script.map((x) => x.slice(0, 180)) }
}
export function toolInput(d: SessionData, language: Lang) {
  return {
    name: d.name.trim(),
    features: lines(d.features),
    market: d.market,
    channel: d.channel,
    strategy: d.strategy,
    script: scripted(d) ? d.script.map((s) => s.trim()) : [],
    instructions: d.instructions,
    sku: d.sku,
    language,
    images: d.photos.length,
    assetIds: d.photos.map((a) => a.id),
    ...videoSpec(d),
  }
}
// Collect an incomplete brief over multiple chat turns without treating ordinary
// follow-up commands as replacement facts.
export function followUp(d: SessionData, raw: string): Partial<SessionData> | undefined {
  const text = raw.trim()
  if (!text || /https?:\/\/|[?？]/i.test(text)) return
  const tagged = /^(?:features?|selling points?|highlights?|卖点|特点|产品卖点)\s*[:：]\s*/i
  const name = /^(?:product(?: name)?|name|商品名?|产品名?)\s*[:：]\s*/i
  if (!name.test(text) && !tagged.test(text) && (requestsDraft(text) || focusFeature.test(text)))
    return
  if (!d.name) {
    const value = text.replace(name, '').trim()
    if (!value || tagged.test(text) || value.length > 100 || /[\r\n]/.test(value)) return
    if (
      !name.test(text) &&
      /^(?:(?:hi|hello|hey|thanks|can|please|make|create|write|switch|help|i want)\b|你好|谢谢|帮我|请|我想|我要|介绍|做个)/i.test(
        text,
      )
    )
      return
    return { name: value }
  }
  if ((!d.features.trim() || tagged.test(text)) && !name.test(text)) {
    if (/^(?:(?:hi|hello|hey|thanks|please|switch|help)\b|你好|谢谢|帮我|请|我想)/i.test(text))
      return
    const features = text
      .replace(tagged, '')
      .split(/[,，](?!\d)|[;；、\n]/u)
      .map((x) => x.trim())
      .filter(Boolean)
      .join('\n')
    if (features) return { features }
  }
}
export function applySettings(d: SessionData, next: Partial<SessionData>): SessionData {
  const change = { ...d, ...next }
  if (next.strategy) change.pickedSkill = true
  if (next.channel) change.pickedChannel = true
  if (next.market) change.pickedMarket = true
  const changesVideo =
    next.videoModel !== undefined || next.resolution !== undefined || next.seconds !== undefined
  if (changesVideo) Object.assign(change, videoSpec(change))
  if (d.sample && next.market && next.market !== d.market) {
    const sample = campaigns[d.sample][next.market]
    change.name = sample.name
    change.features = sample.features.join('\n')
  }
  if (next.name !== undefined || next.features !== undefined) change.sample = undefined
  const affectsPlan = ['name', 'features', 'market', 'strategy', 'channel', 'instructions'].some(
    (k) => d[k as keyof SessionData] !== change[k as keyof SessionData],
  )
  if (affectsPlan && d.script.length) {
    change.changed = true
    if (d.stage >= 2) {
      const editedProduct = next.name !== undefined || next.features !== undefined
      change.stage = d.mode === 'ask' && !editedProduct ? 1 : 0
    }
  }
  if (affectsPlan || next.script || next.photos || changesVideo) change.lastRun = undefined
  return change
}

function productSummary(d: SessionData, lang: Lang) {
  const facts = lines(d.features).length
  const images = d.photos.length
  return turn(
    'assistant',
    lang === 'zh'
      ? `已整理「${d.name}」的 ${facts} 条卖点和 ${images} 张图片。请先核对商品卡片，再选择创意方向。`
      : `${d.name} · ${facts} selling point${facts === 1 ? '' : 's'} · ${images} photo${images === 1 ? '' : 's'}. Check the product card before choosing a creative direction.`,
  )
}

// Direct edits stay in d.script while typing. Save one snapshot in the existing
// conversation before replacing them, without duplicating generated drafts.
export function keepEdits(d: SessionData, lang: Lang): SessionData {
  if (!d.script.length) return d
  const last = [...d.turns].reverse().find((msg) => msg.script?.length)?.script
  if (last?.length === d.script.length && last.every((line, i) => line === d.script[i])) return d
  const snapshot = turn(
    'assistant',
    lang === 'zh' ? '上次编辑的分镜' : 'Previous card edits',
    d.script,
  )
  return { ...d, turns: [...d.turns, snapshot] }
}

export function prepared(d: SessionData, lang: Lang): SessionData {
  const { script, reason } = plan(d, lang)
  return {
    ...d,
    script,
    stage: 2,
    changed: false,
    lastRun: undefined,
    turns: [...keepEdits(d, lang).turns, turn('assistant', reason, script)],
  }
}

// Only an explicit change to Auto can draft a complete brief. A refresh or an
// unfinished edit must never replace a user's script or advance the Cards view.
export function studioMode(d: SessionData, mode: Mode, lang: Lang): SessionData {
  if (mode === d.mode) return d
  const next = { ...d, mode }
  if (mode === 'auto' && valid(d) && !d.script.length && !d.link.trim() && !d.prompt.trim()) {
    return { ...prepared(next, lang), stage: d.stage }
  }
  return next
}

export function advanceCard(d: SessionData, stage: number, lang: Lang): SessionData | string {
  const zh = lang === 'zh'
  if (stage > 0 && !valid(d))
    return zh
      ? '填写商品名和 1 至 8 行卖点，每行最多 240 字。'
      : 'Enter a name and 1–8 features, up to 240 characters per line.'
  // An existing storyboard with one cleared shot is still an editable draft.
  // Navigation must never turn an unfinished edit into a fresh generation.
  if (stage === 2 && (d.changed || !d.script.length)) return prepared(d, lang)
  if (stage === 3) {
    if (d.changed)
      return zh
        ? '设置已更改，请重新生成分镜。'
        : 'Rebuild the storyboard with the updated settings.'
    if (!scripted(d)) return zh ? '请先完整填写四个镜头。' : 'Complete all four shots first.'
    // Visiting Review is navigation only. Keep current edits on the board and
    // avoid duplicating all four shots in the conversation on every visit.
  }
  return { ...d, stage }
}

// Handle the structured part of the side chat before any optional provider call.
// An undefined result lets the normal chat pipeline handle the message.
export function cardReply(
  d: SessionData,
  lang: Lang,
  text: string,
  intent: ReturnType<typeof parseRequest>,
  productUpdated: boolean,
  useModel: boolean,
): SessionData | undefined {
  if (d.mode !== 'ask' || !valid(d)) return
  const zh = lang === 'zh'
  const reply = (state: SessionData, message: string, script?: string[]) => ({
    ...state,
    turns: [...state.turns, turn('assistant', message, script)],
  })
  if (productUpdated) return { ...d, stage: 0, turns: [...d.turns, productSummary(d, lang)] }
  if (intent.edit) {
    if (d.changed)
      return reply(
        d,
        zh
          ? '请先按新设置重新生成分镜，再修改单个镜头。'
          : 'Rebuild the storyboard with the new settings before editing a shot.',
      )
    const { index, text: copy } = intent.edit
    const script = d.script.length ? [...d.script] : plan(d, lang).script
    script[index] = copy.slice(0, 180)
    return reply(
      { ...keepEdits(d, lang), script, lastRun: undefined, stage: 2 },
      zh ? `已更新镜头 ${index + 1}。` : `Updated shot ${index + 1}.`,
      script,
    )
  }
  const lead = focusIndex(text)
  const facts = lines(d.features)
  if (lead >= facts.length)
    return reply(
      d,
      zh
        ? `请在 1 至 ${facts.length} 中选择卖点。`
        : `Choose a selling point from 1 to ${facts.length}.`,
    )
  if (lead >= 0) {
    const notes = d.instructions.replace(focusFeature, '').trim()
    const focus = zh ? `突出第${lead + 1}个卖点` : `Focus on feature ${lead + 1}`
    d = applySettings(d, { instructions: [focus, notes].filter(Boolean).join('\n').slice(0, 1200) })
  }
  if (requestsDraft(text)) return useModel ? undefined : prepared(d, lang)
  if (lead >= 0 || intent.market || intent.strategy || intent.channel) {
    const target = [
      regions[d.market][lang],
      outlets[d.channel].name,
      labels(lang)(strategies[d.strategy]),
    ].join(' · ')
    const point =
      lead >= 0 ? (zh ? `主卖点为「${facts[lead]}」。` : `Leading with “${facts[lead]}”. `) : ''
    const notice = d.changed
      ? zh
        ? '原分镜已保留，重新生成后生效。'
        : ' Your previous shots are saved. Rebuild to apply these changes.'
      : ''
    return reply(d, point + target + notice)
  }
  if (d.changed)
    return reply(
      d,
      zh
        ? '原分镜已保留。发送「重新生成分镜」应用变更。'
        : 'Your previous shots are saved. Say “Rebuild storyboard” to apply your changes.',
    )
  if (d.script.length && !scripted(d))
    return reply(
      { ...d, stage: 2 },
      zh
        ? '请补全分镜，或指定要改的镜头。'
        : 'Complete the missing shots or tell me which shot to edit.',
    )
  if (!d.script.length && !useModel)
    return reply(
      d,
      zh
        ? '可以先选创意方向，或直接说「生成分镜」。'
        : 'Choose a creative direction or say “Build storyboard” when you’re ready.',
    )
}

export async function toolCall<T>(owner: string, operation = '', body?: object): Promise<T> {
  if (location.protocol === 'file:') throw Error('offline')
  const r = await fetch('/api/tools' + operation, {
    method: body ? 'POST' : 'GET',
    headers: { 'Content-Type': 'application/json', 'X-Pitchwick-Account': owner },
    cache: 'no-store',
    redirect: 'error',
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(15000),
  })
  if (!r.ok) throw Error(String(r.status))
  return r.json()
}

// Store image-heavy sessions separately from the small sidebar index.
// A single transaction commits both, including the selection on reload.
export function openShelf(owner: string) {
  const key = 'pitchwick-conversations-' + owner
  const db = new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(key, 1)
    request.onupgradeneeded = () => {
      for (const name of ['threads', 'index', 'ui']) request.result.createObjectStore(name)
    }
    request.onerror = () => reject(request.error)
    request.onsuccess = () => resolve(request.result)
  })
  async function read<T>(store: string, id?: string): Promise<T> {
    const conn = await db
    return new Promise((resolve, reject) => {
      const table = conn.transaction(store).objectStore(store)
      const request = id === undefined ? table.getAll() : table.get(id)
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
  }
  async function mutate(change: (tx: IDBTransaction) => void) {
    const conn = await db
    return new Promise<void>((resolve, reject) => {
      const tx = conn.transaction(['index', 'threads', 'ui'], 'readwrite')
      tx.oncomplete = () => resolve()
      tx.onabort = () => reject(tx.error)
      change(tx)
    })
  }
  function write(active: string, entry?: SessionData) {
    return mutate((tx) => {
      tx.objectStore('ui').put(active, 'current')
      if (entry) {
        tx.objectStore('threads').put(entry, entry.id)
        tx.objectStore('index').put(summary(entry), entry.id)
      }
    })
  }
  function remove(id: string) {
    return mutate((tx) => {
      // The visible sample may differ from the last real draft on disk.
      const ui = tx.objectStore('ui')
      const selected = ui.get('current')
      selected.onsuccess = () => {
        if (selected.result === id) ui.delete('current')
      }
      for (const name of ['threads', 'index']) tx.objectStore(name).delete(id)
    })
  }
  return {
    write,
    remove,
    list: () => read<Summary[]>('index'),
    selected: () => read<string | undefined>('ui', 'current'),
    load: (id: string) => read<SessionData | undefined>('threads', id),
    close: () => db.then((c) => c.close()).catch(() => {}),
  }
}
