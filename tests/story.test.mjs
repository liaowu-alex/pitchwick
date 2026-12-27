import test from 'node:test'
import assert from 'node:assert/strict'
import {
  sample,
  makeProject,
  at,
  locate,
  applyCopy,
  patchShot,
  createCuts,
  total,
} from '../src/story.ts'
import { parseProject, makeSrt } from '../src/files.ts'
import { resolution } from '../src/render.ts'
test('Both examples have three complete, distinct four-shot versions', () => {
  for (const lang of ['zh', 'en']) {
    const p = sample(lang)
    assert.deepEqual(parseProject(JSON.stringify(p)), p)
    assert.equal(new Set(p.cuts.map((c) => c.shots[0].assetId)).size, 3)
    for (const c of p.cuts) {
      assert.equal(total(c), 12)
      assert.deepEqual(
        c.shots.map((_, i) => locate(c, at(c, i)).i),
        [0, 1, 2, 3],
      )
      assert.equal(locate(c, 15).phase, 1)
      assert.equal(locate(c, -1).phase, 0)
      assert.match(makeSrt(c), /00:00:12,000/)
    }
  }
})
test('A locked shot survives template regeneration, direct input and AI edits', () => {
  const p = patchShot(sample('zh'), 0, { locked: true })
  const first = p.cuts[0].shots[0]
  assert.deepEqual(patchShot(p, 0, { seconds: 8 }).cuts[0].shots[0], first)
  const b = { ...p.brief, name: '新产品', cta: '查看详情' }
  const fresh = createCuts(b, p.assets, p.cuts)
  assert.deepEqual(fresh[0].shots[0], first)
  assert.equal(fresh[0].shots[3].title, '查看详情')
  const proposed = fresh[0].shots.map((s) => ({ ...s, title: 'changed', seconds: 1 }))
  const out = applyCopy(fresh[0], proposed)
  assert.deepEqual(out.shots[0], first)
  assert.equal(out.shots[1].title, 'changed')
  assert.equal(out.shots[1].seconds, 3)
  assert.throws(() => applyCopy(fresh[0], proposed.reverse()))
})
test('Single photo projects need no remote media or invented product claims', () => {
  const a = sample('en').assets.slice(0, 1)
  const p = makeProject({ name: 'My cup', selling: 'Blue', audience: '', cta: '', locale: 'en' }, a)
  assert.deepEqual(parseProject(JSON.stringify(p)), p)
  assert.ok(p.cuts.every((c) => c.shots.every((s) => s.assetId === a[0].id)))
  assert.throws(() => createCuts(p.brief, []))
  assert.deepEqual(resolution('9:16'), [1080, 1920])
  assert.deepEqual(resolution('16:9', 720), [1280, 720])
  assert.deepEqual(resolution('1:1'), [1080, 1080])
})
test('Fit mode survives a brief update and a file round trip', () => {
  const p = patchShot(sample('en'), 0, { fit: true })
  p.cuts = createCuts({ ...p.brief, cta: 'Go' }, p.assets, p.cuts)
  assert.equal(parseProject(JSON.stringify(p)).cuts[0].shots[0].fit, true)
})
