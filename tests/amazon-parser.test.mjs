import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parseAmazon } from '../server/amazon-parser.mjs'

const asin = 'B00FAKE111'
const photo = (id) => 'https://m.media-amazon.com/images/I/' + id + '.jpg'
const missing = { title: '', bullets: [], imageUrls: [] }

test('initial image array wins over thumbnails, alternate colors, video clips and related offers', () => {
  const images = [
    { hiRes: photo('Main._AC_SL1500_'), large: photo('Low'), variant: 'MAIN' },
    { hiRes: photo('View+2'), variant: 'PT01' },
    { type: 'video', large: photo('Clip') },
    { main: { [photo('Tip')]: [1400, 1024], [photo('Small')]: [120, 90] } },
  ]
  const html = `
    <input id="ASIN" value="${asin}">
    <span id="productTitle">   Bottle &amp; cup   </span>
    <div id="feature-bullets"><ul>
      <li><span>Large <b>capacity</b></span><span class="a-offscreen">ignored</span></li>
      <li>Large capacity</li><li hidden>Not visible</li>
      <li>12 oz<br>with lid</li><li>See more</li>
    </ul></div>
    <img id="landingImage" src="${photo('Main._AC_SY300_')}">
    <div id="altImages"><img src="${photo('Thumb')}"></div>
    <script>var data = {'colorImages': {'initial': A.$.parseJSON('${JSON.stringify(images)}')}}</script>
    <script>{"colorImages":{"Other":[{"hiRes":"${photo('Other')}"}]}}</script>
    <img src="${photo('Other')}">
  `
  assert.deepEqual(parseAmazon(html, asin), {
    title: 'Bottle & cup',
    bullets: ['Large capacity', '12 oz with lid'],
    imageUrls: [photo('Main._AC_SL1500_'), photo('View+2'), photo('Tip')],
  })
  assert.deepEqual(parseAmazon(html, 'B00FAKE112'), missing)
})

test('scope product blocks to the selected ASIN and parse literal gallery data without evaluating JS', () => {
  const html = `
    <div data-asin="B00FAKE112">
      <h1 id="productTitle">Wrong product</h1>
      <div id="feature-bullets"><li>Unrelated</li></div>
      <script>let x = {"colorImages":{"initial":[{"hiRes":"${photo('Other')}"}]}}</script>
    </div>
    <div data-csa-c-asin="${asin}">
      <h1 id="productTitle">Lamp</h1>
      <div id="feature-bullets"><li>Warm light</li></div>
      <script>let x = {"colorImages":{"initial":[{"altText":"a [label]","hiRes":"${photo('Target')}"}]}}
        throw Error('Never executed')</script>
    </div>`
  assert.deepEqual(parseAmazon(html, asin), {
    title: 'Lamp',
    bullets: ['Warm light'],
    imageUrls: [photo('Target')],
  })
})

test('dynamic hero and scoped thumbnails serve as a fallback when gallery scripts are missing', () => {
  const html = `
    <span id="productTitle">Headphones</span>
    <img id="landingImage" data-a-dynamic-image='{"${photo('Hero')}":[800,900],"${photo('Tiny')}":[40,60]}'>
    <div id="altImages"><ul>
      <li><img src="${photo('Hero._AC_SX30_')}"></li>
      <li><img src="${photo('Side._AC_SR40,60_')}"></li>
      <li class="videoThumbnail"><img src="${photo('Movie')}"></li>
      <li><img src="https://other.example/images/I/Unrelated.jpg"></li>
      <li><img src="https://m.media-amazon.com/images/I/wrong.svg"></li>
    </ul></div>`
  assert.deepEqual(parseAmazon(html, asin).imageUrls, [photo('Hero'), photo('Side')])
})

test('JSON-LD selects the matching Product, including a full description or property list', () => {
  const target = {
    '@type': 'Product',
    productID: 'ASIN:' + asin,
    name: 'Tea set',
    image: [{ url: photo('Glass') }, photo('Tea')],
    additionalProperty: [
      { name: 'Material', value: 'Glass' },
      { name: 'Pieces', value: 4 },
    ],
  }
  const page = () =>
    '<script type="application/ld+json">' +
    JSON.stringify({
      '@graph': [{ ...target, productID: 'ASIN:B00FAKE112', name: 'Wrong' }, target],
    }) +
    '</script>'
  assert.deepEqual(parseAmazon(page(), asin), {
    title: 'Tea set',
    bullets: ['Material: Glass', 'Pieces: 4'],
    imageUrls: [photo('Glass'), photo('Tea')],
  })
  delete target.additionalProperty
  target.description = 'Light. '.repeat(180)
  const [feature] = parseAmazon(page(), asin).bullets
  assert.equal(feature.length, 600)
  assert.equal(parseAmazon(page(), 'B00FAKE113').title, '')
})

test('blocked, unrelated and malformed pages do not invent product data', () => {
  for (const page of [
    '',
    'Not available',
    '<div id="feature-bullets"><li>Noise</li></div>',
    '<link rel="canonical" href="https://www.amazon.com/dp/B00FAKE113"><span id="productTitle">Wrong</span>',
    '<title>Robot Check</title><span id="productTitle">Placeholder</span>',
    '<form action="/errors/validateCaptcha"></form><meta property="og:title" content="No">',
    '<script type="application/ld+json">{broken}</script>',
  ])
    assert.deepEqual(parseAmazon(page, asin), missing)
  assert.deepEqual(
    parseAmazon(
      `<span id="productTitle">Only title</span>
    <script>var x = {"colorImages":{"initial":[notJson()]}}</script>`,
      asin,
    ),
    { ...missing, title: 'Only title' },
  )
})
