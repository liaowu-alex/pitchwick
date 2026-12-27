import { campaigns, type Campaign, type ProductKey, type MarketCode } from './campaigns.ts'
import { makeProject, presetAssets, total } from './story.ts'
import type { Project, Asset, Brief, Direction, Ratio, Lang } from './types.ts'

export const regions = {
  US: {
    flag: '🇺🇸',
    zh: '美国',
    en: 'United States',
    language: 'English (US)',
    currency: 'USD',
    locale: 'en-US',
  },
  JP: { flag: '🇯🇵', zh: '日本', en: 'Japan', language: '日本語', currency: 'JPY', locale: 'ja-JP' },
  GB: {
    flag: '🇬🇧',
    zh: '英国',
    en: 'United Kingdom',
    language: 'English (UK)',
    currency: 'GBP',
    locale: 'en-GB',
  },
  MX: {
    flag: '🇲🇽',
    zh: '墨西哥',
    en: 'Mexico',
    language: 'Español (MX)',
    currency: 'MXN',
    locale: 'es-MX',
  },
}
export const outlets = {
  tiktok: {
    name: 'TikTok Shop',
    zh: '短视频带货',
    en: 'Shoppable video',
    ratio: '9:16',
    times: [2.5, 4, 4.5, 4],
    default: 'hook',
  },
  amazon: {
    name: 'Amazon',
    zh: '商品详情页',
    en: 'Listing video',
    ratio: '16:9',
    times: [4, 5, 6, 5],
    default: 'detail',
  },
  reels: {
    name: 'Instagram Reels',
    zh: '生活方式短片',
    en: 'Lifestyle reel',
    ratio: '9:16',
    times: [3, 3, 3, 3],
    default: 'ritual',
  },
  shopify: {
    name: 'Shopify',
    zh: '独立站展示',
    en: 'Store showcase',
    ratio: '1:1',
    times: [3, 4, 5, 4],
    default: 'detail',
  },
} as const
export type Channel = keyof typeof outlets
export const channels = Object.keys(outlets) as Channel[]
export const markets = Object.keys(regions) as MarketCode[]
export const catalogue: Record<
  ProductKey,
  { zh: string; en: string; facts: string; brand: string; cat: [string, string]; panel: number }
> = {
  audio: {
    zh: 'Riff 红色无线耳机',
    en: 'Riff Wireless Headphones',
    facts: '鲜红色头戴式无线耳机、柔软耳垫、可调节头梁',
    cat: ['数码', 'Tech'],
    brand: 'Riff',
    panel: 0,
  },
  serum: {
    zh: 'Dew 滴管精华',
    en: 'Dew Facial Serum',
    facts: '30 mL 面部精华、透明玻璃瓶、金色滴管',
    cat: ['美妆', 'Beauty'],
    brand: 'Dew',
    panel: 1,
  },
  jacket: {
    zh: 'Rove 运动夹克',
    en: 'Rove Zip-Up Jacket',
    facts: '鼠尾草绿、轻量拉链运动夹克、立领',
    cat: ['服饰', 'Apparel'],
    brand: 'Rove',
    panel: 2,
  },
  fizz: {
    zh: 'FIZZ 血橙气泡水',
    en: 'FIZZ Blood Orange',
    facts: '血橙风味、细密气泡、330 mL、建议冰镇饮用',
    cat: ['食品饮料', 'Drinks'],
    brand: 'FIZZ',
    panel: -1,
  },
  lamp: {
    zh: 'Halo 蘑菇台灯',
    en: 'Halo Table Lamp',
    facts: '橙色蘑菇台灯、圆顶灯罩、暖光',
    cat: ['家居', 'Home'],
    brand: 'Halo',
    panel: 3,
  },
}
export const products = Object.keys(catalogue) as ProductKey[]
export const methods: Record<Direction, [string, string]> = {
  hook: ['开场提问', 'Hook first'],
  detail: ['细节展示', 'Show details'],
  ritual: ['场景种草', 'Lifestyle'],
}
export const duration = (channel: Channel) =>
  outlets[channel].times.reduce((a: number, b) => a + b, 0)
export function demoAssets(key: ProductKey): Asset[] {
  if (key === 'fizz') return presetAssets()
  return [0, 4].map((row) => ({
    id: key + row,
    name: catalogue[key].brand + (row ? ' · Product' : ' · Lifestyle'),
    src: '/demo/collection.png',
    panel: catalogue[key].panel + row,
  }))
}
export function demoBrief(key: ProductKey, lang: Lang): Brief {
  const c = campaigns[key].US
  return {
    name: catalogue[key][lang],
    selling: lang === 'zh' ? catalogue[key].facts : c.features.join(', '),
    audience: '',
    cta: '',
    locale: lang,
  }
}
export function amount(m: MarketCode, raw: string) {
  const val = raw.trim()
  if (!val) return ''
  if (!(m === 'JP' ? /^\d{1,8}$/ : /^\d{1,8}(\.\d{1,2})?$/).test(val) || Number(val) <= 0)
    throw Error('price')
  const { currency, locale } = regions[m]
  return new Intl.NumberFormat(locale, { style: 'currency', currency, currencyDisplay: 'code' })
    .format(+val)
    .replace(/\s+/g, ' ')
}
export type RecordInfo = {
  market: MarketCode
  channel: Channel
  caption: string
  price: string
  sku: string
  source: string
  product?: ProductKey
  original?: Brief
  local?: Campaign
}
export function readRecord(x: unknown): RecordInfo {
  if (!x || typeof x !== 'object') throw Error('Invalid market')
  const info = x as RecordInfo
  if (
    !markets.includes(info.market) ||
    !channels.includes(info.channel) ||
    (info.product !== undefined && !products.includes(info.product))
  )
    throw Error('Unknown market or channel')
  for (const [k, v] of [
    [info.caption, 400],
    [info.sku, 96],
    [info.price, 32],
    [info.source, 44],
  ] as const)
    if (typeof k !== 'string' || k.length > v || k.includes('\0')) throw Error('Invalid campaign')
  if (info.price && amount(info.market, info.price.slice(4).replaceAll(',', '')) !== info.price)
    throw Error('Invalid market price')
  const extras: Pick<RecordInfo, 'original' | 'local'> = {}
  if (info.original !== undefined) {
    const b = info.original
    if (!b || !['zh', 'en', 'es', 'ja'].includes(b.locale)) throw Error('Invalid source')
    for (const [k, max] of [
      [b.name, 44],
      [b.selling, 240],
      [b.audience, 80],
      [b.cta, 44],
    ] as const)
      if (typeof k !== 'string' || k.length > max || k.includes('\0'))
        throw Error('Invalid original facts')
    extras.original = {
      name: b.name,
      selling: b.selling,
      audience: b.audience,
      cta: b.cta,
      locale: b.locale,
    }
  }
  if (info.local !== undefined) {
    if (!validCopy(info.local)) throw Error('Invalid local version')
    const { name, features, audience, hook, detail, situation, closer, caption } = info.local
    extras.local = {
      name,
      features: [...features],
      audience,
      hook,
      detail,
      situation,
      closer,
      caption,
    }
  }
  return {
    ...extras,
    market: info.market,
    channel: info.channel,
    caption: info.caption,
    price: info.price,
    sku: info.sku,
    source: info.source,
    ...(info.product ? { product: info.product } : {}),
  }
}
export function message(c: Campaign, channel: Channel) {
  if (channel === 'tiktok') return c.caption
  if (channel === 'amazon') return [c.name, ...c.features].join(' · ')
  if (channel === 'shopify') return [c.name, c.features.join(' · '), c.closer].join('\n')
  return [c.situation, c.name, c.closer].join('  ')
}
export function validCopy(c: Campaign): boolean {
  return (
    c &&
    Array.isArray(c.features) &&
    c.features.length === 3 &&
    [c.name, ...c.features, c.audience, c.hook, c.detail, c.situation, c.closer].every(
      (x) => typeof x === 'string' && x.trim().length > 0 && x.length <= 44 && !x.includes('\0'),
    ) &&
    typeof c.caption === 'string' &&
    c.caption.trim().length > 0 &&
    c.caption.length <= 150 &&
    !c.caption.includes('\0')
  )
}
export function fromSource(b: Brief, lines = b.selling.split(/[,，;；\n、]+/)): Campaign {
  const a = lines.map((x) => x.trim().slice(0, 44)).filter(Boolean)
  const features: [string, string, string] = [a[0] || '', a[1] || '', a[2] || '']
  return {
    name: b.name,
    features,
    hook: a[0] || '',
    detail: a[1] || '',
    situation: b.audience.slice(0, 44),
    audience: b.audience.slice(0, 44),
    closer: b.cta,
    caption: [b.name, b.selling, b.cta].filter(Boolean).join(' ').slice(0, 150),
  }
}
// No automatic translation here. Reuse only facts typed for this locale.
export function starter(c: Campaign, m: MarketCode): Campaign {
  const [hook, detail, situation, closer, audience] = {
    US: [
      'What caught your eye?',
      'Take a closer look.',
      'In your everyday rotation',
      'See the details.',
      'For everyday moments',
    ],
    JP: [
      '気になるのはどこ？',
      '細かいところまで。',
      'いつもの時間に。',
      '詳しくはこちら。',
      '日々のひとコマ',
    ],
    GB: [
      'Caught your eye?',
      'A look at the finer details',
      'Part of your daily routine',
      'Have a closer look.',
      'For everyday moments',
    ],
    MX: [
      '¿Qué te llama la atención?',
      'Mira los detalles.',
      'En tu día a día',
      'Conoce más.',
      'Para tu rutina diaria',
    ],
  }[m]
  return {
    ...c,
    hook: c.hook || hook,
    detail: c.detail || detail,
    situation: c.situation || situation,
    closer: c.closer || closer,
    audience: c.audience || audience,
    caption: c.caption || [c.name, ...c.features].filter(Boolean).join(' · ').slice(0, 150),
  }
}
export function buildMarket(args: {
  market: MarketCode
  channel: Channel
  copy: Campaign
  assets: Asset[]
  source: string
  product?: ProductKey
  price: string
  sku: string
  original?: Brief
  direction?: Direction
}): Project {
  const { market, channel, copy: c, assets, source, sku, product } = args
  if (!validCopy(c) || !assets.length) throw Error('Missing copy or photo')
  const o = outlets[channel]
  const price = amount(market, args.price)
  const info = readRecord({
    market,
    channel,
    sku,
    product,
    source,
    price,
    ...(args.original ? { original: args.original, local: c } : {}),
    caption: message(c, channel),
  })
  const p = makeProject(
    {
      name: c.name,
      locale: market === 'JP' ? 'ja' : market === 'MX' ? 'es' : 'en',
      selling: c.features.join(', '),
      cta: c.closer,
      audience: c.audience,
    },
    assets,
    source + ' · ' + market + ' · ' + o.name,
  )
  p.distribution = info
  p.active = args.direction ?? o.default
  p.ratio = o.ratio as Ratio
  const [first, second, third] = c.features
  const closing = [
    channel === 'amazon' ? c.name : c.closer,
    [price, channel === 'amazon' ? first : c.name].filter(Boolean).join(' · '),
  ]
  const texts: Record<Direction, string[][]> = {
    hook: [[c.hook, c.name], [first, second], [third, c.audience], closing],
    detail: [
      [c.detail, c.name],
      [first, second],
      [third, channel === 'amazon' ? c.detail : c.audience],
      closing,
    ],
    ritual: [[c.situation, c.name], [c.audience, first], [second, third], closing],
  }
  for (const cut of p.cuts) {
    const order =
      cut.id === 'detail' ? [1, 0, 1, 0] : cut.id === 'hook' ? [0, 1, 2, 0] : [2, 0, 1, 2]
    cut.shots.forEach((s, i) => {
      const [title, subtitle] = texts[cut.id][i]
      s.title = title
      s.subtitle = title === subtitle ? '' : subtitle
      s.assetId = assets[order[i] % assets.length].id
      s.seconds = o.times[i]
      if (channel === 'amazon' || channel === 'shopify') s.fit = true
    })
  }
  return p
}
export function handoff(p: Project) {
  const info = p.distribution
  const cut = p.cuts.find((c) => c.id === p.active)!
  const head = info
    ? [regions[info.market].locale, outlets[info.channel].name, info.sku, info.price]
        .filter(Boolean)
        .join(' · ')
    : ''
  return [
    p.label,
    head,
    p.ratio + ' · ' + total(cut) + 's',
    '',
    info?.caption ?? '',
    '',
    ...cut.shots.map((s, i) =>
      [String(i + 1).padStart(2, '0') + '  ' + s.seconds + 's', s.title, s.subtitle, ''].join('\n'),
    ),
  ].join('\n')
}
