import assert from 'node:assert/strict'
import test from 'node:test'
import { inspectListing } from '../src/listing.ts'

test('Amazon URLs identify market and ASIN without guessing copy from the slug', () => {
  for (const [domain, market] of [
    ['com', 'US'],
    ['co.uk', 'GB'],
    ['com.mx', 'MX'],
    ['co.jp', 'JP'],
  ]) {
    const base = 'https://www.amazon.' + domain
    for (const route of ['Cool-Gadget/dp', 'gp/product', 'gp/aw/d']) {
      assert.deepEqual(
        inspectListing(base + '/' + route + '/b01abcdef0/ref=abc?tag=abc&utm_campaign=summer#reviews'),
        {
          platform: 'Amazon',
          market,
          sku: 'B01ABCDEF0',
          url: base + '/dp/B01ABCDEF0',
          name: '',
          selling: '',
        },
      )
    }
  }
  assert.equal(inspectListing('https://amazon.com/dp/abcdefghijk').sku, '')
})

test('storefronts retain product parameters while dropping tracking and fragments', () => {
  for (const [url, platform, sku] of [
    ['https://shop.tiktok.com/view/product/123456', 'TikTok Shop', '123456'],
    ['https://www.tiktok.com/shop/pdp/blue-shirt/123456', 'TikTok Shop', '123456'],
    ['https://store.myshopify.com/products/red?variant=101', 'Shopify', ''],
    ['https://www.temu.com/xx-g-456.html', 'Temu', '456'],
    ['https://www.temu.com/goods.html?goods_id=34', 'Temu', '34'],
    ['https://us.shein.com/red-p-78.html', 'SHEIN', '78'],
  ]) {
    const full = url + (url.includes('?') ? '&' : '?') + 'utm_medium=cpc&click_id=71#tracking'
    assert.deepEqual(inspectListing(full), { platform, sku, url, name: '', selling: '' })
  }
})

test('unrecognized domains stay unidentified, including deceptive lookalikes', () => {
  for (const host of [
    'amazon.com.other.example',
    'notamazon.com',
    'example-shein.com',
    'notmyshopify.com',
    'tiktok.com.example',
  ]) {
    const url = 'https://' + host + '/dp/B01ABCDEF0'
    assert.deepEqual(inspectListing(url + '?token=secret#frag'), {
      platform: host,
      url,
      sku: '',
      name: '',
      selling: '',
    })
  }
})

test('rejects blank data, nonpublic destinations, credentials, executable input and non-HTTPS schemes', () => {
  for (const value of [
    '',
    '   ',
    'mailto:seller@example.org',
    'ftp://shop.example',
    'http://amazon.com',
    'data:text/plain,abc',
    'javascript:alert(0)',
    'file:///private/demo',
    '//store.example',
    'https://example.org/<script>',
    'https://localhost',
    'https://127.0.0.1',
    'https://[::1]',
    'https://store.local',
    'https://10.0.0.1',
    'https://user:pass@shop.example',
    'https://shop.example:12345',
    'https://shop.example//other.example',
    '<script>alert(0)</script>',
    'Hat\n<img src="https://example.org/a.jpg">',
    'Hat\njavascript:alert(0)',
    '{"@type":"Product","name":"T","description":"<script>"}',
    '{}',
    '[]',
  ]) {
    assert.throws(() => inspectListing(value), value)
  }
})

test('plain Chinese and English listing copy fits the editor and preserves Unicode boundaries', () => {
  const empty = { url: '', platform: '', sku: '' }
  assert.deepEqual(inspectListing('商品名称：斜挎包\r\n卖点：\r\n- 缎面\r\n• 黑色'), {
    ...empty,
    name: '斜挎包',
    selling: '缎面, 黑色',
  })
  assert.deepEqual(inspectListing('Product name: Clip\nFeatures: blue\n- metal'), {
    ...empty,
    name: 'Clip',
    selling: 'blue, metal',
  })
  const long = inspectListing('a'.repeat(43) + '🎁\n' + 'b'.repeat(239) + '🎁')
  assert.equal(long.name, 'a'.repeat(43))
  assert.equal(long.selling, 'b'.repeat(239))
})

test('reads only name and description from the first Product in a JSON-LD graph', () => {
  const product = {
    '@type': ['Thing', 'https://schema.org/Product'],
    sku: 'A123',
    url: 'https://example.org',
    name: 'Halo',
    description: 'Warm\n  light',
    offers: { price: 45 },
  }
  for (const doc of [
    product,
    [null, product],
    { '@context': 'https://schema.org', '@graph': [{ '@type': 'WebPage' }, product] },
  ]) {
    assert.deepEqual(inspectListing(JSON.stringify(doc)), {
      name: 'Halo',
      selling: 'Warm light',
      platform: '',
      sku: '',
      url: '',
    })
  }
})
