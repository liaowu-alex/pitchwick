import type { MarketCode } from './campaigns.ts'
import type { Channel } from './markets.ts'
import type { Lang } from './types.ts'
import { inspectListing } from './listing.ts'

export type Strategy =
  'pitch' | 'demo' | 'problem' | 'story' | 'ugc' | 'before' | 'reaction' | 'drama'

type Request = {
  market?: MarketCode
  channel?: Channel
  strategy?: Strategy
  edit?: { index: number; text: string }
  url?: string
  product?: { name: string; features: string[] }
  shorter?: boolean
}

const markets: [MarketCode, RegExp][] = [
  ['JP', /日本|日区|日站|日语|\b(?:jp|japan|japanese)\b/i],
  ['MX', /墨西哥|墨站|西班牙语|\b(?:mx|m[eé]xico|mexican|spanish)\b/i],
  ['GB', /英国|英区|英站|\b(?:gb|uk|u\.k|britain|british|united kingdom)\b/i],
  ['US', /美国|美区|美站|\b(?:usa|u\.s|america[n]?|united states|us market)\b|^us$/i],
  ['US', /\bUS\b/],
]
const channels: [Channel, RegExp][] = [
  ['tiktok', /tik[\s-]?tok|抖音/i],
  ['reels', /\b(?:reels?|instagram|ig)\b/i],
  ['shopify', /shopify|独立站/i],
  ['amazon', /amazon|亚马逊/i],
]
const strategies: [Strategy, RegExp][] = [
  ['before', /前后对比|使用前后|before\s*(?:\/|&|and|vs\.?|[-–—](?:and-)?)\s*after/i],
  ['ugc', /素人|口碑|达人测评|用户测评|开箱|\b(?:ugc|unboxing|review)\b/i],
  ['problem', /痛点|解决问题|问题解决|\b(?:problem|pain point|solution)\b/i],
  ['drama', /短剧|小剧场|情景剧|剧情|\b(?:drama|skit)\b/i],
  ['reaction', /反应|第一印象|\b(?:reaction|first impression)\b/i],
  ['story', /故事|叙事|\bstory(?:telling)?\b/i],
  ['demo', /演示|展示|示范|\b(?:demo|demonstration|walkthrough)\b/i],
  ['pitch', /直推|卖点直述|推销|推介|直卖|\bpitch\b/i],
]

// In "switch from TikTok to Amazon", the named destination comes last.
function destination<T>(text: string, rules: [T, RegExp][]) {
  let selected: T | undefined
  let position = -1
  for (const [value, pattern] of rules) {
    const match = pattern.exec(text)
    if (match && match.index > position) {
      selected = value
      position = match.index
    }
  }
  return selected
}

const positions = [
  /^(?:1|一|first|hook|opening|开头|开场|首句)$/,
  /^(?:2|二|second)$/,
  /^(?:3|三|third)$/,
  /^(?:4|四|fourth|last|closing|cta|结尾|收尾|最后)$/,
]

// Treat replacement copy as data. A new line mentioning a market or brand
// should never implicitly retarget the rest of a campaign.
function readEdit(text: string): Request['edit'] {
  const en =
    /\b(?:(?:shot|line|scene)\s*#?([1-4])|(first|second|third|fourth|last)\s+(?:shot|line|scene)|(hook|opening|closing|cta)(?: line)?)\s*(?:to\b|with\b|as\b|[:：=])\s*(.+)$/i.exec(
      text,
    )
  const zh =
    /(?:第\s*([1-4一二三四])\s*个?(?:镜头|分镜|句|幕|段|行)|(?:镜头|分镜)\s*([1-4一二三四])|(开头|开场|首句|结尾|收尾|最后)(?:一句|一个镜头)?)\s*(?:的?(?:台词|字幕|文案))?\s*(?:改成|改为|换成|换为|替换为|写成|用|为|[:：=])\s*(.+)$/.exec(
      text,
    )
  const hook = /(?:换个|换一个)(开头|开场|结尾|收尾)[，,：:\s]+(.+)$/.exec(text)
  const match = en ?? zh ?? hook
  if (!match) return
  const key = match.slice(1, -1).find(Boolean)?.toLowerCase()
  const index = positions.findIndex((pattern) => key && pattern.test(key))
  const copy = match
    .at(-1)!
    .trim()
    .replace(/^[:：]\s*/u, '')
    .replace(/^["“‘'「](.+)["”’'」][。.]?$/u, '$1')
    .trim()
  if (index >= 0 && copy && !/[<>]|\w+:\/\//.test(copy)) return { index, text: copy }
}

function readProduct(text: string): Request['product'] {
  const tagged =
    /^(?:product(?: name| title)?|name|title|商品(?:名(?:称)?)?|产品(?:名(?:称)?)?|标题)\s*[:：]\s*/i
  const normalized = text
    .replace(tagged, '')
    .replace(/[,，;；\s]+(?:features?|selling points?|highlights?|卖点|特点)\s*[:：]\s*/gi, '\n')
    .replace(/[|｜]/g, '\n')
  const lines = normalized
    .split(/[\r\n]+/)
    .map((line) => line.trim())
    .filter(Boolean)
  if (!lines.length) return
  if (!tagged.test(text)) {
    const command =
      /^(?:please|make|change|write|create|switch|show|use|can you|i want|shorten)\b|^(?:请|帮我|我想|改成|我要|换成|精简)/i
    if (lines.length < 2 || lines.some((line) => command.test(line))) return
    if (
      lines.every((line) =>
        [...channels, ...markets, ...strategies].some(([, pattern]) => pattern.test(line)),
      )
    )
      return
  }
  try {
    const { name, selling } = inspectListing(normalized)
    if (!name) return
    const features = selling
      .split(/,(?!\d)|[，、;；]/u)
      .map((value) => value.trim())
      .filter(Boolean)
    return { name, features }
  } catch {
    return
  }
}

/** Extract only fields explicitly requested in a turn, leaving all others unchanged. */
export function parseRequest(raw: string): Request {
  const text = raw.trim()
  if (!text || text.length > 8192) return {}
  const edit = readEdit(text)
  if (edit) return { edit }
  const result: Request = {}
  let directions = text
    .replace(/https?:\/\/[^\s<>"“”‘’，。；！？、）】]+/gi, (link) => {
      try {
        const item = inspectListing(link.replace(/[.,;!?')\]}]+$/u, ''))
        if (item.platform === 'Amazon' && item.sku) result.url ??= item.url
      } catch {
        /* Invalid URLs are never forwarded. */
      }
      return ' '
    })
    .trim()
  if (text === directions) {
    const metadata =
      /^(?:target market|market|platform|channel|strategy|skill|技能|市场|目标市场|渠道|平台|策略)\s*[:：]/i
    const lines = text.split(/\r?\n/).map((line) => line.trim())
    const product = readProduct(
      lines
        .filter((line) => !metadata.test(line))
        .join('\n')
        .trim(),
    )
    if (product) {
      result.product = product
      directions = lines.filter((line) => metadata.test(line)).join(' ')
    }
  }
  const market = destination(directions, markets)
  const channel = destination(directions, channels)
  const strategy = strategies.find(([, re]) => re.test(directions))?.[0]
  if (market) result.market = market
  if (channel) result.channel = channel
  if (strategy) result.strategy = strategy
  if (
    /\b(?:shorter|shorten|concise|trim|cut it down)\b|缩短|精简|简短|短一点|短些|再短|简洁/i.test(
      directions,
    )
  )
    result.shorter = true
  return result
}

type PlanInput = {
  name: string
  features: string[]
  market: MarketCode
  channel: Channel
  strategy: Strategy
  language: Lang
  instructions: string
}

// Keep the product title and verified claims as supplied, even if they still
// need translation. Never fabricate a testimonial, result or comparison.
const approaches: Record<Strategy, [string, string, string, string, string]> = {
  pitch: [
    'Meet',
    'Conoce',
    '注目の商品',
    'Lead with the product and give each feature its own moment.',
    '先亮出商品，每个镜头讲清一个卖点。',
  ],
  demo: [
    'A closer look at',
    'Mira de cerca',
    '細部に注目',
    'Move from the full product to the details a shopper can inspect.',
    '从商品全貌切入，逐一展示买家可以核对的细节。',
  ],
  problem: [
    'What’s on your wish list?',
    '¿Qué buscas al elegir?',
    '選ぶとき、何を重視する？',
    'Ask what matters to the shopper, then answer with the listed features.',
    '先问买家在意什么，再用已有的商品信息回答。',
  ],
  story: [
    'Where would this fit in your day?',
    '¿En qué momento de tu día lo usarías?',
    '一日のどこで使いたい？',
    'Invite the shopper to imagine an everyday occasion before the reveal.',
    '先让买家想象日常使用场景，再引出商品。',
  ],
  ugc: [
    'Let’s check out',
    'Vamos a conocer',
    '一緒にチェック',
    'Use a conversational walkthrough without claiming personal experience.',
    '用聊天的语气介绍细节，避免编造试用经历。',
  ],
  before: [
    'Before you decide, take a look.',
    'Antes de elegir, mira esto.',
    '選ぶ前に、ここをチェック。',
    'Compare the first impression with a close-up of the actual details.',
    '对比第一印象和细节特写，避免虚构使用效果。',
  ],
  reaction: [
    'What caught your eye first?',
    '¿Qué te llamó la atención primero?',
    '最初に目に入ったのは？',
    'Let the viewer react first, then reveal the product details.',
    '先引导观众说出第一印象，再展开商品细节。',
  ],
  drama: [
    '“Wait, what’s that?”',
    '«Espera, ¿qué es eso?»',
    '「ねえ、それ何？」',
    'Open with a line of dialogue and reveal the product in reply.',
    '用一句对白开场，让商品出现在回答中。',
  ],
}

export function skillDescription(key: Strategy, language: Lang) {
  return approaches[key][language === 'zh' ? 4 : 3]
}

const endings: Record<Channel, [string, string, string]> = {
  amazon: ['Check the listing.', 'Consulta la ficha.', '商品ページへ。'],
  shopify: ['Explore the collection.', 'Explora la colección.', 'ラインナップを見る。'],
  tiktok: ['Tap the shopping bag.', 'Toca la bolsa de compras.', 'バッグをタップ。'],
  reels: ['Save this for later.', 'Guárdalo para después.', '保存して後でチェック。'],
}

export function planCampaign(input: PlanInput): { script: string[]; reason: string } {
  const { market, channel, strategy, language, instructions } = input
  const locale = market === 'JP' ? 2 : market === 'MX' ? 1 : 0
  const name = input.name.trim() || ['This product', 'Este producto', 'この商品'][locale]
  const features = [...new Set(input.features.map((x) => x.trim()).filter(Boolean))]
  const focus =
    /(?:lead with|focus on|emphasi[sz]e|突出|主打|强调)\s*(?:feature|第)?\s*([123一二三])/i.exec(
      instructions,
    )
  if (focus) {
    const i = positions.findIndex((re) => re.test(focus[1]))
    if (features[i]) features.unshift(...features.splice(i, 1))
  }
  const request = parseRequest(instructions)
  const [a, b, c] = features
  const approach = approaches[strategy]
  const hook = approach[locale]
  const close = endings[channel][locale]
  const reveal = strategy === 'demo' || strategy === 'pitch' || strategy === 'ugc'
  const script = [
    reveal ? hook + (locale === 2 ? '　' : ' ') + name : hook,
    reveal ? a : [name, a].filter(Boolean).join(' · '),
    b,
    c ? c + (locale === 2 ? '　' : ' · ') + close : close,
  ]
  if (!script[1])
    script[1] = ['Look at the details.', 'Fíjate en los detalles.', '細部を見てみよう。'][locale]
  if (!script[2])
    script[2] = ['What stands out to you?', '¿Qué te llama la atención?', '気になるところは？'][
      locale
    ]
  if (request.shorter) {
    script[0] = name
    if (a) script[1] = a
    if (c) script[3] = c
  }
  if (request.edit) script[request.edit.index] = request.edit.text
  return { script, reason: skillDescription(strategy, language) }
}
