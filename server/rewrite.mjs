import {
  complete,
  parseBrief,
  parseTarget,
  RequestError,
  stringField,
  targetInstructions,
} from './model.mjs'

export { modelConfig, RequestError } from './model.mjs'

// Build a small allowlisted payload. The client cannot set a model, endpoint,
// role or header. Asset contents and the project's local state stay on device.
function parseEdit(body) {
  const { brief, cut, instruction } = body ?? {}
  if (
    !['hook', 'detail', 'ritual'].includes(cut?.id) ||
    !Array.isArray(cut.shots) ||
    !cut.shots.length ||
    cut.shots.length > 4
  ) {
    throw new RequestError(400, 'Invalid brief or storyboard')
  }
  const ids = new Set()
  const shots = cut.shots.map((shot) => {
    const id = stringField(shot?.id, 128, true)
    if (
      !/^[A-Za-z0-9_.:-]+$/.test(id) ||
      ids.has(id) ||
      typeof shot.locked !== 'boolean' ||
      !Number.isFinite(shot.seconds) ||
      shot.seconds < 1 ||
      shot.seconds > 8 ||
      !Number.isInteger(shot.seconds * 2)
    ) {
      throw new RequestError(400, 'Invalid shot or duplicate ID')
    }
    ids.add(id)
    return {
      id,
      title: stringField(shot.title, 44),
      subtitle: stringField(shot.subtitle, 80),
      seconds: shot.seconds,
      locked: shot.locked,
    }
  })
  return {
    brief: parseBrief(brief),
    ...parseTarget(body),
    direction: cut.id,
    shots,
    instruction: stringField(instruction, 1500, true),
  }
}

function applyChanges(original, result) {
  if (!Array.isArray(result?.shots) || result.shots.length > original.length) throw Error()
  const changes = new Map()
  for (const patch of result.shots) {
    const shot = original.find((s) => s.id === patch?.id)
    if (!shot || changes.has(shot.id)) throw Error()
    changes.set(shot.id, patch)
  }
  return original.map(({ id, title, subtitle, locked }) => {
    const patch = changes.get(id)
    if (!locked && patch) {
      if (patch.title !== undefined) {
        title = stringField(patch.title, 44).trim()
      }
      if (patch.subtitle !== undefined) {
        subtitle = stringField(patch.subtitle, 80).trim()
      }
    }
    return { id, title, subtitle }
  })
}

export async function rewrite(config, body, signal) {
  const edit = parseEdit(body)
  if (edit.shots.every((s) => s.locked)) {
    return { shots: edit.shots.map(({ id, title, subtitle }) => ({ id, title, subtitle })) }
  }
  const system = [
    'Edit on-screen copy for a product video.',
    targetInstructions(edit),
    'Change only the exact wording or shots requested by instruction. Keep other copy verbatim.',
    'Never edit locked shots. Keep each line short enough for the shot duration.',
    'Use short natural headlines. Hard limits are 44 characters for title and 80 for subtitle. Avoid markdown.',
    'Return only a JSON object {"shots":[{"id":"existing id","title":"...","subtitle":"..."}]}.',
    'Include changed shots only, with original IDs. Omit unchanged fields.',
  ].join(' ')
  return complete(config, signal, system, edit, (result) => ({
    shots: applyChanges(edit.shots, result),
  }))
}
