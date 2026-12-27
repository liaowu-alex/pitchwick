import { campaigns } from './campaigns.ts'
import { demoAssets, outlets } from './markets.ts'
import { videoSpec } from './studioModels.ts'
import { scripted, valid, type SessionData } from './studioData.ts'
import type { Lang } from './types.ts'
import type { Strategy } from './adPlan.ts'

// Preview is a view only. The editable session never inherits the example implicitly.
export function previewBrief(d: SessionData): SessionData | undefined {
  if (
    d.stage ||
    d.name ||
    d.features ||
    d.photos.length ||
    d.listing ||
    d.turns.length ||
    d.link ||
    d.script.length
  )
    return
  const sample = campaigns.fizz[d.market]
  return {
    ...d,
    name: sample.name,
    features: sample.features.join('\n'),
    sample: 'fizz',
    sku: 'fizz',
    photos: demoAssets('fizz'),
  }
}

export function canOpenStep(d: SessionData, i: number) {
  if (i === 0) return true
  if (d.link.trim() || !valid(d)) return false
  if (i === 1) return true
  if (i === 2) return !d.changed && (d.script.length === 4 || d.stage === 1)
  return i === 3 && scripted(d)
}

const flow: Record<Strategy, [string[], string[]]> = {
  pitch: [
    ['Product reveal', 'Lead benefit', 'Key detail', 'Call to action'],
    ['商品亮相', '核心卖点', '细节展示', '行动引导'],
  ],
  demo: [
    ['Full view', 'Show how', 'Close-up', 'Call to action'],
    ['展示全貌', '使用演示', '细节特写', '行动引导'],
  ],
  ugc: [
    ['Introduction', 'Walkthrough', 'Close-up', 'Call to action'],
    ['开场介绍', '使用讲解', '细节特写', '行动引导'],
  ],
  problem: [
    ['Question', 'Solution', 'Key detail', 'Call to action'],
    ['提出问题', '解决方案', '细节展示', '行动引导'],
  ],
  story: [
    ['Set the scene', 'Reveal', 'In context', 'Call to action'],
    ['场景铺垫', '引出商品', '场景展示', '行动引导'],
  ],
  before: [
    ['First look', 'Reveal', 'Close-up', 'Call to action'],
    ['第一印象', '引出商品', '细节特写', '行动引导'],
  ],
  reaction: [
    ['First reaction', 'Reveal', 'Key detail', 'Call to action'],
    ['第一反应', '引出商品', '细节展示', '行动引导'],
  ],
  drama: [
    ['Dialogue', 'Reply', 'Key detail', 'Call to action'],
    ['对白开场', '引出商品', '细节展示', '行动引导'],
  ],
}

// Suggested shot timing follows channel pacing and the selected video preset.
export function shotFlow(d: SessionData, lang: Lang) {
  const weights: readonly number[] = outlets[d.channel].times
  const total = weights.reduce((a, b) => a + b, 0)
  const duration = videoSpec(d).seconds
  let elapsed = 0
  let end = 0
  return weights.map((weight, i) => {
    const start = end
    elapsed += weight
    end = Math.round((elapsed * duration * 10) / total) / 10
    return { start, end, title: flow[d.strategy][lang === 'zh' ? 1 : 0][i] }
  })
}
