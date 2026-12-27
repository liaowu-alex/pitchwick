import { readRecord } from './markets.ts'
import {
  directions,
  motions,
  type Asset,
  type Cut,
  type Lang,
  type Project,
  type Shot,
} from './types.ts'

const MiB = 1024 * 1024
const MAX_IMAGE_BYTES = 4 * MiB
const MAX_ASSETS = 8
const STORE = 'projects'

function check(condition: unknown, field: string): asserts condition {
  if (!condition) throw new TypeError(`Invalid project field: ${field}`)
}

function record(value: unknown, field: string) {
  check(value && typeof value === 'object' && !Array.isArray(value), field)
  return value as Record<string, unknown>
}

function text(value: unknown, max: number, field: string) {
  check(typeof value === 'string' && value.length <= max && !value.includes('\0'), field)
  return value
}

function id(value: unknown) {
  check(typeof value === 'string' && /^[A-Za-z0-9_.:-]{1,128}$/.test(value), 'id')
  check(!['__proto__', 'prototype', 'constructor'].includes(value), 'id')
  return value
}

function choice<T extends string>(value: unknown, options: readonly T[], field: string): T {
  check(typeof value === 'string' && options.includes(value as T), field)
  return value as T
}

function unique(items: { id: string }[], field: string) {
  const ids = new Set(items.map((item) => item.id))
  check(ids.size === items.length, field)
  return ids
}

// A project is self-contained. Never resolve a URL supplied in an imported file.
function asset(input: unknown): Asset {
  const a = record(input, 'asset')
  const src = a.src
  const fields = { id: id(a.id), name: text(a.name, 512, 'asset.name') }
  if (src === '/demo/collection.png') {
    check(
      typeof a.panel === 'number' && Number.isInteger(a.panel) && a.panel >= 0 && a.panel < 8,
      'asset.panel',
    )
    return { ...fields, src, panel: a.panel }
  }
  if (src === '/demo/fizz.png') {
    check(a.panel === 0 || a.panel === 1 || a.panel === 2, 'asset.panel')
    return { ...fields, src, panel: a.panel }
  }

  check(typeof src === 'string' && a.panel === undefined, 'asset.src')
  const header = /^data:image\/(jpeg|png|webp);base64,/.exec(src)
  check(header, 'asset.type')
  const b64 = src.slice(header[0].length)
  const padding = b64.endsWith('==') ? 2 : b64.endsWith('=') ? 1 : 0
  const bytes = 3 * (b64.length / 4) - padding
  check(bytes >= 16 && bytes <= MAX_IMAGE_BYTES && b64.length % 4 === 0, 'asset.size')
  check(!/[^A-Za-z0-9+/]/.test(b64.slice(0, b64.length - padding)), 'asset.base64')
  const prefix = atob(b64.slice(0, 24))
  const signature = {
    jpeg: prefix.startsWith('\xff\xd8\xff'),
    png: prefix.startsWith('\x89PNG\r\n\x1a\n') && prefix.slice(12, 16) === 'IHDR',
    webp: prefix.startsWith('RIFF') && prefix.slice(8, 15) === 'WEBPVP8',
  }
  check(signature[header[1] as keyof typeof signature], 'asset.signature')
  return { ...fields, src }
}

function cut(input: unknown, assets: Set<string>): Cut {
  const c = record(input, 'cut')
  check(Array.isArray(c.shots) && c.shots.length === 4, 'shots')
  const shots = c.shots.map((input): Shot => {
    const shot = record(input, 'shot')
    const { seconds, locked } = shot
    check(
      typeof seconds === 'number' && seconds >= 1 && seconds <= 8 && Number.isInteger(2 * seconds),
      'seconds',
    )
    check(typeof locked === 'boolean', 'locked')
    const assetId = id(shot.assetId)
    check(assets.has(assetId), 'assetId')
    return {
      id: id(shot.id),
      assetId,
      seconds,
      locked,
      ...(shot.fit === true ? { fit: true } : {}),
      title: text(shot.title, 44, 'title'),
      subtitle: text(shot.subtitle, 80, 'subtitle'),
      motion: choice(shot.motion, motions, 'motion'),
    }
  })
  unique(shots, 'shot.id')
  return {
    id: choice(c.id, directions, 'cut.id'),
    style: choice(c.style, ['bold', 'minimal', 'editorial'], 'style'),
    ...(c.layout === 'product' ? { layout: 'product' as const } : {}),
    shots,
  }
}

// Rebuild the object rather than letting arbitrary fields reach renderers or storage.
function project(input: unknown): Project {
  const p = record(input, 'project')
  const b = record(p.brief, 'brief')
  check(Array.isArray(p.assets) && p.assets.length >= 1 && p.assets.length <= MAX_ASSETS, 'assets')
  // At most 8 full-size embedded images, 32 MiB of decoded file bytes in total.
  const assets = p.assets.map(asset)
  const assetIds = unique(assets, 'asset.id')
  check(Array.isArray(p.cuts) && p.cuts.length === directions.length, 'cuts')
  const cuts = p.cuts.map((item) => cut(item, assetIds))
  unique(cuts, 'cut.id')
  const updated = p.updated
  check(
    typeof updated === 'number' && Number.isInteger(updated) && updated >= 0 && updated <= 8.64e15,
    'updated',
  )
  return {
    id: id(p.id),
    ...(p.distribution !== undefined ? { distribution: readRecord(p.distribution) } : {}),
    label: text(p.label, 512, 'label'),
    assets,
    cuts,
    updated,
    active: choice(p.active, directions, 'active'),
    ratio: choice(p.ratio, ['9:16', '1:1', '16:9'], 'ratio'),
    brief: {
      name: text(b.name, 44, 'brief.name'),
      audience: text(b.audience, 80, 'brief.audience'),
      selling: text(b.selling, 240, 'brief.selling'),
      cta: text(b.cta, 44, 'brief.cta'),
      locale: choice(b.locale, ['zh', 'en', 'ja', 'es'], 'brief.locale'),
    },
  }
}

export function parseProject(json: string): Project {
  check(typeof json === 'string' && json.length <= 48 * MiB, 'size')
  return project(JSON.parse(json))
}

// Keep pre-login projects in their original database. Each operation captures
// its own account so an in-flight save cannot follow a later sign-in.
export function projectKeys(accountId?: string) {
  if (accountId !== undefined && !/^[0-9a-f]{64}$/.test(accountId)) throw Error('Invalid account')
  const suffix = accountId ? '-' + accountId : ''
  return { db: 'pitchwick-studio' + suffix, active: 'pitchwick-active' + suffix }
}

function database(accountId?: string): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(projectKeys(accountId).db, 1)
    request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: 'id' })
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

// Resolve after transaction commit, since a successful put can still hit a quota error.
async function transact<T>(
  mode: IDBTransactionMode,
  run: (store: IDBObjectStore) => IDBRequest<T>,
  accountId?: string,
): Promise<T> {
  const db = await database(accountId)
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(STORE, mode)
      const result = run(tx.objectStore(STORE))
      tx.oncomplete = () => resolve(result.result)
      tx.onabort = () => reject(tx.error ?? new Error('Project storage transaction aborted'))
    })
  } finally {
    db.close()
  }
}

export async function listProjects(accountId?: string): Promise<Project[]> {
  const projects = await transact<Project[]>('readonly', (store) => store.getAll(), accountId)
  return projects.sort((a, b) => b.updated - a.updated)
}

export async function saveProject(p: Project, accountId?: string): Promise<void> {
  const snapshot = project(p)
  await transact('readwrite', (store) => store.put(snapshot), accountId)
}

export async function removeProject(key: string, accountId?: string): Promise<void> {
  await transact('readwrite', (store) => store.delete(key), accountId)
}

function timestamp(ms: number) {
  const two = (v: number) => String(Math.floor(v) % 60).padStart(2, '0')
  return `${two(ms / 3600000)}:${two(ms / 60000)}:${two(ms / 1000)},${String(ms % 1000).padStart(3, '0')}`
}

export function makeSrt(cut: Cut): string {
  const cues: string[] = []
  let elapsed = 0
  for (const shot of cut.shots) {
    const start = elapsed
    elapsed += Math.round(shot.seconds * 1000)
    const lines = [shot.title, shot.subtitle]
      .map((t) => t.replace(/[\r\n]+/g, ' ').trim())
      .filter(Boolean)
    if (lines.length) {
      cues.push(
        `${cues.length + 1}\r\n${timestamp(start)} --> ${timestamp(elapsed)}\r\n${lines.join('\r\n')}`,
      )
    }
  }
  return cues.length ? cues.join('\r\n\r\n') + '\r\n\r\n' : ''
}

export function download(blob: Blob, name: string): void {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = name.replace(/[\\/:*?"<>|]/g, '_')
  document.body.appendChild(link)
  try {
    link.click()
  } finally {
    link.remove()
    setTimeout(() => URL.revokeObjectURL(link.href), 30_000)
  }
}

// Preferences are optional. A blocked storage getter can itself throw SecurityError.
export function getPreference(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

export function setPreference(key: string, value: string) {
  try {
    localStorage.setItem(key, value)
  } catch {
    // Keep the editor and manual backup available in memory.
  }
}

// Keep a shared studio link in sync with manual choices without rewriting other URLs.
export function syncEntryOption(key: 'lang' | 'mode', value: string) {
  if (!globalThis.location || !/^https?:$/.test(location.protocol)) return
  const url = new URL(location.href)
  if ((key === 'lang' && !url.searchParams.has(key)) || url.searchParams.get(key) === value) return
  url.searchParams.set(key, value)
  history.replaceState(history.state, '', url)
}

// Older builds wrote pitchwick-lang on every mount, even when no language was chosen.
const interfaceKey = 'pitchwick-interface-language'
export function interfaceLanguage(search = globalThis.location?.search ?? ''): Lang {
  const choice = new URLSearchParams(search).get('lang')
  if (choice === 'en' || choice === 'zh') return choice
  return getPreference(interfaceKey) === 'zh' ? 'zh' : 'en'
}

export function rememberInterfaceLanguage(lang: Lang) {
  setPreference(interfaceKey, lang)
  syncEntryOption('lang', lang)
}

export function projectRows(active: Project, saved: Project[]): Project[] {
  return [active, ...saved.filter((row) => row.id !== active.id)]
}
