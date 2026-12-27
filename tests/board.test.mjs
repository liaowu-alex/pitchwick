import assert from 'node:assert/strict'
import { test } from 'node:test'
import { canOpenStep, previewBrief, shotFlow } from '../src/board.ts'
import { channels } from '../src/markets.ts'
import { videoModels, presets } from '../src/studioModels.ts'
import { blank, applySettings, advanceCard, strategies, toolInput } from '../src/studioData.ts'

test('preview follows explicit settings but never supplies product data to the live request', () => {
  const d = applySettings(blank('ask'), {
    market: 'JP',
    channel: 'reels',
    strategy: 'drama',
    prompt: 'My product',
  })
  const preview = previewBrief(d)
  assert.match(preview.name, /ブラッドオレンジ/)
  assert.equal(preview.photos.length, 3)
  assert.equal(preview.strategy, 'drama')
  assert.equal(preview.channel, 'reels')
  assert.equal(preview.prompt, d.prompt)
  assert.equal(toolInput(d, 'en').images, 0)
  assert.equal(d.name, '')
  for (const part of [
    { name: 'New product' },
    { photos: preview.photos.slice(0, 1) },
    { link: 'https://www.amazon.com/dp/B012ABC345' },
    { features: 'Linen' },
  ]) {
    assert.equal(previewBrief({ ...d, ...part }), undefined)
  }
})
test('board navigation follows the editable draft and preserves the review guard', () => {
  const d = blank('ask')
  const enabled = (state) => [0, 1, 2, 3].filter((i) => canOpenStep(state, i))
  assert.deepEqual(enabled(d), [0])
  const active = previewBrief(d)
  assert.deepEqual(enabled(active), [0, 1])
  const strategy = advanceCard(active, 1, 'en')
  assert.deepEqual(enabled(strategy), [0, 1, 2])
  const draft = advanceCard(strategy, 2, 'en')
  assert.deepEqual(enabled(draft), [0, 1, 2, 3])
  const incomplete = applySettings(draft, { script: ['', ...draft.script.slice(1)] })
  assert.deepEqual(enabled(incomplete), [0, 1, 2])
  const stale = applySettings(draft, { strategy: 'demo' })
  assert.deepEqual(enabled(stale), [0, 1])
  assert.deepEqual(enabled({ ...draft, link: 'pending' }), [0])
})
test('each skill has four timed shots, with no gaps across supported channels and video durations', () => {
  for (const channel of channels)
    for (const videoModel of videoModels)
      for (const seconds of presets[videoModel].seconds)
        for (const strategy of Object.keys(strategies)) {
          const d = { ...blank('ask'), channel, videoModel, seconds, strategy }
          const flow = shotFlow(d, 'en')
          assert.equal(flow.length, 4)
          assert.equal(flow[0].start, 0)
          assert.equal(flow.at(-1).end, seconds)
          flow.forEach(({ start, end, title }, i) => {
            assert.ok(end > start)
            assert.ok(title)
            if (i > 0) assert.equal(flow[i - 1].end, start)
            assert.notEqual(shotFlow(d, 'zh')[i].title, title)
          })
        }
})

test('returning to review does not send confirmation messages or duplicate the script', () => {
  const brief = previewBrief(blank('ask'))
  const draft = advanceCard(brief, 2, 'en')
  const review = advanceCard(draft, 3, 'en')
  const again = advanceCard(advanceCard(review, 2, 'en'), 3, 'en')
  assert.deepEqual(again.turns, draft.turns)
  assert.equal(again.stage, 3)
})
