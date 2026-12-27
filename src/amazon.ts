import { buildMarket, fromSource, starter } from './markets.ts'
import type { MarketCode } from './campaigns.ts'
import type { Asset, Brief } from './types.ts'

export type AmazonSource = {
  title: string
  asin: string
  market: MarketCode
  bullets: string[]
}
type ListingResponse = AmazonSource & { images: string[] }

export async function getAmazon(market: MarketCode, asin: string, signal: AbortSignal) {
  const response = await fetch('/api/amazon', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ market, asin }),
    signal,
  })
  if (!response.ok) throw Error('Amazon import failed')
  const result: ListingResponse = await response.json()
  if (
    result.market !== market ||
    result.asin !== asin ||
    !result.title ||
    !Array.isArray(result.bullets) ||
    !Array.isArray(result.images)
  )
    throw Error('Invalid listing')
  const source: AmazonSource = { market, asin, title: result.title, bullets: result.bullets }
  return { source, images: result.images }
}

function shorten(value: string, limit = 44) {
  const text = value.trim().replace(/[.。;；:：\s]+$/u, '')
  if (text.length <= limit) return text
  const head = text.slice(0, limit - 1).replace(/[\ud800-\udbff]$/, '')
  const at = head.lastIndexOf(' ')
  return (at > limit / 2 ? head.slice(0, at) : head).trimEnd() + '…'
}
const capitalize = (value: string) => value.replace(/^[a-z]/, (c) => c.toUpperCase())

// Prefer complete phrases, retaining the original qualifiers and units. Never
// generate a price, endorsement or feature that wasn't supplied by the listing.
function feature(raw: string) {
  const [label, ...tail] = raw.split(/(?<!\d)[:：]\s*/u)
  const detail = (tail.length ? tail.join(': ') : label).split(/[.!?](?:\s|$)|[。！？]/u)[0].trim()
  const measure =
    /\bwith (?:an? )?((?:up to )?\d[^,;]{1,39}?)\s+(?:perfect|ideal|designed|suitable) for\b/i.exec(
      detail,
    )?.[1]
  const last = detail.split(/,\s+and\s+/i).at(-1)!
  const part =
    detail.length <= 44
      ? detail
      : measure ||
        (last !== detail &&
        last.length <= 44 &&
        last.length >= 12 &&
        !/\b(?:not|without|never)\b/i.test(detail)
          ? last
          : label)
  return shorten(capitalize(part.trim())).replace(/\s+/g, ' ')
}
function titleParts(title: string) {
  return title
    .replace(/\s*\((?:all[- ]new|new)\)/gi, '')
    .split(/,(?!\d)|[，|｜]|\s[–—-]\s/u)
    .map((t) => t.trim())
    .filter(Boolean)
}

export function briefFromAmazon(source: AmazonSource): Brief {
  const parts = titleParts(source.title)
  const name = shorten(parts[0]?.length >= 3 ? parts[0] : source.title)
  const facts = new Set<string>()
  const add = (text: string) => {
    const fact = feature(text)
    if (
      fact &&
      fact !== name &&
      facts.size < 3 &&
      ![...facts].some((value) => value.toLowerCase() === fact.toLowerCase())
    )
      facts.add(fact)
  }
  for (const line of source.bullets) add(line)
  if (facts.size < 3) {
    for (const part of parts.slice(1)) add(part)
    for (const line of source.bullets) {
      for (const sentence of line.split(/[.!?]\s+|[。！？]/u).slice(1)) add(sentence)
    }
  }
  return {
    name,
    selling: [...facts].join('\n'),
    audience: '',
    cta: '',
    locale: source.market === 'JP' ? 'ja' : source.market === 'MX' ? 'es' : 'en',
  }
}

function highlights(brief: Brief) {
  return brief.selling
    .split(/\r?\n/u)
    .map((x) => x.trim())
    .filter(Boolean)
}

export function readyToFilm(brief: Brief, source: AmazonSource) {
  const values = highlights(brief)
  return (
    !!brief.name.trim() &&
    brief.name.length <= 44 &&
    brief.locale === briefFromAmazon(source).locale &&
    values.length >= 3 &&
    values.slice(0, 3).every((v) => v.length <= 44)
  )
}

export function amazonProject(source: AmazonSource, brief: Brief, assets: Asset[]) {
  if (!readyToFilm(brief, source) || !assets.length) throw Error('Missing facts or photos')
  const copy = starter(fromSource(brief, highlights(brief)), source.market)
  const p = buildMarket({
    market: source.market,
    channel: 'amazon',
    source: brief.name,
    original: brief,
    assets,
    copy,
    price: '',
    sku: source.asin,
    direction: 'detail',
  })
  const original = briefFromAmazon(source)
  const unchanged = original.name === brief.name && original.selling === brief.selling
  const detail = p.cuts.find((c) => c.id === 'detail')!
  detail.layout = 'product'
  const intro = unchanged
    ? titleParts(source.title)
        .slice(1, 3)
        .filter((x) => x.length <= 30)
        .join(' · ')
    : ''
  const frames = [
    [brief.name, intro],
    ...copy.features.map((value, i) => {
      const bullet = unchanged ? source.bullets.find((line) => feature(line) === value) : ''
      const label = bullet?.match(/^([^:：]+)(?<!\d)[:：]/u)?.[1]?.trim()
      const amount =
        /^((?:Up to |At least )?\d+(?:\.\d+)?\s+(?:hours?|minutes?|days?)) of (.+)$/i.exec(value)
      if (amount) return [amount[1], capitalize(amount[2])]
      const heading =
        label && label.length <= 56 && !value.toLowerCase().includes(label.toLowerCase())
          ? label
          : ''
      return [value, i === 2 ? brief.cta || brief.name : heading || (i === 1 ? brief.audience : '')]
    }),
  ]
  // A clean front view, a feature image, a use case and a final detail.
  const order =
    assets.length >= 4 ? [1, 3, 2, assets.length === 4 ? 0 : assets.length - 1] : [0, 1, 2, 0]
  detail.shots.forEach((shot, i) => {
    const [title, subtitle] = frames[i]
    shot.title = title
    shot.subtitle = subtitle
    shot.assetId = assets[order[i] % assets.length].id
    shot.motion = i % 2 ? 'pull' : 'push'
  })
  return p
}
