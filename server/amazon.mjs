import { createHash } from 'node:crypto'
import { RequestError } from './model.mjs'
import { parseAmazon } from './amazon-parser.mjs'

// Construct requests from identifiers. Do not proxy pasted URLs, arbitrary redirects,
// tracking parameters, user cookies, or remote HTML to the client.
const stores = new Map([
  ['US', ['www.amazon.com', 'en-US']],
  ['GB', ['www.amazon.co.uk', 'en-GB']],
  ['JP', ['www.amazon.co.jp', 'ja-JP']],
  ['MX', ['www.amazon.com.mx', 'es-MX']],
])
const cdns = new Set([
  'm.media-amazon.com',
  'images-na.ssl-images-amazon.com',
  'images-eu.ssl-images-amazon.com',
  'images-fe.ssl-images-amazon.com',
])
const MiB = 1024 * 1024
const unavailable = () => new RequestError(502, 'Amazon listing unavailable')
const missing = () => new RequestError(422, 'Product details unavailable')

function imageUrl(value) {
  try {
    const u = new URL(value)
    if (
      u.protocol !== 'https:' ||
      u.port ||
      u.username ||
      u.password ||
      !cdns.has(u.hostname) ||
      u.search ||
      u.hash ||
      u.pathname.length > 220 ||
      !/^\/images\/I\/[A-Za-z0-9+_.%,-]+\.(?:jpe?g|png|webp)$/i.test(u.pathname)
    )
      return
    return u.href
  } catch {
    return
  }
}

async function readLimited(response, max, expected) {
  const mime = response.headers.get('content-type')?.split(';')[0].trim().toLowerCase()
  if (
    !response.ok ||
    !response.body ||
    !expected.includes(mime) ||
    Number(response.headers.get('content-length')) > max
  ) {
    await response.body?.cancel()
    throw unavailable()
  }
  let bytes = 0
  const chunks = []
  for await (const part of response.body) {
    bytes += part.length
    if (bytes > max) throw unavailable()
    chunks.push(part)
  }
  return { bytes: Buffer.concat(chunks, bytes), mime }
}

function validImage(bytes, mime) {
  if (bytes.length < 24) return false
  if (mime === 'image/jpeg') return bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255
  if (mime === 'image/png') return bytes.subarray(0, 8).toString('hex') === '89504e470d0a1a0a'
  return (
    mime === 'image/webp' &&
    bytes.toString('ascii', 0, 4) === 'RIFF' &&
    bytes.toString('ascii', 8, 12) === 'WEBP'
  )
}

async function photo(url, signal, request) {
  const response = await request(url, {
    signal: AbortSignal.any([signal, AbortSignal.timeout(8500)]),
    redirect: 'error',
    credentials: 'omit',
    headers: { accept: 'image/jpeg,image/png,image/webp' },
  })
  const result = await readLimited(response, 4 * MiB, ['image/jpeg', 'image/png', 'image/webp'])
  if (validImage(result.bytes, result.mime)) return result
}

async function gallery(urls, signal, request) {
  const queue = [...new Set(urls.map(imageUrl).filter(Boolean))].slice(0, 10)
  const photos = []
  const seen = new Set()
  let budget = 16 * MiB
  for (let i = 0; i < queue.length && photos.length < 8 && !signal.aborted;) {
    const batch = await Promise.allSettled(
      queue.slice(i, i + Math.min(4, 8 - photos.length)).map((u) => photo(u, signal, request)),
    )
    i += batch.length
    for (const result of batch) {
      if (result.status !== 'fulfilled' || !result.value) continue
      const { mime, bytes } = result.value
      const key = createHash('sha256').update(bytes).digest('hex')
      if (seen.has(key) || bytes.length > budget) continue
      seen.add(key)
      budget -= bytes.length
      photos.push('data:' + mime + ';base64,' + bytes.toString('base64'))
    }
  }
  return photos
}

export async function amazonListing(body, signal, request = fetch) {
  const { market, asin } = body ?? {}
  const store = stores.get(market)
  if (!store || typeof asin !== 'string' || !/^[A-Z0-9]{10}$/.test(asin))
    throw new RequestError(400, 'Invalid Amazon market or ASIN')
  const [host, locale] = store
  const url = 'https://' + host + '/dp/' + asin + '/'
  try {
    const response = await request(url, {
      redirect: 'error',
      credentials: 'omit',
      signal,
      headers: { accept: 'text/html', 'accept-language': locale + ',en;q=0.9' },
    })
    const { bytes } = await readLimited(response, 8 * MiB, ['text/html', 'application/xhtml+xml'])
    const parsed = parseAmazon(bytes.toString('utf8'), asin)
    if (!parsed?.title) throw missing()
    const { title, bullets, imageUrls } = parsed
    const images = await gallery(imageUrls, signal, request)
    return { asin, market, title, bullets, images, url }
  } catch (error) {
    if (signal.aborted) throw new RequestError(504, 'Amazon request timed out')
    if (error instanceof RequestError) throw error
    throw unavailable()
  }
}
