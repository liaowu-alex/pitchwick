import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  currentScriptTurn,
  sampleTarget,
  entryMode,
  studioMode,
  strategies,
  followUp,
  applySettings,
  advanceCard,
  cardReply,
  keepEdits,
  leadFeatureIndex,
  plan,
  blank,
  example,
  previewChat,
  isSamplePreview,
  editedSession,
  scripted,
  valid,
  toolInput,
  summary,
  turn,
} from '../src/studioData.ts'
import { describeVideo, videoSpec, videoModels, presets } from '../src/studioModels.ts'
import { parseRequest } from '../src/adPlan.ts'
import { parseInput } from '../server/tools-catalog.mjs'
import { campaigns } from '../src/campaigns.ts'

test('opening a sample again keeps its preview, including the current card and mode', () => {
  const headphones = (d) => previewChat(d, 'audio', 'US', 'tiktok', 'en')
  const beauty = (d) => previewChat(d, 'serum', 'JP', 'amazon', 'en')
  const draft = editedSession({ ...blank('ask'), prompt: 'Keep my draft' })
  const preview = headphones(draft)
  assert.notEqual(preview.id, draft.id)
  assert.equal(isSamplePreview(preview), true)
  assert.equal(headphones(headphones(preview)), preview)
  const review = advanceCard(preview, 3, 'en')
  assert.equal(headphones(review), review)
  assert.equal(review.stage, 3)
  const auto = studioMode(review, 'auto', 'en')
  assert.equal(headphones(auto), auto)
  const other = beauty(auto)
  assert.equal(beauty(other), other)
  assert.equal(other.sample, 'serum')
  const localized = previewChat(other, 'serum', 'JP', 'amazon', 'zh')
  assert.match(localized.turns[0].text, /帮我/)
  for (const d of [preview, review, auto, other, localized, headphones(other)]) {
    assert.equal(isSamplePreview(d), true)
    assert.equal(d.updated, 0)
  }
  assert.equal(draft.prompt, 'Keep my draft')
})

test('the first edit saves one independent draft and keeps sample product imports distinct', () => {
  for (const mode of ['ask', 'auto']) {
    const preview = previewChat(blank(mode), 'audio', 'US', 'tiktok', 'en')
    const edited = editedSession(applySettings(preview, { prompt: 'New opening' }))
    assert.equal(isSamplePreview(edited), false)
    assert.ok(!('previewLang' in edited))
    assert.ok(edited.updated > 0)
    assert.equal(edited.id, preview.id)
    const sent = editedSession({
      ...edited,
      prompt: '',
      turns: [...edited.turns, turn('user', edited.prompt)],
    })
    assert.equal(sent.id, edited.id)
    assert.equal(editedSession(advanceCard(sent, 3, 'en')).id, sent.id)
    const reopened = previewChat(sent, 'audio', 'US', 'tiktok', 'en')
    assert.notEqual(reopened.id, sent.id)
    assert.equal(reopened.turns.length, preview.turns.length)
    assert.equal(sent.turns.at(-1).text, 'New opening')
    assert.equal(isSamplePreview(example('audio', 'US', 'tiktok', mode, 'en')), false)
  }
})

test('sample chat and review cards share one identity with independent shot revisions', () => {
  const a = example('audio', 'US', 'tiktok', 'auto', 'en', true)
  assert.equal(a.turns.length, 4)
  const scripts = a.turns.filter((x) => x.script).map((x) => x.script)
  assert.deepEqual(scripts[0].slice(1), scripts[1].slice(1))
  const b = applySettings(a, { mode: 'ask' })
  assert.equal(scripted(b), true)
  assert.equal(a.id, b.id)
  const c = applySettings(b, { script: b.script.map((x, i) => (i === 2 ? 'Softer landing' : x)) })
  assert.equal(c.script[2], 'Softer landing')
  assert.notEqual(scripts[1][2], c.script[2])
  assert.equal(scripted(c), true)
  assert.ok(!('photos' in summary(c)))
})
test('changing campaign settings makes the old handoff unusable until a new plan is approved', () => {
  const a = { ...example('audio', 'US', 'tiktok', 'auto', 'en'), stage: 3, lastRun: 'old' }
  const b = applySettings(a, { market: 'JP' })
  assert.equal(b.name, campaigns.audio.JP.name)
  assert.equal(scripted(b), false)
  assert.equal(b.stage, 0)
  assert.equal(b.lastRun, undefined)
  assert.deepEqual(toolInput(b, 'zh').script, [])
  const c = applySettings(a, { features: 'One\nTwo' })
  const d = applySettings(c, { market: 'GB' })
  assert.equal(d.features, 'One\nTwo')
  assert.equal(scripted(d), false)
})
test('only product text and local asset IDs are passed to the tool service', () => {
  const d = example('fizz', 'US', 'amazon', 'auto', 'zh')
  const payload = toolInput(d, 'zh')
  assert.deepEqual(
    payload.assetIds,
    d.photos.map((a) => a.id),
  )
  assert.equal(payload.images, d.photos.length)
  assert.doesNotMatch(JSON.stringify(payload), /\/demo\/|data:image|\.png|assistant/)
  assert.equal(valid(blank()), false)
  assert.equal(valid({ ...d, features: 'x\n'.repeat(9) }), false)
  assert.equal(scripted({ ...d, script: ['', '2', '3', '4'] }), false)
})

test('a product name and feature list can arrive in separate turns', () => {
  const d = blank()
  assert.equal(followUp(d, 'hello'), undefined)
  assert.equal(followUp(d, 'Build storyboard'), undefined)
  const first = applySettings(d, followUp(d, 'Travel notebook'))
  assert.equal(first.name, 'Travel notebook')
  assert.equal(valid(first), false)
  assert.equal(followUp(first, 'Focus on feature 2'), undefined)
  const full = applySettings(first, followUp(first, 'Linen cover, dot grid'))
  assert.equal(valid(full), true)
  assert.equal(full.features, 'Linen cover\ndot grid')
  assert.equal(followUp(full, 'thanks'), undefined)
  assert.equal(followUp(full, '卖点：亚麻封面、圆角').features, '亚麻封面\n圆角')
})

test('the workspace opens in Auto unless Cards is explicitly selected', () => {
  assert.equal(entryMode('?lang=en&mode=cards'), 'ask')
  assert.equal(entryMode('?mode=auto', 'ask'), 'auto')
  assert.equal(entryMode('?mode=unknown', 'ask'), 'ask')
  assert.equal(entryMode(''), 'auto')
  assert.equal(entryMode('?lang=en'), 'auto')
  assert.equal(blank().mode, 'auto')
})

test('Auto drafts a ready brief once and keeps the card position, photos and conversation', () => {
  const brief = { ...example('fizz', 'US', 'tiktok', 'ask', 'en'), stage: 1 }
  assert.equal(brief.script.length, 0)
  const auto = studioMode(brief, 'auto', 'en')
  assert.equal(auto.mode, 'auto')
  assert.equal(auto.id, brief.id)
  assert.equal(auto.photos, brief.photos)
  assert.equal(auto.stage, 1)
  assert.equal(auto.script.length, 4)
  assert.deepEqual(auto.turns.slice(0, -1), brief.turns)
  assert.deepEqual(auto.turns.at(-1).script, auto.script)
  assert.equal(auto.lastRun, undefined)
  const cards = studioMode(auto, 'ask', 'en')
  assert.equal(cards.stage, 1)
  assert.deepEqual(studioMode(cards, 'auto', 'en'), auto)
})

test('switching modes never replaces unfinished work or treats a preview as a submitted product', () => {
  const item = example('audio', 'US', 'tiktok', 'ask', 'en')
  for (const draft of [
    blank('ask'),
    { ...item, prompt: 'Change shot 2 to ' },
    { ...item, link: 'https://www.amazon.com/dp/B0F44PWZGD' },
    { ...item, script: ['Opening', '', 'Detail', 'Shop'], stage: 2 },
    { ...item, script: ['Keep', 'my', 'draft', 'intact'], changed: true },
  ]) {
    const auto = studioMode(draft, 'auto', 'en')
    assert.deepEqual(auto, { ...draft, mode: 'auto' })
    assert.deepEqual(studioMode(auto, 'ask', 'en'), draft)
  }
})

test('each explicit skill sets the opening and survives a sample and mode switch', () => {
  const openings = new Set()
  for (const strategy of Object.keys(strategies)) {
    const chosen = applySettings(blank(), {
      strategy,
      market: 'GB',
      channel: 'shopify',
      videoModel: 'seedance-2.5',
      resolution: '1080p',
      seconds: 10,
    })
    const actual = example('audio', 'US', 'tiktok', 'auto', 'en', false, chosen)
    const data = toolInput(applySettings(actual, { mode: 'ask' }), 'en')
    assert.equal(data.strategy, strategy)
    assert.equal(data.market, 'GB')
    assert.equal(data.channel, 'shopify')
    assert.equal(data.resolution, '1080p')
    assert.equal(data.videoModel, 'seedance-2.5')
    openings.add(data.script[0])
  }
  assert.equal(openings.size, 8)
  const request = parseRequest('Riff Headphones\nFoldable design\nSkill: Mini-drama')
  assert.equal(request.strategy, 'drama')
  assert.deepEqual(request.product.features, ['Foldable design'])
})

test('switching video preset keeps edited shots and clears the old receipt', () => {
  const old = { ...example('fizz', 'US', 'reels', 'auto', 'en'), lastRun: 'run1', stage: 3 }
  old.script[1] = 'Keep my edit'
  const next = applySettings(old, { videoModel: 'seedance-2.0', resolution: '1080p', seconds: 5 })
  assert.equal(next.lastRun, undefined)
  assert.equal(next.stage, 3)
  assert.equal(describeVideo(next), 'Seedance 2.0 · 1080p · 5s')
  const smaller = applySettings(next, { videoModel: 'minimax-h3' })
  assert.equal(describeVideo(smaller), 'MiniMax H3 · 720p · 6s')
  assert.deepEqual(toolInput(smaller, 'en').script, old.script)
  assert.equal(describeVideo({}), 'MiniMax H3 · 720p · 15s')
  assert.equal(videoSpec({ videoModel: 'bad-id' }).videoModel, 'minimax-h3')
})

test('each offered video preset produces a valid server request', () => {
  const d = example('lamp', 'US', 'tiktok', 'auto', 'en')
  let count = 0
  for (const videoModel of videoModels)
    for (const resolution of presets[videoModel].resolutions)
      for (const seconds of presets[videoModel].seconds) {
        const spec = { videoModel, resolution, seconds }
        const input = toolInput(applySettings(d, spec), 'en')
        const accepted = parseInput('video', input)
        assert.deepEqual(videoSpec(accepted), spec)
        count++
      }
  assert.equal(count, 18)
})

test('sample labels match the destination used by the brief and tool request', () => {
  const defaults = blank()
  const japan = applySettings(defaults, { market: 'JP' })
  const reels = applySettings(defaults, { channel: 'reels' })
  const both = applySettings(japan, { channel: 'amazon' })
  for (const [session, market, channel] of [
    [defaults, 'MX', 'shopify'],
    [japan, 'JP', 'shopify'],
    [reels, 'MX', 'reels'],
    [both, 'JP', 'amazon'],
  ]) {
    const destination = sampleTarget('MX', 'shopify', session)
    assert.deepEqual(destination, { market, channel })
    const sample = example('lamp', 'MX', 'shopify', 'auto', 'en', false, session)
    const input = toolInput(sample, 'en')
    assert.equal(input.market, destination.market)
    assert.equal(input.channel, destination.channel)
    assert.equal(input.name, campaigns.lamp[market].name)
  }
  assert.equal(summary(both).title, 'JP / Amazon')
})

function sideChat(d, text, { lang = 'en', imported = false, provider = false } = {}) {
  const intent = parseRequest(text)
  const settings = Object.fromEntries(
    ['market', 'channel', 'strategy'].filter((key) => intent[key]).map((key) => [key, intent[key]]),
  )
  const state = applySettings({ ...d, turns: [...d.turns, turn('user', text)] }, settings)
  return cardReply(state, lang, text, intent, imported, provider)
}

test('product cards stop for review after a sample, product brief or Amazon extraction', () => {
  const sample = example('audio', 'US', 'tiktok', 'ask', 'en')
  assert.equal(sample.stage, 0)
  assert.equal(sample.turns.at(-1).role, 'assistant')
  assert.deepEqual(sample.script, [])
  const brief = { ...blank('ask'), name: 'Cup', features: 'Blue\nSteel', photos: sample.photos }
  for (const text of ['Cup\nBlue\nSteel', 'https://www.amazon.com/dp/B012ABC345']) {
    const result = sideChat(brief, text, { imported: true, provider: true })
    assert.equal(result.id, brief.id)
    assert.equal(result.stage, 0)
    assert.equal(result.turns.at(-1).role, 'assistant')
    assert.match(result.turns.at(-1).text, /Cup · 2 selling points/)
    assert.ok(result.turns.at(-1).text.includes(brief.photos.length + ' photo'))
    assert.deepEqual(result.photos, brief.photos)
    assert.deepEqual(result.script, [])
    assert.equal(sideChat({ ...brief, mode: 'auto' }, text, { imported: true }), undefined)
  }
})

test('side chat sets market, skill and lead feature without jumping over the creative card', () => {
  const product = example('audio', 'US', 'tiktok', 'ask', 'en')
  const creative = advanceCard(product, 1, 'en')
  const direction = sideChat(creative, 'Switch to Japan and use a product demo on Amazon')
  assert.equal(direction.stage, 1)
  assert.equal(direction.market, 'JP')
  assert.equal(direction.channel, 'amazon')
  assert.equal(direction.strategy, 'demo')
  assert.equal(direction.name, campaigns.audio.JP.name)
  assert.deepEqual(direction.script, [])
  const focused = sideChat(direction, 'Focus on feature 2')
  assert.equal(leadFeatureIndex(focused), 1)
  assert.deepEqual(focused.script, [])
  assert.equal(focused.stage, 1)
  const story = sideChat(focused, 'Build the storyboard')
  assert.equal(story.stage, 2)
  assert.equal(story.script[1], campaigns.audio.JP.features[1])
  assert.deepEqual(toolInput(story, 'en').features, campaigns.audio.JP.features)
  assert.equal(story.turns.at(-1).role, 'assistant')
  assert.equal(story.id, product.id)
  assert.equal(sideChat(direction, 'Build the storyboard', { provider: true }), undefined)
})

test('incomplete edits survive back, forward, persistence and a targeted chat correction', () => {
  const draft = advanceCard(example('lamp', 'US', 'amazon', 'ask', 'en'), 2, 'en')
  const manual = ['Opening I wrote', '', 'Custom shot 3', draft.script[3]]
  const edited = applySettings(draft, { script: manual })
  assert.match(advanceCard(edited, 3, 'en'), /Complete all four shots/)
  const back = advanceCard(edited, 0, 'en')
  const restored = advanceCard(structuredClone(back), 2, 'en')
  assert.equal(restored.stage, 2)
  assert.deepEqual(restored.script, manual)
  assert.equal(restored.turns.length, draft.turns.length)
  assert.deepEqual(toolInput(restored, 'en').script, [])
  const reply = sideChat(restored, 'Any ideas?')
  assert.deepEqual(reply.script, manual)
  const updated = sideChat(reply, 'Change shot 2 to “Great for a nightstand.”')
  assert.deepEqual(updated.script, [manual[0], 'Great for a nightstand.', manual[2], manual[3]])
  assert.deepEqual(restored.script, manual)
  const review = advanceCard(updated, 3, 'en')
  assert.equal(review.stage, 3)
  assert.deepEqual(toolInput(review, 'en').script, updated.script)
  assert.deepEqual(advanceCard(review, 2, 'en').script, updated.script)
})

test('a stale storyboard stays available until explicit rebuild and preserves the last manual version', () => {
  const draft = advanceCard(example('jacket', 'US', 'reels', 'ask', 'en'), 2, 'en')
  const manual = ['My carefully written opening', ...draft.script.slice(1)]
  const edited = { ...draft, script: manual, lastRun: 'old' }
  const changed = sideChat(edited, 'Switch to Shopify')
  assert.equal(changed.stage, 1)
  assert.equal(changed.changed, true)
  assert.equal(changed.lastRun, undefined)
  assert.deepEqual(changed.script, manual)
  assert.deepEqual(toolInput(changed, 'en').script, [])
  assert.match(advanceCard(changed, 3, 'en'), /Rebuild/)
  for (const text of [
    'OK',
    'Change shot 2 to hello',
    'Make it shorter',
    'Do not regenerate',
    'Rewrite shot 1',
  ]) {
    const res = sideChat(changed, text)
    assert.deepEqual(res.script, manual)
    assert.equal(res.changed, true)
    assert.equal(res.stage, 1)
  }
  for (const rebuilt of [advanceCard(changed, 2, 'en'), sideChat(changed, 'Rebuild storyboard')]) {
    assert.equal(rebuilt.stage, 2)
    assert.equal(rebuilt.changed, false)
    assert.equal(scripted(rebuilt), true)
    assert.deepEqual(rebuilt.turns.at(-2).script, manual)
    assert.deepEqual(rebuilt.turns.at(-1).script, rebuilt.script)
    assert.equal(keepEdits(rebuilt, 'en'), rebuilt)
    assert.notEqual(rebuilt.script[3], draft.script[3])
  }
})

test('all eight feature positions can lead the script without changing the source or other notes', () => {
  const features = Array.from({ length: 8 }, (_, i) => 'Fact ' + (i + 1))
  const d = {
    ...blank('ask'),
    name: 'Cup',
    features: features.join('\n'),
    instructions: 'Keep it warm.',
  }
  for (let i = 0; i < 8; i++) {
    const focused = sideChat(d, 'Focus on feature ' + (i + 1))
    assert.equal(leadFeatureIndex(focused), i)
    assert.equal(plan(focused, 'en').script[1], features[i])
    assert.equal(focused.features, d.features)
    assert.ok(focused.instructions.includes(d.instructions))
  }
  const localized = sideChat(sideChat(d, 'Lead with feature 2'), '请突出第五个卖点', { lang: 'zh' })
  const built = sideChat(localized, '生成分镜', { lang: 'zh' })
  assert.equal(built.script[1], features[4])
  const bad = sideChat({ ...d, features: 'One' }, 'Emphasize selling point 2')
  assert.equal(bad.instructions, d.instructions)
  assert.match(bad.turns.at(-1).text, /Choose a selling point/)
})

test('auto chat expands one current script, preserving earlier replies and manual card edits', () => {
  const d = example('audio', 'US', 'tiktok', 'auto', 'en', true)
  const latest = d.turns.length - 1
  const older = d.turns.find((x) => x.script).script
  const before = structuredClone(d.turns)
  assert.equal(currentScriptTurn(d), latest)
  assert.equal(currentScriptTurn({ ...d, mode: 'ask' }), -1)
  assert.equal(currentScriptTurn({ ...d, script: older }), -1)
  assert.equal(currentScriptTurn({ ...d, changed: true }), -1)
  assert.equal(currentScriptTurn({ ...d, turns: [...d.turns, turn('user', 'What next?')] }), latest)
  assert.equal(currentScriptTurn({ ...d, turns: [] }), -1)
  assert.deepEqual(d.turns, before)
})
