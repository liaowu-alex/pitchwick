type Listing = {
  platform: string
  sku: string
  url: string
  market?: 'US' | 'GB' | 'MX' | 'JP'
  name: string
  selling: string
}

const blank = { platform: '', sku: '', url: '', name: '', selling: '' }
const amazon: Record<string, Listing['market']> = {
  'amazon.com': 'US',
  'amazon.co.uk': 'GB',
  'amazon.com.mx': 'MX',
  'amazon.co.jp': 'JP',
}

function productLink(raw: string): Listing {
  if (!/^https:\/\/[^/]/i.test(raw) || /[\s\\<>]/u.test(raw)) throw Error('Invalid HTTPS URL')
  const link = new URL(raw)
  const host = link.hostname
  const labels = host.split('.')
  if (
    link.username ||
    link.password ||
    link.port ||
    labels.length < 2 ||
    host.length > 253 ||
    !labels.every((label) => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(label)) ||
    !/[a-z]/i.test(labels[labels.length - 1]) ||
    /\.(?:localhost|local|internal|lan|home|invalid|test|onion)$/.test(host)
  )
    throw Error('Expected a public HTTPS domain')

  // Keep only product identifiers. Discard fragments, trackers and signed query fields.
  const query = link.searchParams
  const cleaned = new URL(link.pathname, link.origin)
  if (cleaned.origin !== link.origin) throw Error('Invalid listing path')
  for (const key of ['variant', 'sku', 'id', 'item_id', 'product_id', 'goods_id']) {
    const value = query.get(key)
    if (value && /^[\w.-]{1,100}$/.test(value)) cleaned.searchParams.set(key, value)
  }
  const matches = (domain: string) => host === domain || host.endsWith('.' + domain)
  const store = Object.keys(amazon).find(matches)
  const result: Listing = { ...blank, platform: host, url: cleaned.href }
  const path = link.pathname
  if (store) {
    result.platform = 'Amazon'
    result.market = amazon[store]
    const asin = /\/(?:dp|gp\/product|gp\/aw\/d|product)\/([a-z0-9]{10})(?:[/?]|$)/i.exec(path)?.[1]
    if (asin) {
      result.sku = asin.toUpperCase()
      result.url = link.origin + '/dp/' + result.sku
    }
  } else if (matches('tiktok.com') || matches('tiktokshop.com')) {
    result.platform = 'TikTok Shop'
    result.sku = /\/(?:products?|pdp)\/(?:[^/]+\/)?(\d+)(?:\/|$)/i.exec(path)?.[1] ?? ''
  } else if (matches('myshopify.com') || matches('shopify.com')) {
    result.platform = 'Shopify'
    result.sku = cleaned.searchParams.get('sku') ?? ''
  } else if (matches('temu.com')) {
    result.platform = 'Temu'
    result.sku = /-g-(\d+)\.html$/i.exec(path)?.[1] ?? cleaned.searchParams.get('goods_id') ?? ''
  } else if (matches('shein.com')) {
    result.platform = 'SHEIN'
    result.sku = /-p-(\d+)\.html$/i.exec(path)?.[1] ?? ''
  }
  return result
}

function clean(value: string, limit: number) {
  const text = value.replace(/\s+/gu, ' ').trim()
  if (/<\s*\/?[a-z!]|\b(?:javascript|vbscript|mailto|data|file|https?|ftp)\s*:/iu.test(text)) {
    throw Error('Only plain product copy is supported')
  }
  return text
    .slice(0, limit)
    .replace(/[\ud800-\udbff]$/, '')
    .trim()
}

function fromCopy(name: string, selling: string): Listing {
  const title = clean(name, 44)
  if (!title) throw Error('Missing product name')
  return { ...blank, name: title, selling: clean(selling, 240) }
}

function productJson(text: string): Listing {
  const doc = JSON.parse(text)
  const nodes = Array.isArray(doc) ? doc : [doc]
  const entries = nodes.flatMap((node) => (Array.isArray(node?.['@graph']) ? node['@graph'] : [node]))
  for (const item of entries) {
    const types = [item?.['@type']].flat()
    if (
      !types.some(
        (type) => typeof type === 'string' && /^(?:https?:\/\/schema\.org\/)?Product$/i.test(type),
      )
    )
      continue
    if (typeof item.name !== 'string' || !item.name.trim()) continue
    return fromCopy(item.name, typeof item.description === 'string' ? item.description : '')
  }
  throw Error('No Product found in JSON-LD')
}

/** Local parser only. No page loads, markup execution or JSON-LD context resolution. */
export function inspectListing(raw: string): Listing {
  const text = raw.trim()
  if (!text || text.length > 262144 || /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(text)) {
    throw Error('Missing or oversized listing')
  }
  if (/^https:/i.test(text)) return productLink(text)
  if (text.startsWith('{') || text.startsWith('[')) return productJson(text)
  const [title, ...body] = text
    .split(/\r?\n|\r/)
    .map((s) => s.trim())
    .filter(Boolean)
  const name = title.replace(
    /^(?:商品名(?:称)?|产品名(?:称)?|标题|product(?: name| title)?|name|title)\s*[:：]\s*/i,
    '',
  )
  if (/^(?:[a-z][a-z\d+.-]*:|[/\\]|www\.)/i.test(name)) throw Error('Expected HTTPS')
  const selling = body
    .map((s) =>
      s
        .replace(
          /^(?:商品描述|产品描述|卖点|特点|description|features?|selling points?)\s*[:：]\s*/i,
          '',
        )
        .replace(/^[*•·-]\s*/, '')
        .trim(),
    )
    .filter(Boolean)
  return fromCopy(name, selling.join(', '))
}
