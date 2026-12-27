import assert from 'node:assert/strict'
import { test } from 'node:test'
import { amazonListing } from '../server/amazon.mjs'

const asin = 'B00FAKE111'
const target = { asin, market: 'US' }
const cdn = (id) => 'https://m.media-amazon.com/images/I/' + id + '.jpg'
const signal = () => new AbortController().signal
const html = (body) =>
  new Response(body, { headers: { 'Content-Type': 'text/html; charset=utf-8' } })
const image = (id) => Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), Buffer.alloc(32, id)])
const jpeg = (id) => new Response(image(id), { headers: { 'Content-Type': 'image/jpeg' } })
const dataURL = (id) => 'data:image/jpeg;base64,' + image(id).toString('base64')

function page(urls) {
  const records = urls.map((hiRes) => ({ hiRes }))
  return html(`
    <input id="ASIN" value="${asin}">
    <span id="productTitle">Desk lamp</span>
    <div id="feature-bullets"><li>Warm light</li><li>Matte finish</li></div>
    <script>var data = {"colorImages":{"initial":${JSON.stringify(records)}}}</script>
  `)
}

test('only the chosen market and ASIN determine the URL, never caller headers or tracking URLs', async () => {
  for (const [market, suffix, lang] of [
    ['US', 'com', 'en-US'],
    ['GB', 'co.uk', 'en-GB'],
    ['JP', 'co.jp', 'ja-JP'],
    ['MX', 'com.mx', 'es-MX'],
  ]) {
    const clean = 'https://www.amazon.' + suffix + '/dp/' + asin + '/'
    const photo = cdn('A+B._AC_SL1500_')
    const calls = []
    const result = await amazonListing(
      { asin, market, url: 'https://other.example/', headers: { cookie: 'sample' } },
      signal(),
      async (url, options) => {
        calls.push({ url, options })
        return url === clean ? page([photo]) : jpeg(1)
      },
    )
    assert.deepEqual(
      calls.map((call) => call.url),
      [clean, photo],
    )
    assert.equal(calls[0].options.headers['accept-language'], lang + ',en;q=0.9')
    for (const { options } of calls) {
      assert.equal(options.redirect, 'error')
      assert.equal(options.credentials, 'omit')
      assert.equal(new Headers(options.headers).has('Cookie'), false)
    }
    assert.deepEqual(result, {
      asin,
      market,
      title: 'Desk lamp',
      bullets: ['Warm light', 'Matte finish'],
      images: [dataURL(1)],
      url: clean,
    })
  }
})

test('invalid marketplace and identifier inputs never reach the request adapter', async () => {
  let requests = 0
  for (const body of [
    null,
    { market: 'DE', asin },
    { market: 'constructor', asin },
    { market: 'www.amazon.com.other.example', asin },
    { market: 'US', asin: '../outside' },
    { market: 'US', asin: asin + '?ref=1' },
    { market: 'US', asin: [asin] },
  ]) {
    await assert.rejects(
      amazonListing(body, signal(), async () => {
        requests++
      }),
      { status: 400 },
    )
  }
  assert.equal(requests, 0)
})

test('ignore foreign, local and unsupported gallery targets', async () => {
  const calls = []
  const result = await amazonListing(target, signal(), async (url) => {
    calls.push(url)
    if (calls.length === 1)
      return page([
        'https://m.media-amazon.com.example/images/I/outsider.jpg',
        'http://127.0.0.1/images/I/loopback.jpg',
        'https://m.media-amazon.com@other.example/images/I/credentials.jpg',
        'https://images-zz.ssl-images-amazon.com/images/I/unsupported.jpg',
        'https://m.media-amazon.com:444/images/I/port.jpg',
        'https://m.media-amazon.com/images/I/other.svg',
        cdn('Valid'),
      ])
    return jpeg(9)
  })
  assert.deepEqual(calls.slice(1), [cdn('Valid')])
  assert.deepEqual(result.images, [dataURL(9)])
})

test('challenge pages, redirects, wrong MIME and oversized responses fail without photo requests', async () => {
  for (const [response, status] of [
    [html('<title>Robot Check</title><span id="productTitle">Decoy</span>'), 422],
    [new Response(null, { status: 302, headers: { Location: 'https://other.example/' } }), 502],
    [new Response('blocked', { status: 503 }), 502],
    [Response.json({ title: 'Not HTML' }), 502],
    [
      new Response('oversized', {
        headers: { 'Content-Type': 'text/html', 'Content-Length': '9000000' },
      }),
      502,
    ],
  ]) {
    let requests = 0
    await assert.rejects(
      amazonListing(target, signal(), async () => {
        requests++
        return response
      }),
      { status },
    )
    assert.equal(requests, 1)
  }
})

test('failed downloads, invalid image bytes, wrong MIME and duplicates leave valid photos in order', async () => {
  const gallery = Array.from({ length: 8 }, (_, i) => cdn('photo' + i))
  const result = await amazonListing(target, signal(), async (url) => {
    switch (gallery.indexOf(url)) {
      case -1:
        return page(gallery)
      case 0:
        return jpeg(3)
      case 1:
        throw Error('provider offline')
      case 2:
        return html('<html>not an image</html>')
      case 3:
        return new Response(Buffer.alloc(36), { headers: { 'Content-Type': 'image/jpeg' } })
      case 4:
        return jpeg(3)
      case 5:
        return new Response(image(4), { headers: { 'Content-Type': 'image/webp' } })
      case 6:
        return new Response(image(5), {
          headers: { 'Content-Type': 'image/jpeg', 'Content-Length': '5000000' },
        })
      case 7:
        return jpeg(6)
    }
  })
  assert.equal(result.title, 'Desk lamp')
  assert.deepEqual(result.images, [dataURL(3), dataURL(6)])
})

test('a partial final batch advances one candidate at a time and stops at eight unique photos', async () => {
  const gallery = Array.from({ length: 12 }, (_, i) => cdn('shot' + i))
  const reached = []
  const result = await amazonListing(target, signal(), async (url) => {
    const index = gallery.indexOf(url)
    if (index < 0) return page(gallery)
    reached.push(index)
    return index === 7 ? html('unavailable') : jpeg(index)
  })
  assert.deepEqual(reached, [0, 1, 2, 3, 4, 5, 6, 7, 8])
  assert.deepEqual(result.images, [0, 1, 2, 3, 4, 5, 6, 8].map(dataURL))
})

test('aborted page requests return a timeout without exposing provider errors', async () => {
  const controller = new AbortController()
  await assert.rejects(
    amazonListing(target, controller.signal, async () => {
      controller.abort()
      throw Error('provider details')
    }),
    { status: 504, message: 'Amazon request timed out' },
  )
})
