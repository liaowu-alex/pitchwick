import { test } from 'node:test'
import assert from 'node:assert/strict'
import { amazonProject, briefFromAmazon, readyToFilm } from '../src/amazon.ts'
import { parseProject } from '../src/files.ts'
import { total } from '../src/story.ts'

const listing = {
  asin: 'B001LAMP01',
  market: 'US',
  title: 'Aster Desk Lamp, USB-C, Ocean Blue',
  bullets: [
    'Battery: Up to 8 hours of continuous use. Battery life varies.',
    'Brightness: 1,000 lumens',
    'Shape: Flexible, foldable arm',
    'Only for indoor use',
  ],
}
const photos = Array.from({ length: 8 }, (_, panel) => ({
  id: 'lamp-' + panel,
  name: 'Angle ' + panel,
  src: '/demo/collection.png',
  panel,
}))

test('a listing produces a reusable 20-second Amazon project with the supplied facts', () => {
  const brief = briefFromAmazon(listing)
  assert.equal(brief.name, 'Aster Desk Lamp')
  assert.equal(
    brief.selling,
    'Up to 8 hours of continuous use\n1,000 lumens\nFlexible, foldable arm',
  )
  const p = parseProject(JSON.stringify(amazonProject(listing, brief, photos)))
  assert.equal(p.distribution.channel, 'amazon')
  assert.equal(p.distribution.sku, listing.asin)
  assert.equal(p.distribution.price, '')
  assert.equal(p.ratio, '16:9')
  const cut = p.cuts.find((c) => c.id === p.active)
  assert.equal(cut.layout, 'product')
  assert.equal(total(cut), 20)
  assert.deepEqual(
    cut.shots.map((s) => s.title),
    ['Aster Desk Lamp', 'Up to 8 hours', '1,000 lumens', 'Flexible, foldable arm'],
  )
  assert.equal(cut.shots[0].subtitle, 'USB-C · Ocean Blue')
  assert.equal(cut.shots[1].subtitle, 'Continuous use')
  assert.equal(new Set(cut.shots.map((s) => s.assetId)).size, 4)
  assert.equal(p.assets.length, 8)
  assert.ok(cut.shots.every((s) => s.fit))
})

test('one usable photo is enough and the latest edits take precedence over listing copy', () => {
  const brief = {
    ...briefFromAmazon(listing),
    name: 'Travel Light',
    selling: 'Light, compact\nFits a backpack\nMetal body',
    cta: 'See the colours',
  }
  const p = amazonProject(listing, brief, photos.slice(0, 1))
  const cut = p.cuts.find((c) => c.id === p.active)
  assert.ok(cut.shots.every((s) => s.assetId === photos[0].id))
  assert.deepEqual(
    cut.shots.map((s) => s.title),
    ['Travel Light', 'Light, compact', 'Fits a backpack', 'Metal body'],
  )
  assert.equal(cut.shots[3].subtitle, brief.cta)
  assert.doesNotMatch(JSON.stringify(p), /Ocean Blue|Battery|Aster Desk Lamp/)
})

test('require photos, language match and three short lines rather than making up missing features', () => {
  const source = { ...listing, title: 'Desk lamp', bullets: ['Red', 'RED', 'With plug'] }
  const sparse = briefFromAmazon(source)
  assert.equal(readyToFilm(sparse, source), false)
  assert.throws(() => amazonProject(source, sparse, photos))
  const brief = briefFromAmazon(listing)
  assert.throws(() => amazonProject(listing, brief, []))
  assert.equal(readyToFilm({ ...brief, locale: 'ja' }, listing), false)
  assert.equal(readyToFilm({ ...brief, selling: 'Large, red, metal' }, listing), false)
  assert.equal(readyToFilm({ ...brief, selling: brief.selling + 'x'.repeat(45) }, listing), false)
})

test('market and caption language survive the project round trip', () => {
  for (const [market, locale, title, bullets] of [
    ['JP', 'ja', '読書灯', ['明るさ調節', '軽量、コンパクト', '折りたたみ式']],
    ['MX', 'es', 'Lámpara', ['Luz cálida', 'Hasta 8 horas', 'Azul']],
    ['GB', 'en', 'Lamp', ['USB-C', 'Light blue', 'Reading mode']],
  ]) {
    const source = { ...listing, market, title, bullets }
    const p = parseProject(JSON.stringify(amazonProject(source, briefFromAmazon(source), photos)))
    assert.equal(p.brief.locale, locale)
    assert.equal(p.distribution.market, market)
    assert.deepEqual(p.distribution.local.features, bullets)
  }
})
