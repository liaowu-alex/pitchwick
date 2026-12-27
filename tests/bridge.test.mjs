import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { importBoard, exportBoard } from '../src/bridge.ts'
import { makeProject } from '../src/story.ts'

const example = readFileSync(new URL('../docs/storyboard.example.json', import.meta.url), 'utf8')
const brief = {
  locale: 'en',
  name: 'Daylight',
  selling: 'Morning,Noon,Evening',
  audience: '',
  cta: 'Pause',
}
function project() {
  return makeProject(
    brief,
    ['first', 'second', 'third'].map((id) => ({
      id,
      name: 'asset-' + id,
      src: 'content-' + id,
    })),
  )
}

test('example applies only to the active cut and resolves image positions', () => {
  const p = project()
  p.active = 'detail'
  const original = structuredClone(p)
  const result = importBoard(example, p)
  assert.deepEqual(p, original)
  assert.equal(result.active, 'detail')
  assert.equal(result.cuts[0], p.cuts[0])
  assert.equal(result.cuts[2], p.cuts[2])
  const shots = result.cuts[1].shots
  assert.deepEqual(
    shots.map((s) => s.seconds),
    [2.5, 2.5, 3, 4],
  )
  assert.deepEqual(
    shots.map((s) => s.motion),
    ['push', 'left', 'still', 'pull'],
  )
  assert.deepEqual(
    shots.map((s) => s.assetId),
    ['first', 'second', 'third', 'first'],
  )
  assert.equal(shots[1].title, 'A patch of sunlight')
  assert.equal(shots[1].subtitle, 'Watch where light meets shadow.')
})

test('the Chinese storyboard example preserves localized motion and image references', () => {
  const localized = readFileSync(new URL('../docs/storyboard.example.zh-CN.json', import.meta.url), 'utf8')
  const shots = importBoard(localized, project()).cuts[0].shots
  assert.deepEqual(shots.map((shot) => shot.motion), ['push', 'left', 'still', 'pull'])
  assert.deepEqual(shots.map((shot) => shot.assetId), ['first', 'second', 'third', 'first'])
  assert.equal(shots[1].title, '一小片光')
  assert.equal(shots[1].subtitle, '留意明暗交界的地方')
})

test('locked edits survive different source lengths and image overrides', () => {
  const p = project()
  p.cuts[0].shots[0].locked = true
  const doc = JSON.parse(example)
  doc.directions[0].shots[1].visual_description = '@图3 Close-up'
  const result = importBoard(JSON.stringify(doc), p)
  const shots = result.cuts[0].shots
  assert.equal(shots[0], p.cuts[0].shots[0])
  assert.equal(shots[1].assetId, 'third')
  assert.equal(shots[1].title, 'Close-up')
  assert.equal(shots[1].seconds, 2.5)
  assert.equal(exportBoard(result).directions[0].shots[1].time_range, '3–5.5s')
})

test('three cuts round-trip copy, timings, motion and references without internal data', () => {
  const source = project()
  source.active = 'ritual'
  source.cuts[0].shots[0].title = '💡'.repeat(22)
  source.cuts[0].shots[0].subtitle = '光'.repeat(80)
  source.cuts[1].shots[1].title = ''
  source.cuts[2].shots[2].subtitle = '  A "quiet" shot  '
  const text = JSON.stringify(exportBoard(source))
  for (const value of [
    source.id,
    ...source.assets.flatMap((a) => [a.src, a.name]),
    ...source.cuts.flatMap((c) => c.shots.map((s) => s.id)),
  ]) {
    assert.ok(!text.includes(value))
  }
  const target = project()
  const result = importBoard(text, target)
  assert.equal(result.id, target.id)
  assert.equal(result.active, source.active)
  assert.deepEqual(result.cuts, source.cuts)
})

test('invalid files are rejected atomically, including invalid data in a locked shot', () => {
  const p = project()
  p.cuts[0].shots[0].locked = true
  const original = structuredClone(p)
  for (const input of ['{', '"not an object"', '膨'.repeat(22000), '{"directions":[]}']) {
    assert.throws(() => importBoard(input, p), TypeError)
  }
  for (const patch of [
    { time_range: '0–0.5s' },
    { time_range: '0–3.2s' },
    { time_range: '0–9s' },
    { time_range: '1–2.5s' },
    { time_range: '0–2s' },
    { time_range: '0–4s' },
    { camera_movement: 'spin' },
    { shot_type: 'a'.repeat(45) },
    { dialogue: 'b'.repeat(81) },
    { dialogue: 12 },
    { shot_number: 2 },
    { visual_description: '@商品0' },
    { visual_description: '@图4' },
    { visual_description: '@product1 @product2' },
    { visual_description: '@图1.5' },
    { extra: 'unexpected' },
  ]) {
    const doc = JSON.parse(example)
    Object.assign(doc.directions[0].shots[0], patch)
    assert.throws(() => importBoard(JSON.stringify(doc), p), TypeError)
  }
  for (const mutate of [
    (d) => d.directions.pop(),
    (d) => d.directions[2].shots.pop(),
    (d) => {
      d.selected_direction_index = 3
    },
    (d) => {
      d.directions[1].direction_number = 3
    },
    (d) => {
      d.extra = 'unexpected'
    },
  ]) {
    const doc = exportBoard(p)
    mutate(doc)
    assert.throws(() => importBoard(JSON.stringify(doc), p), TypeError)
  }
  assert.deepEqual(p, original)
})
