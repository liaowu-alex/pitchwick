import { load } from 'cheerio/slim'

const blank = () => ({ title: '', bullets: [], imageUrls: [] })
const clean = (value, limit = 600) =>
  typeof value === 'string'
    ? value
        .replace(/[\u0000-\u001f\s]+/gu, ' ')
        .replace(/[\u200b\u200e\u200f]/g, '')
        .trim()
        .slice(0, limit)
        .replace(/[\uD800-\uDBFF]$/, '')
    : ''
const parse = (value) => {
  try {
    return JSON.parse(value)
  } catch {
    return undefined
  }
}

function productSchema($, asin) {
  let anonymous
  for (const tag of $('script[type="application/ld+json"]').toArray()) {
    const root = parse($(tag).text())
    const nodes = [root].flat().flatMap((item) => [item, ...[item?.['@graph']].flat()])
    for (const item of nodes.flatMap((item) => [item, ...[item?.hasVariant].flat()])) {
      if (
        ![item?.['@type']].flat().some((t) => typeof t === 'string' && /(?:^|\/)Product$/i.test(t))
      )
        continue
      const id =
        item.asin ||
        clean(item.url).match(/\/(?:dp|gp\/product)\/(\w{10})\b/i)?.[1] ||
        clean(item.productID).match(/^(?:asin\s*:\s*)?([a-z0-9]{10})$/i)?.[1] ||
        item.sku
      if (clean(id).toUpperCase() === asin) return item
      if (!id) anonymous ??= item
    }
  }
  return anonymous || {}
}

// Amazon publishes the initial gallery either as a literal JSON array or a
// quoted argument to parseJSON. Treat both as data; never run inline JS.
function initialGallery(script) {
  const key = /['"]colorImages['"]\s*:\s*\{\s*['"]initial['"]\s*:\s*/.exec(script)
  if (!key) return []
  const text = script.slice(key.index + key[0].length, key.index + key[0].length + 512_000)
  if (text.startsWith('[')) {
    let depth = 0,
      quoted = false
    for (let i = 0; i < text.length; i++) {
      if (quoted && text[i] === '\\') i++
      else if (text[i] === '"') quoted = !quoted
      else if (!quoted && text[i] === '[') depth++
      else if (!quoted && text[i] === ']' && --depth === 0) return parse(text.slice(0, i + 1))
    }
  }
  const wrapper = /^(?:[\w$.]+\.)?(?:parseJSON|parse)\(\s*(['"])/.exec(text)
  if (!wrapper) return []
  const quote = wrapper[1]
  const start = wrapper[0].length
  for (let i = start; i < text.length; i++) {
    if (text[i] === '\\') i++
    else if (text[i] === quote) {
      const raw = text.slice(start, i)
      return parse(quote === '"' ? parse('"' + raw + '"') : raw.replace(/\\(['\\])/g, '$1'))
    }
  }
  return []
}

function bestDynamic(images) {
  if (!images || typeof images !== 'object') return
  const area = (size) =>
    Array.isArray(size) && Number.isFinite(size[0]) && Number.isFinite(size[1])
      ? size[0] * size[1]
      : 0
  return Object.keys(images).reduce(
    (best, key) => (!best || area(images[key]) > area(images[best]) ? key : best),
    '',
  )
}

function gallery($, select, schema) {
  const photos = new Map()
  function add(raw, priority) {
    if (typeof raw !== 'string' || raw.length > 2048) return
    let url
    try {
      url = new URL(raw)
    } catch {
      return
    }
    const file = /^\/images\/I\/([a-zA-Z0-9+%_-]+)(?:\._[^/]+_)?\.(?:jpe?g|webp|png)$/i.exec(
      url.pathname,
    )
    if (
      !file ||
      url.protocol !== 'https:' ||
      url.username ||
      url.password ||
      url.port ||
      !/^(?:m\.media-amazon\.com|images(?:-[a-z]+)?\.ssl-images-amazon\.com|images\.amazon\.com)$/.test(
        url.hostname,
      )
    )
      return
    const id = file[1].replace(/%2b/gi, '+')
    const current = photos.get(id)
    if (!current || current.priority < priority)
      photos.set(id, { url: url.origin + url.pathname, priority })
  }
  for (const n of select('#landingImage, #imgBlkFront, #main-image').toArray()) {
    const hero = $(n)
    const large =
      hero.attr('data-old-hires') || bestDynamic(parse(hero.attr('data-a-dynamic-image')))
    add(large || hero.attr('src'), large ? 3 : 1)
  }
  for (const n of select('script').toArray()) {
    const records = initialGallery($(n).text())
    if (!Array.isArray(records)) continue
    for (const r of records.slice(0, 32)) {
      if (
        !r ||
        [r.type, r.variant, r.mediaType].some(
          (v) => typeof v === 'string' && /video|360|spin/i.test(v),
        )
      )
        continue
      add(r.hiRes || bestDynamic(r.main) || r.large, r.hiRes ? 4 : 2)
    }
    if (photos.size > 1) break
  }
  // Thumbnail IDs can differ from those of their high resolution originals.
  // Use these sources only when the main carousel is unavailable.
  if (photos.size <= 1) {
    for (const item of [schema.image].flat())
      add(typeof item === 'string' ? item : item?.url || item?.contentUrl, 2)
    add($('meta[property="og:image"]').attr('content'), 1)
    for (const n of select('#altImages img').toArray()) {
      const img = $(n)
      const parent = img.closest('li')
      const type = parse(img.closest('[data-thumb-action]').attr('data-thumb-action'))?.type
      if ((type && type !== 'image') || /video|360|spin/i.test(parent.attr('class') || '')) continue
      const raw =
        img.attr('data-old-hires') ||
        bestDynamic(parse(img.attr('data-a-dynamic-image'))) ||
        img.attr('src')
      add(raw?.replace(/\._[^/]+_\.(?=(?:jpe?g|webp|png)$)/i, '.'), 1)
    }
  }
  return [...photos.values()].slice(0, 16).map((it) => it.url)
}

export function parseAmazon(html, asin) {
  if (typeof html !== 'string' || typeof asin !== 'string' || !/^[a-z0-9]{10}$/i.test(asin))
    return blank()
  asin = asin.toUpperCase()
  const $ = load(html)
  if (
    /robot check|amazon captcha|access denied/i.test($('title').first().text()) ||
    $('#captchacharacters, form[action*="validateCaptcha"]').length
  )
    return blank()
  const selected = clean($('#ASIN').attr('value')).toUpperCase()
  if (selected && selected !== asin) return blank()
  const canonical = $('link[rel="canonical"]')
    .attr('href')
    ?.match(/\/(?:dp|gp\/product)\/([a-z0-9]{10})\b/i)?.[1]
  if (!selected && canonical && canonical.toUpperCase() !== asin) return blank()
  const select = (selector) =>
    $(selector).filter((_, n) => {
      const owner = $(n).closest('[data-csa-c-asin], [data-asin]')
      const id = owner.attr('data-csa-c-asin') || owner.attr('data-asin')
      return !id || id.toUpperCase() === asin
    })
  const textOf = (node) => {
    const copy = $(node).clone()
    copy
      .find('script, style, noscript, .a-offscreen, .aok-hidden, .a-expander-prompt, [hidden]')
      .remove()
    copy.find('br').replaceWith(' ')
    return clean(copy.text())
  }
  const schema = productSchema($, asin)
  const title =
    textOf(select('#productTitle, #ebooksProductTitle, #title h1').first()) ||
    clean(schema.name) ||
    clean($('meta[property="og:title"]').attr('content'))
  if (!title) return blank()
  const bullets = new Set()
  for (const n of select(
    '#feature-bullets li, #featurebullets_feature_div li, #productFactsDesktopExpander li',
  ).toArray()) {
    if ($(n).closest('[hidden], .aok-hidden, .a-offscreen, #replacementPartsFitmentBullet').length)
      continue
    const value = textOf(n)
    if (value && !/^(?:see more|show more|report an issue|make sure this fits)/i.test(value))
      bullets.add(value)
    if (bullets.size === 12) break
  }
  if (!bullets.size) {
    for (const prop of [schema.additionalProperty].flat()) {
      const key = clean(prop?.name)
      if (key && (typeof prop.value === 'string' || typeof prop.value === 'number'))
        bullets.add(clean(key + ': ' + prop.value))
      if (bullets.size === 12) break
    }
    if (!bullets.size) {
      const description =
        clean(schema.description) ||
        textOf(select('#productDescription').first()) ||
        clean($('meta[property="og:description"]').attr('content'))
      if (description) bullets.add(description)
    }
  }
  return { title, bullets: [...bullets], imageUrls: gallery($, select, schema) }
}
