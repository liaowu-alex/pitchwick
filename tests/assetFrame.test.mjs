import assert from 'node:assert/strict'
import test from 'node:test'
import { assetFrame } from '../src/assetFrame.ts'
import { draw, paintImage } from '../src/render.ts'

const collection = '/demo/collection.png'
const fizz = '/demo/fizz.png'
const img = { naturalWidth: 1448, naturalHeight: 1086 }

test('ordinary photos keep every pixel and FIZZ keeps its original triptych crop', () => {
  assert.deepEqual(assetFrame({ src: 'data:image/jpeg;base64,abc' }, 1200, 800), {
    sx: 0,
    sy: 0,
    sw: 1200,
    sh: 800,
  })
  for (const panel of [0, 1, 2]) {
    assert.deepEqual(assetFrame({ src: fizz, panel }, 1672, 941), {
      sx: (panel * 1672) / 3 + 2.5,
      sy: 0,
      sw: 1672 / 3 - 5,
      sh: 941,
    })
  }
})

test('each campaign photo and close-up occupies the matching column in separate rows', () => {
  for (let panel = 0; panel < 8; panel++) {
    assert.deepEqual(assetFrame({ src: collection, panel }, 1448, 1086), {
      sx: 362 * (panel % 4) + 1,
      sy: panel < 4 ? 1 : 544,
      sw: 360,
      sh: 541,
    })
  }
})

test('invalid sheet coordinates and undecoded images cannot generate out-of-bounds crops', () => {
  for (const panel of [-1, 1.5, 8, NaN, '1', null]) {
    assert.throws(() => assetFrame({ src: collection, panel }, 1448, 1086), RangeError)
  }
  assert.throws(() => assetFrame({ src: fizz, panel: 3 }, 1672, 941), RangeError)
  assert.throws(() => assetFrame({ src: 'photo', panel: 0 }, 300, 200), RangeError)
  for (const [w, h] of [
    [0, 300],
    [1200, -1],
    [4, 4],
    [NaN, 50],
    [200, Infinity],
  ]) {
    assert.throws(() => assetFrame({ src: collection, panel: 0 }, w, h), RangeError)
  }
})

test('cover motion, fit foreground and blur stay inside the same lower-row panel', () => {
  const calls = []
  const context = {
    save() {},
    restore() {},
    translate() {},
    scale() {},
    drawImage(_image, ...args) {
      calls.push(args.slice(0, 4))
    },
  }
  const source = { img, a: { src: collection, panel: 7 } }
  const sources = new Map([['lamp', source]])
  for (const [width, height] of [
    [180, 200],
    [540, 960],
    [1920, 1080],
    [1080, 1080],
  ]) {
    for (const motion of ['still', 'left', 'right', 'push', 'pull']) {
      for (const phase of [0, 0.5, 1]) {
        paintImage(context, source, width, height, motion, phase)
        const shot = { assetId: 'lamp', title: '', subtitle: '', fit: true, seconds: 1, motion }
        draw({ width, height, getContext: () => context }, { shots: [shot] }, phase, sources)
        assert.equal(calls.length, 3)
        assert.deepEqual(calls[2], [1087, 544, 360, 541])
        for (const [x, y, w, h] of calls) {
          assert.ok(x >= 1087 - 1e-8 && y >= 544 - 1e-8)
          assert.ok(w > 0 && h > 0 && x + w <= 1447 + 1e-8 && y + h <= 1085 + 1e-8)
        }
        calls.length = 0
      }
    }
  }
})
