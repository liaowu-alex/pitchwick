import presets from './video-presets.json' with { type: 'json' }
import { parseTarget, RequestError, stringField } from './model.mjs'

/** @typedef {'strategy'|'storyboard'|'video'} ToolKey */
/** @typedef {{name:string, features:string[], market:'US'|'GB'|'JP'|'MX',
 * channel:'tiktok'|'amazon'|'shopify'|'reels', strategy:string, script:string[],
 * instructions:string, sku:string, language:'en'|'zh', images:number, assetIds:string[],
 * videoModel?:string, resolution?:'720p'|'1080p', seconds?:number}} ToolInput */

// These are handoff presets. The local tools never call a video provider.
const videoPresets = new Map(Object.entries(presets))

function parseVideoPreset({ videoModel, resolution, seconds }) {
  if (videoModel === undefined && resolution === undefined && seconds === undefined) return {}
  const preset = videoPresets.get(videoModel)
  if (!preset?.resolutions.includes(resolution) || !preset.seconds.includes(seconds)) {
    throw new RequestError(400, 'Invalid video preset, resolution or duration')
  }
  return { videoModel, resolution, seconds }
}

const angles = {
  pitch: ['Lead with a concrete benefit', '先说一个具体卖点'],
  demo: ['Show the product in use', '演示实际用法'],
  problem: ['Open with a buyer question', '从买家的疑问切入'],
  story: ['Follow a daily routine', '从日常场景展开'],
  ugc: ['Try a first-person walkthrough', '用第一人称介绍实物'],
  before: ['Compare the same scene twice', '对照同一个使用场景'],
  reaction: ['Capture the first detail people notice', '展示第一眼会注意的细节'],
  drama: ['Stage a short two-person exchange', '用两个人的对话展开'],
}
const channels = {
  tiktok: [
    'TikTok Shop',
    'Start with an action in the first two seconds.',
    '前两秒就展示一个动作。',
  ],
  amazon: [
    'Amazon',
    'Keep the item in full view and show the exact variant.',
    '展示完整商品并核对款式。',
  ],
  reels: [
    'Instagram Reels',
    'Open on a daily scene and use a tight crop.',
    '从日常场景切入，切换到近景。',
  ],
  shopify: [
    'Shopify',
    'Match the product page and end on the selected variant.',
    '与商品页保持一致，最后展示所选款式。',
  ],
}

export function fields(object, allowed) {
  if (
    !object ||
    typeof object !== 'object' ||
    Array.isArray(object) ||
    Object.keys(object).some((k) => !allowed.includes(k))
  )
    throw new RequestError(400, 'Unexpected fields')
}

function phrase(value, limit, required = true) {
  const line = stringField(value, limit, required).trim()
  if (/[\u0000-\u001f\u2028\u2029]/u.test(line)) throw new RequestError(400, 'Expected one line')
  return line
}

/** @returns {ToolInput} */
export function parseInput(tool, input) {
  fields(input, [
    'name',
    'features',
    'market',
    'channel',
    'strategy',
    'script',
    'instructions',
    'sku',
    'language',
    'images',
    'assetIds',
    'videoModel',
    'resolution',
    'seconds',
  ])
  const { features, strategy, script, language, images, assetIds = [] } = input
  if (
    !Array.isArray(features) ||
    features.length < 1 ||
    features.length > 8 ||
    typeof strategy !== 'string' ||
    !Object.hasOwn(angles, strategy) ||
    !Array.isArray(script) ||
    (script.length !== 4 && (script.length !== 0 || tool === 'video')) ||
    !['zh', 'en'].includes(language) ||
    !Number.isInteger(images) ||
    images < 0 ||
    images > 8 ||
    !Array.isArray(assetIds) ||
    assetIds.length !== images ||
    assetIds.some(
      (id) => typeof id !== 'string' || !/^[a-zA-Z0-9][a-zA-Z0-9_.:-]{0,127}$/.test(id),
    ) ||
    new Set(assetIds).size !== images
  )
    throw new RequestError(400, 'Invalid tool input')
  return {
    name: phrase(input.name, 120),
    features: features.map((v) => phrase(v, 240)),
    ...parseTarget(input, true),
    strategy,
    // A card can contain a manual line break. It is still one shot.
    script: script.map((v) => stringField(v, 180, true).trim().replace(/\s+/gu, ' ')),
    instructions: stringField(input.instructions, 1200).trim(),
    sku: phrase(input.sku, 96, false),
    language,
    images,
    assetIds,
    ...parseVideoPreset(input),
  }
}

function short(text, max) {
  if (text.length <= max) return text
  const head = text.slice(0, max - 1).replace(/[\ud800-\udbff]$/, '')
  const space = head.lastIndexOf(' ')
  return (space > max / 2 ? head.slice(0, space) : head) + '…'
}

function focus(input) {
  // Highlight a supplied feature mentioned in the brief. Never infer facts from it.
  const hint = input.instructions.toLowerCase()
  const index =
    /(?:lead with|focus on|emphasi[sz]e|突出|主打|强调)\s*(?:feature|第)?\s*([1-8一二三四五六七八])/u.exec(
      hint,
    )?.[1]
  const rank = index ? (Number(index) || '一二三四五六七八'.indexOf(index) + 1) - 1 : -1
  const selected =
    input.features[rank] ?? input.features.find((f) => hint.includes(f.toLowerCase()))
  if (!selected) return input.features
  return [selected, ...input.features.filter((f) => f !== selected)]
}

function strategy(input) {
  const zh = input.language === 'zh'
  const [channel, enAdvice, zhAdvice] = channels[input.channel]
  const angle = angles[input.strategy][zh ? 1 : 0]
  const lead = short(focus(input)[0], 116)
  return [
    [input.market, channel, angle].join(' · '),
    zh
      ? '用 ' + input.name + ' 的特写展示「' + lead + '」。'
      : 'Show “' + lead + '” in a close-up of ' + input.name + '.',
    zh ? zhAdvice : enAdvice,
  ].join('\n')
}

function storyboard(input) {
  const zh = input.language === 'zh'
  const [first, second, third] = focus(input)
  const opening = angles[input.strategy][zh ? 1 : 0]
  const [, enAdvice, zhAdvice] = channels[input.channel]
  const ending =
    input.channel === 'amazon'
      ? zh
        ? '展示所选款式的全貌'
        : 'Show the full selected variant'
      : zh
        ? '回到商品全景'
        : 'Return to a clear product shot'
  return [
    opening + ' · ' + input.name,
    (zh ? '近景' : 'Close-up') + ' · ' + first,
    second ? (zh ? '使用场景' : 'In use') + ' · ' + second : zh ? zhAdvice : enAdvice,
    ending + ' · ' + (third || input.name),
  ]
    .map((line) => short(line, 180))
    .join('\n')
}

function handoff(input, runId) {
  const target = [input.market, channels[input.channel][0], input.sku || input.name].join(' · ')
  const id = runId.slice(0, 8).toUpperCase()
  const preset = input.videoModel
    ? [[videoPresets.get(input.videoModel).name, input.resolution, input.seconds + 's'].join(' · ')]
    : []
  return input.language === 'zh'
    ? [
        '测试回执 #' + id,
        target,
        ...preset,
        '已校验 4 条分镜和图片编号（' + input.images + ' 张）。未提交渲染。',
      ].join('\n')
    : [
        'Test receipt #' + id,
        target,
        ...preset,
        'Checked 4 shots and photo references (' + input.images + '). No render submitted.',
      ].join('\n')
}

// Handlers run locally and synchronously inside a short transaction. A real
// external renderer would need a durable outbox and separate settlement.
/** @type {Record<ToolKey, {cost:number, execute:(input:ToolInput,id:string)=>string}>} */
export const handlers = {
  strategy: { cost: 2, execute: strategy },
  storyboard: { cost: 5, execute: storyboard },
  video: { cost: 20, execute: handoff },
}
export const catalog = Object.entries(handlers).map(([key, { cost }]) => ({ key, cost }))
