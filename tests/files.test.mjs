import assert from 'node:assert/strict'
import test from 'node:test'
import {
  getPreference,
  setPreference,
  interfaceLanguage,
  rememberInterfaceLanguage,
  projectRows,
  makeSrt,
  parseProject,
  saveProject,
} from '../src/files.ts'

const png =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMBAHpRxuMAAAAASUVORK5CYII='

test('English is the initial UI language, including for old automatic Chinese defaults', () => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  const prefs = new Map()
  try {
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: {
        getItem: (key) => prefs.get(key) ?? null,
        setItem: (key, value) => prefs.set(key, value),
      },
    })
    assert.equal(interfaceLanguage(), 'en')
    assert.equal(prefs.size, 0)
    setPreference('pitchwick-lang', 'zh')
    setPreference('pitchwick-active', 'saved-project')
    assert.equal(interfaceLanguage(), 'en')
    rememberInterfaceLanguage('zh')
    assert.equal(interfaceLanguage(), 'zh')
    assert.equal(interfaceLanguage('?mode=cards&lang=en'), 'en')
    assert.equal(interfaceLanguage('?lang=invalid'), 'zh')
    assert.equal(interfaceLanguage(), 'zh')
    rememberInterfaceLanguage('en')
    assert.equal(interfaceLanguage('?lang=zh&mode=auto'), 'zh')
    assert.equal(interfaceLanguage(), 'en')
    assert.equal(getPreference('pitchwick-active'), 'saved-project')
  } finally {
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous)
    else delete globalThis.localStorage
  }
})

function fixture() {
  return {
    id: 'project-1',
    label: '血橙气泡水',
    active: 'detail',
    updated: 1729000000000,
    ratio: '9:16',
    brief: { name: '橙子', audience: '', selling: '清爽', cta: '', locale: 'zh' },
    assets: [
      { id: 'a', name: '橙', src: '/demo/fizz.png', panel: 0 },
      { id: 'b', name: '', src: png },
    ],
    cuts: ['hook', 'detail', 'ritual'].map((id) => ({
      id,
      style: 'bold',
      shots: [1.5, 2, 2.5, 1].map((seconds, index) => ({
        id: 's' + index,
        assetId: index % 2 ? 'a' : 'b',
        title: '',
        subtitle: '',
        motion: 'left',
        seconds,
        locked: false,
      })),
    })),
  }
}

function roundTrip(change) {
  const p = fixture()
  change?.(p)
  return parseProject(JSON.stringify(p))
}

test('project import preserves valid Unicode, empty copy and per-cut shot IDs, filtering extra fields', () => {
  assert.deepEqual(
    roundTrip((p) => {
      p.debug = 'drop'
      p.brief.apiKey = 'drop'
      p.assets[0].url = 'drop'
      p.cuts[0].shots[0].html = 'drop'
      Object.defineProperty(p, '__proto__', { enumerable: true, value: { unsafe: true } })
    }),
    fixture(),
  )
})

test('project import enforces cardinality, aliases, timing and copy limits', () => {
  for (const change of [
    (p) => {
      p.updated = -1
    },
    (p) => {
      p.id = '__proto__'
    },
    (p) => {
      p.brief.locale = 'jp'
    },
    (p) => {
      p.brief.name = 'n'.repeat(45)
    },
    (p) => {
      p.brief.audience = 'a'.repeat(81)
    },
    (p) => {
      p.brief.cta = 'c'.repeat(45)
    },
    (p) => {
      p.brief.selling = 's'.repeat(241)
    },
    (p) => {
      p.active = 'other'
    },
    (p) => {
      p.ratio = '1:2'
    },
    (p) => {
      p.cuts.pop()
    },
    (p) => {
      p.cuts[1].id = 'hook'
    },
    (p) => {
      p.cuts[0].style = 'bright'
    },
    (p) => {
      p.cuts[1].shots.pop()
    },
    (p) => {
      p.assets = []
    },
    (p) => {
      p.assets = Array.from({ length: 9 }, (_, i) => ({ ...p.assets[0], id: String(i) }))
    },
    (p) => {
      p.assets[1].id = 'a'
    },
    (p) => {
      p.cuts[1].shots[0].id = 's1'
    },
  ])
    assert.throws(() => roundTrip(change), TypeError)

  for (const invalid of [
    { title: 'b'.repeat(45) },
    { subtitle: 'b'.repeat(81) },
    { motion: 'zoom' },
    { locked: 'true' },
    { seconds: 0.5 },
    { seconds: 1.1 },
    { seconds: 8.5 },
    { seconds: '3' },
    { assetId: 'lost' },
  ]) {
    const p = fixture()
    Object.assign(p.cuts[0].shots[0], invalid)
    assert.throws(() => parseProject(JSON.stringify(p)), TypeError)
  }
})

test('assets must be known panels or bounded inline raster files, never remote URLs or scripts', () => {
  for (const src of [
    'https://example.org/x.png',
    'blob:foo',
    'javascript:alert(1)',
    '/demo/fizz.png',
    'data:image/svg+xml;base64,PHN2Zz4=',
    'data:image/png;base64,' + 'a'.repeat(64),
    png.replace('png', 'webp'),
    png + '$$$$',
    png.replace('CAAA', 'CA=A'),
    'data:image/png;base64,' + Buffer.alloc(4 * 1024 * 1024 + 1).toString('base64'),
  ])
    assert.throws(
      () =>
        roundTrip((p) => {
          p.assets[1].src = src
        }),
      TypeError,
    )
  assert.throws(
    () =>
      roundTrip((p) => {
        p.assets[0].panel = 3
      }),
    TypeError,
  )
  assert.throws(
    () =>
      roundTrip((p) => {
        p.assets[1].panel = 1
      }),
    TypeError,
  )
  assert.throws(() => parseProject(' '.repeat(48 * 1024 * 1024 + 1)), TypeError)
})

test('reject invalid snapshots before touching storage', async () => {
  await assert.rejects(saveProject({ ...fixture(), assets: [] }), TypeError)
})

test('subtitle cues preserve gaps and half-second boundaries without emitting blank blocks', () => {
  const cut = fixture().cuts[0]
  assert.equal(makeSrt(cut), '')
  Object.assign(cut.shots[0], { title: '新品', subtitle: '夏日\n\n特调' })
  cut.shots[2].subtitle = 'Try it'
  cut.shots[3].title = '再见'
  assert.equal(
    makeSrt(cut),
    [
      '1',
      '00:00:00,000 --> 00:00:01,500',
      '新品',
      '夏日 特调',
      '',
      '2',
      '00:00:03,500 --> 00:00:06,000',
      'Try it',
      '',
      '3',
      '00:00:06,000 --> 00:00:07,000',
      '再见',
      '',
      '',
    ].join('\r\n'),
  )
})

test('unavailable storage preferences do not prevent memory editing or backup', () => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  try {
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      get() {
        throw new DOMException('Blocked', 'SecurityError')
      },
    })
    assert.equal(getPreference('pitchwick-lang'), null)
    assert.equal(interfaceLanguage(), 'en')
    assert.doesNotThrow(() => rememberInterfaceLanguage('zh'))
    assert.doesNotThrow(() => setPreference('pitchwick-active', 'test'))
    assert.equal(parseProject(JSON.stringify(fixture())).id, 'project-1')
  } finally {
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous)
    else delete globalThis.localStorage
  }
})

test('the project list always uses the most recent in-memory edit for the active row', () => {
  const saved = fixture()
  const edited = { ...saved, label: 'Current changes' }
  const other = { ...saved, id: 'other' }
  assert.deepEqual(projectRows(edited, [other, saved]), [edited, other])
  assert.deepEqual(projectRows(edited, []), [edited])
})
