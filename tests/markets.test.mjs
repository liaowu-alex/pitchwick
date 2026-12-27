import { test } from 'node:test'
import assert from 'node:assert/strict'
import { campaigns } from '../src/campaigns.ts'
import {
  amount,
  buildMarket,
  catalogue,
  channels,
  demoAssets,
  demoBrief,
  duration,
  handoff,
  markets,
  products,
  validCopy,
} from '../src/markets.ts'
import { makeSrt, parseProject } from '../src/files.ts'
import { total } from '../src/story.ts'

// Expected behavior independent of the production lookup tables.
const destinations = {
  US: ['en-US', 'USD 3,456.00'],
  GB: ['en-GB', 'GBP 3,456.00'],
  JP: ['ja-JP', 'JPY 3,456'],
  MX: ['es-MX', 'MXN 3,456.00'],
}
const placements = {
  tiktok: ['9:16', 'hook', [2.5, 4, 4.5, 4], 15, 'TikTok Shop'],
  amazon: ['16:9', 'detail', [4, 5, 6, 5], 20, 'Amazon'],
  reels: ['9:16', 'ritual', [3, 3, 3, 3], 12, 'Instagram Reels'],
  shopify: ['1:1', 'detail', [3, 4, 5, 4], 16, 'Shopify'],
}
const skus = ['audio', 'serum', 'jacket', 'lamp', 'fizz']

function input(product = 'audio', market = 'US', channel = 'tiktok') {
  return {
    product,
    market,
    channel,
    source: demoBrief(product, 'zh').name,
    sku: 'SKU-' + product,
    copy: campaigns[product][market],
    assets: demoAssets(product),
    price: '3456',
  }
}

function expectedCaption(c, channel) {
  switch (channel) {
    case 'tiktok':
      return c.caption
    case 'amazon':
      return [c.name, ...c.features].join(' · ')
    case 'reels':
      return [c.situation, c.name, c.closer].join('  ')
    case 'shopify':
      return [c.name, c.features.join(' · '), c.closer].join('\n')
  }
}

test('every launch SKU has an independent brief and localized campaign for each destination', () => {
  assert.deepEqual(new Set(products), new Set(skus))
  assert.deepEqual(new Set(markets), new Set(Object.keys(destinations)))
  assert.deepEqual(new Set(channels), new Set(Object.keys(placements)))
  for (const key of skus) {
    assert.equal(demoBrief(key, 'zh').selling, catalogue[key].facts)
    assert.equal(demoBrief(key, 'en').selling, campaigns[key].US.features.join(', '))
    assert.equal(new Set(markets.map((m) => campaigns[key][m].hook)).size, 4)
    assert.match(campaigns[key].JP.caption, /[\p{Script=Hiragana}\p{Script=Katakana}]/u)
    for (const m of markets) assert.ok(validCopy(campaigns[key][m]), key + ' / ' + m)
  }
})

for (const [market, [locale, price]] of Object.entries(destinations)) {
  test(
    market +
      ' delivers five products in each of four channel formats, with timed subtitles and backups',
    () => {
      for (const product of skus)
        for (const [channel, [ratio, direction, times, seconds, platform]] of Object.entries(
          placements,
        )) {
          const args = input(product, market, channel)
          const copy = args.copy
          const p = buildMarket(args)
          const context = [product, market, channel].join('/')
          assert.equal(p.ratio, ratio, context)
          assert.equal(p.active, direction, context)
          assert.equal(duration(channel), seconds, context)
          assert.equal(p.brief.name, copy.name, context)
          const caption = expectedCaption(copy, channel)
          assert.deepEqual(
            p.distribution,
            { product, market, channel, sku: args.sku, source: args.source, price, caption },
            context,
          )
          assert.deepEqual(
            p.cuts.map((c) => c.id),
            ['hook', 'detail', 'ritual'],
          )
          for (const cut of p.cuts) {
            const first = cut.shots[0]
            const end = cut.shots[3]
            const start = { hook: copy.hook, detail: copy.detail, ritual: copy.situation }[cut.id]
            const position = { hook: 0, detail: 1, ritual: 2 }[cut.id] % args.assets.length
            assert.equal(first.title, start, context)
            assert.equal(first.assetId, args.assets[position].id, context)
            assert.deepEqual(
              cut.shots.map((s) => s.seconds),
              times,
              context,
            )
            assert.equal(total(cut), seconds, context)
            assert.equal(end.title, channel === 'amazon' ? copy.name : copy.closer, context)
            assert.ok(end.subtitle.startsWith(price + ' · '), context)
            assert.ok(cut.shots.slice(0, 3).every((s) => !s.subtitle.includes(price)))
            assert.ok(cut.shots.every((s) => args.assets.some((a) => a.id === s.assetId)))
            if (channel === 'amazon' || channel === 'shopify')
              assert.ok(cut.shots.every((s) => s.fit === true))
            const srt = makeSrt(cut)
            assert.equal(srt.match(/ --> /g)?.length, 4, context)
            assert.ok(srt.startsWith('1\r\n00:00:00,000 --> '), context)
            assert.ok(srt.includes(' --> 00:00:' + seconds + ',000\r\n'), context)
            if (channel === 'tiktok') assert.match(srt, /00:00:02,500 --> 00:00:06,500/)
            assert.ok(srt.includes(start) && srt.includes(price), context)
          }
          const restored = parseProject(JSON.stringify(p))
          assert.deepEqual(restored, p, context)
          const delivery = handoff(restored)
          for (const token of [
            locale,
            platform,
            args.sku,
            price,
            caption,
            ratio + ' · ' + seconds + 's',
          ]) {
            assert.ok(delivery.includes(token), context + ' / ' + token)
          }
        }
    },
  )
}

test('an intentional creative override keeps the placement format and a blank price stays absent', () => {
  const args = input('lamp', 'JP', 'amazon')
  const p = buildMarket({ ...args, price: ' ', direction: 'hook', assets: args.assets.slice(0, 1) })
  assert.equal(p.active, 'hook')
  assert.equal(p.ratio, '16:9')
  assert.equal(p.distribution.price, '')
  assert.doesNotMatch(handoff(p), /JPY|USD|GBP|MXN/)
  assert.ok(p.cuts.every((c) => c.shots.every((s) => s.assetId === args.assets[0].id)))
  assert.equal(total(p.cuts[0]), 20)
})

test('prices are market-specific and invalid amounts never enter scripts', () => {
  assert.equal(amount('US', ' 1.2 '), 'USD 1.20')
  assert.equal(amount('GB', '0.01'), 'GBP 0.01')
  assert.equal(amount('MX', '1'), 'MXN 1.00')
  assert.equal(amount('JP', '123'), 'JPY 123')
  for (const market of markets) {
    assert.equal(amount(market, ' '), '')
    for (const raw of [
      '0',
      '-1',
      '1.555',
      '000000000',
      '1,999',
      '2e3',
      '1.',
      'USD 1',
      'NaN',
      'Infinity',
    ]) {
      assert.throws(() => amount(market, raw))
    }
  }
  assert.throws(() => buildMarket({ ...input('fizz', 'JP'), price: '1.50' }))
})

test('reject incomplete copy, unsupported placements, forged sheet panels and invalid backup data', () => {
  const args = input()
  assert.throws(() => buildMarket({ ...args, assets: [] }))
  for (const patch of [
    { caption: 'x'.repeat(151) },
    { hook: 'x'.repeat(45) },
    { features: ['a', 'b'] },
    { closer: ' ' },
  ]) {
    assert.throws(() => buildMarket({ ...args, copy: { ...args.copy, ...patch } }))
  }
  const p = buildMarket(args)
  for (const patch of [
    { channel: '__proto__' },
    { market: 'ZZ' },
    { product: 'other' },
    { sku: 'x'.repeat(97) },
    { source: 'x\0' },
    { price: '9'.repeat(33) },
    { caption: 142 },
  ]) {
    assert.throws(() =>
      parseProject(JSON.stringify({ ...p, distribution: { ...p.distribution, ...patch } })),
    )
  }
  for (const [product, badPanel] of [
    ['audio', 8],
    ['serum', -1],
    ['lamp', 1.5],
    ['jacket', '1'],
    ['fizz', 3],
    ['fizz', null],
  ]) {
    const modified = buildMarket(input(product))
    modified.assets[0].panel = badPanel
    assert.throws(() => parseProject(JSON.stringify(modified)), /asset.panel/)
  }
})

test('saved versions retain original facts and local copy separately, check prices and source lengths', () => {
  const r = input('audio', 'JP', 'amazon')
  const original = demoBrief('audio', 'zh')
  const p = buildMarket({ ...r, original })
  const parsed = parseProject(JSON.stringify(p)).distribution
  assert.deepEqual(parsed.original, original)
  assert.deepEqual(parsed.local, r.copy)
  for (const field of [
    { price: 'USD 65.90' },
    { original: { ...original, selling: 'X'.repeat(241) } },
    { local: { ...r.copy, caption: 'X'.repeat(151) } },
  ]) {
    assert.throws(() => parseProject(JSON.stringify({ ...p, distribution: { ...parsed, ...field } })))
  }
})
test('local templates preserve confirmed wording and do not make up product features', async () => {
  const { starter, fromSource } = await import('../src/markets.ts')
  for (const m of markets) {
    const x = fromSource({ name: 'A', selling: '1,2,3', cta: 'Custom CTA', audience: '', locale: 'en' })
    const fill = starter(x, m)
    assert.ok(validCopy(fill))
    assert.deepEqual(fill.features, ['1', '2', '3'])
    assert.equal(fill.closer, 'Custom CTA')
    assert.equal(starter({ ...x, features: ['', '', ''] }, m).features[0], '')
  }
})
