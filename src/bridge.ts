import type { Cut, Motion, Project, Shot } from './types.ts'

type Fields = Record<string, unknown>

function check(condition: unknown, field: string): asserts condition {
  if (!condition) throw new TypeError(`Invalid storyboard field: ${field}`)
}

function fields(value: unknown, allowed: string[], path: string): Fields {
  check(value && typeof value === 'object' && !Array.isArray(value), path)
  check(
    Object.keys(value).every((key) => allowed.includes(key)),
    path,
  )
  return value as Fields
}

function plain(value: unknown, max: number, path: string) {
  check(typeof value === 'string' && value.length <= max, path)
  check(
    !/[\0-\x08\x0b\x0c\x0e-\x1f]|\w+:\/\/|\b(?:data|javascript|mailto|blob):|www\./i.test(value),
    path,
  )
  return value
}

const camera: [Motion, RegExp][] = [
  ['push', /^(?:推进|推近|推镜|推入|放大|push(?: in)?|zoom in|dolly in)$/],
  ['pull', /^(?:拉出|拉远|拉镜|后拉|缩小|pull(?: back| out)?|zoom out|dolly out)$/],
  ['left', /^(?:向?左(?:移|平移|横移|摇)|(?:pan |move |slide |track )?left)$/],
  ['right', /^(?:向?右(?:移|平移|横移|摇)|(?:pan |move |slide |track )?right)$/],
  ['still', /^(?:定格|静止|固定|静态|不动|still|static|fixed|locked off)$/],
]

function movement(value: unknown, path: string): Motion {
  const key = plain(value, 64, path)
    .toLowerCase()
    .trim()
    .replace(/[-\s]+/g, ' ')
    .replace(/^(?:slow |slowly |gentle |缓慢|慢速|轻微|镜头)/, '')
    .replace(/镜头$/, '')
  const match = camera.find(([, pattern]) => pattern.test(key))
  check(match, path)
  return match[0]
}

function timing(value: unknown, start: number, path: string) {
  const match =
    /^\s*(\d{1,2}(?:\.[05])?)\s*(?:s|秒)?\s*[-–—~～至]\s*(\d{1,2}(?:\.[05])?)\s*(?:s|秒)?\s*$/i.exec(
      plain(value, 48, path),
    )
  check(match && Number(match[1]) === start, path)
  const seconds = Number(match[2]) - start
  check(seconds >= 1 && seconds <= 8 && Number.isInteger(seconds * 2), path)
  return seconds
}

function parseShot(input: unknown, index: number, start: number, p: Project, path: string) {
  const x = fields(
    input,
    ['shot_number', 'shot_type', 'time_range', 'camera_movement', 'visual_description', 'dialogue'],
    path,
  )
  check(x.shot_number === undefined || x.shot_number === index + 1, path + '.shot_number')
  const visual = plain(x.visual_description, 512, path + '.visual_description')
  const ref = /@(?:商品|图|product)([1-9]\d*)(?![\w]|\.\d)/i.exec(visual)
  const description = ref ? visual.replace(ref[0], '').trim() : visual
  const slot = ref ? Number(ref[1]) - 1 : index % p.assets.length
  check(!description.includes('@') && p.assets[slot], path + '.visual_description')
  return {
    seconds: timing(x.time_range, start, path + '.time_range'),
    assetId: p.assets[slot].id,
    motion: movement(x.camera_movement, path + '.camera_movement'),
    title: plain(x.shot_type === undefined ? description : x.shot_type, 44, path + '.shot_type'),
    subtitle: plain(x.dialogue, 80, path + '.dialogue'),
  }
}

/** Validate the entire interchange document before returning a new timeline. */
export function importBoard(text: string, p: Project): Project {
  check(
    typeof text === 'string' && text.length <= 65536 && new TextEncoder().encode(text).length <= 65536,
    'size',
  )
  let input: unknown
  try {
    input = JSON.parse(text.replace(/^\uFEFF/, ''))
  } catch {
    throw new TypeError('Invalid storyboard JSON')
  }
  const board = fields(input, ['directions', 'selected_direction_index'], 'board')
  const dirs = board.directions
  check(Array.isArray(dirs) && (dirs.length === 1 || dirs.length === 3), 'directions')
  const selected = board.selected_direction_index
  check(
    selected === undefined ||
      (typeof selected === 'number' &&
        Number.isInteger(selected) &&
        selected >= 0 &&
        selected < dirs.length),
    'selected_direction_index',
  )
  const cuts = [...p.cuts]
  dirs.forEach((value: unknown, d) => {
    const path = `directions[${d}]`
    const dir = fields(value, ['direction_number', 'name', 'shots'], path)
    check(
      dir.direction_number === undefined || dir.direction_number === d + 1,
      path + '.direction_number',
    )
    if (dir.name !== undefined) plain(dir.name, 100, path + '.name')
    check(Array.isArray(dir.shots) && dir.shots.length === 4, path + '.shots')
    const target = dirs.length === 1 ? p.cuts.findIndex((cut) => cut.id === p.active) : d
    const cut = p.cuts[target]
    check(cut?.shots.length === 4, path)
    let start = 0
    const shots = dir.shots.map((item: unknown, i: number): Shot => {
      const next = parseShot(item, i, start, p, `${path}.shots[${i}]`)
      // Validate against the source timeline even if a locked shot has a different length.
      start += next.seconds
      const old = cut.shots[i]
      return old.locked ? old : { ...old, ...next }
    })
    cuts[target] = { ...cut, shots }
  })
  return {
    ...p,
    cuts,
    active: dirs.length === 3 && selected !== undefined ? cuts[selected].id : p.active,
  }
}

function direction(cut: Cut, index: number, p: Project) {
  let elapsed = 0
  const shots = cut.shots.map((shot, i) => {
    const slot = p.assets.findIndex((a) => a.id === shot.assetId)
    check(slot >= 0, 'asset')
    const start = elapsed
    elapsed += shot.seconds
    return {
      shot_number: i + 1,
      time_range: `${start}–${elapsed}s`,
      camera_movement: shot.motion,
      visual_description: `@product${slot + 1}`,
      shot_type: plain(shot.title, 44, 'shot_type'),
      dialogue: plain(shot.subtitle, 80, 'dialogue'),
    }
  })
  return { direction_number: index + 1, name: `Direction ${index + 1}`, shots }
}

/** A portable shot list contains only edit decisions and positional references. */
export function exportBoard(p: Project): object {
  return {
    selected_direction_index: p.cuts.findIndex((cut) => cut.id === p.active),
    directions: p.cuts.map((cut, i) => direction(cut, i, p)),
  }
}
