import { directions } from './types.ts'
import type { Asset, Brief, Cut, Direction, Lang, Motion, Project, Shot, Style } from './types.ts'

export const total = (c: Cut) => c.shots.reduce((s, x) => s + x.seconds, 0)
export const at = (c: Cut, index: number) =>
  c.shots.slice(0, index).reduce((s, x) => s + x.seconds, 0)
export const locate = (c: Cut, sec: number) => {
  const t = Math.max(0, Math.min(total(c), sec))
  let start = 0
  for (const [i, s] of c.shots.entries()) {
    if (t < start + s.seconds || i === c.shots.length - 1)
      return { i, s, start, phase: (t - start) / s.seconds }
    start += s.seconds
  }
  throw Error('Empty timeline')
}
export const uid = () => crypto.randomUUID()
export const label = (id: Direction, lang: Lang) =>
  ({
    hook: ['视觉冲击', 'Visual hook'],
    detail: ['细节特写', 'Detail study'],
    ritual: ['生活场景', 'Daily ritual'],
  })[id][lang === 'zh' ? 0 : 1]
export const names = (id: Direction, lang: Lang) =>
  ({
    hook: ['开场抓人，快速切换卖点', 'Lead with a striking shot'],
    detail: ['先看质感，再看全貌', 'From texture to full reveal'],
    ritual: ['从使用场景带出商品', 'Place the product in context'],
  })[id][lang === 'zh' ? 0 : 1]
export const sceneName = (i: number, lang: Lang) =>
  (lang === 'zh'
    ? ['开场', '卖点', '场景', '行动引导']
    : ['Opening', 'Benefit', 'Context', 'Call to action'])[i]
export const styleNames: Style[] = ['bold', 'minimal', 'editorial']
export const presetAssets = (): Asset[] =>
  ['Splash', 'Ice', 'Sunset'].map((name, panel) => ({
    name,
    id: 'fizz' + panel,
    panel,
    src: '/demo/fizz.png',
  }))
export function sampleBrief(locale: Lang): Brief {
  return locale === 'zh'
    ? {
        locale,
        name: 'FIZZ 血橙气泡水',
        audience: '午后想来点清爽的人',
        selling: '明亮的血橙果香，细密的气泡，冰镇更好喝',
        cta: '来一罐 FIZZ',
      }
    : {
        locale,
        name: 'FIZZ Blood Orange',
        audience: 'For a sunny afternoon',
        selling: 'Bright blood orange, fine bubbles, best served chilled',
        cta: 'Grab a FIZZ',
      }
}
const limit = (s: string, n: number) =>
  s.length > n
    ? Array.from(s)
        .slice(0, n - 1)
        .join('')
        .slice(0, n - 1)
        .replace(/[\uD800-\uDBFF]$/, '') + '…'
    : s
const paths: { [key in Direction]: [number[], Motion[], number[]] } = {
  hook: [
    [0, 1, 2, 0],
    ['push', 'left', 'right', 'pull'],
    [3, 3, 3, 3],
  ],
  detail: [
    [1, 0, 1, 2],
    ['pull', 'push', 'right', 'still'],
    [2.5, 3.5, 3, 3],
  ],
  ritual: [
    [2, 1, 0, 2],
    ['left', 'push', 'pull', 'right'],
    [3.5, 2.5, 3, 3],
  ],
}
export function createCuts(b: Brief, assets: Asset[], prev: Cut[] = []): Cut[] {
  if (!assets.length) throw Error('At least one image is required')
  const zh = b.locale === 'zh'
  const product = b.name.trim() || (zh ? '我的产品' : 'My product')
  const values = b.selling
    .split(/[,，。;；\n]+/u)
    .map((s) => s.trim())
    .filter(Boolean)
  const feature = (idx: number) => limit(values[idx] || values[0] || product, 44)
  const audience = b.audience.trim()
  const cta =
    b.cta.trim() ||
    { zh: '了解更多', en: 'Learn more', ja: '詳しくはこちら', es: 'Más información' }[b.locale]
  const headline = (a: string, e: string) => (zh ? a : e)
  const copy: Record<Direction, string[][]> = {
    hook: [
      [product, feature(0)],
      [feature(0), feature(1)],
      [feature(2), audience],
      [cta, product],
    ],
    detail: [
      [
        feature(0),
        { zh: '细节特写', en: 'Closer look', ja: '細部を見る', es: 'De cerca' }[b.locale],
      ],
      [product, feature(1)],
      [feature(1), values[2] || audience],
      [cta, product],
    ],
    ritual: [
      [limit(audience || product, 44), product],
      [feature(2), feature(0)],
      [product, feature(1)],
      [cta, feature(0)],
    ],
  }
  const isSample =
    JSON.stringify(['name', 'audience', 'selling', 'cta'].map((k) => b[k as keyof Brief])) ===
    JSON.stringify(
      ['name', 'audience', 'selling', 'cta'].map(
        (k) => sampleBrief(zh ? 'zh' : 'en')[k as keyof Brief],
      ),
    )
  if (isSample && (zh || b.locale === 'en')) {
    copy.hook = zh
      ? [
          ['一口，夏天。', 'FIZZ  ·  血橙气泡水'],
          ['咬一口阳光', '血橙果香，撞上细密气泡'],
          ['冰镇一下', '把午后留给自己'],
          [cta, '血橙气泡水'],
        ]
      : [
          ['Sip the sun.', 'FIZZ  /  BLOOD ORANGE'],
          ['Citrus meets fizz.', 'Bright orange. Fine bubbles.'],
          ['Serve chilled.', 'An afternoon to yourself.'],
          [cta, 'BLOOD ORANGE'],
        ]
    copy.detail[0] = [headline('听，气泡在跳', 'Hear the fizz.'), feature(0)]
    copy.ritual[0] = [
      headline('午后三点', 'Three o’clock.'),
      headline('留十分钟给自己', 'Take ten minutes for yourself.'),
    ]
  }
  return directions.map((id, j) => {
    const old = prev.find((c) => c.id === id)
    const [seq, pan, sec] = paths[id]
    const shots = copy[id].map(([a, s], i): Shot => {
      const was = old?.shots[i]
      if (was?.locked && assets.some((x) => x.id === was.assetId)) return { ...was }
      const title = limit(a, 44)
      const subtitle = limit(s === title ? (product === title ? '' : product) : s, 80)
      return {
        id: was?.id ?? id + '-' + i,
        title,
        subtitle,
        seconds: was?.seconds ?? sec[i],
        assetId:
          was?.assetId && assets.some((x) => x.id === was.assetId)
            ? was.assetId
            : assets[seq[i] % assets.length].id,
        motion: was?.motion ?? pan[i],
        ...(was?.fit ? { fit: true } : {}),
        locked: false,
      }
    })
    return {
      id,
      style: old?.style ?? styleNames[j],
      shots,
      ...(old?.layout && { layout: old.layout }),
    }
  })
}
export function makeProject(brief: Brief, assets: Asset[], label = brief.name): Project {
  return {
    id: uid(),
    label,
    brief,
    assets,
    cuts: createCuts(brief, assets),
    active: 'hook',
    ratio: '9:16',
    updated: Date.now(),
  }
}
export function sample(lang: Lang) {
  return makeProject(
    sampleBrief(lang),
    presetAssets(),
    lang === 'zh' ? 'FIZZ · 夏日血橙计划' : 'FIZZ · Summer campaign',
  )
}
export function changeCut(p: Project, fn: (c: Cut) => Cut): Project {
  return { ...p, cuts: p.cuts.map((c) => (c.id === p.active ? fn(c) : c)) }
}
export function patchShot(p: Project, index: number, patch: Partial<Omit<Shot, 'id'>>): Project {
  return changeCut(p, (c) => ({
    ...c,
    shots: c.shots.map((s, i) =>
      i !== index ? s : s.locked ? { ...s, locked: patch.locked ?? true } : { ...s, ...patch },
    ),
  }))
}
export function applyCopy(c: Cut, proposed: Pick<Shot, 'id' | 'title' | 'subtitle'>[]): Cut {
  if (proposed.length !== c.shots.length) throw Error('Invalid storyboard')
  return {
    ...c,
    shots: c.shots.map((s, i) => {
      const x = proposed[i]
      if (s.locked) return s
      if (
        s.id !== x.id ||
        typeof x.title !== 'string' ||
        typeof x.subtitle !== 'string' ||
        x.title.length > 44 ||
        x.subtitle.length > 80
      )
        throw Error('Invalid shot')
      return { ...s, title: x.title, subtitle: x.subtitle }
    }),
  }
}
