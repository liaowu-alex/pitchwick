import assert from 'node:assert/strict'
import test from 'node:test'
import { exportVideo } from '../src/exportVideo.ts'

// Exercise the real muxer with synthetic packets. Playback requires a browser integration test.
function harness(t, mode = 'ok') {
  const controller = new AbortController()
  const frames = [],
    draws = [],
    progress = []
  const canvas = {}
  let encoder
  class Frame {
    constructor(source, init) {
      assert.equal(source, canvas)
      Object.assign(this, init)
      frames.push(this)
    }
    close() {
      this.closed = true
    }
  }
  class Chunk {
    byteLength = 5
    copyTo(dest) {
      dest.set([0, 0, 0, 1, 0x65])
    }
  }
  class Encoder extends EventTarget {
    static async isConfigSupported() {
      return { supported: mode !== 'unsupported' }
    }
    encodeQueueSize = 0
    pending = []
    constructor(callbacks) {
      super()
      this.callbacks = callbacks
      encoder = this
    }
    configure(config) {
      this.config = config
      this.state = 'configured'
    }
    close() {
      this.state = 'closed'
    }
    async flush() {
      await Promise.all(this.pending)
    }
    encode(frame, { keyFrame }) {
      if (mode === 'throw') throw new Error('encode failed')
      assert.ok(++this.encodeQueueSize <= 4)
      this.pending.push(
        new Promise((resolve) =>
          setImmediate(() => {
            if (mode === 'abort') controller.abort()
            if (mode === 'fail') this.callbacks.error(new Error('codec unavailable'))
            if (this.state !== 'closed') {
              const chunk = Object.assign(new Chunk(), frame, { type: keyFrame ? 'key' : 'delta' })
              this.callbacks.output(chunk, {
                decoderConfig: { description: new Uint8Array([1, 66, 224, 40]) },
              })
              this.encodeQueueSize--
              this.dispatchEvent(new Event('dequeue'))
            }
            resolve()
          }),
        ),
      )
    }
  }
  const api = {
    VideoFrame: Frame,
    VideoEncoder: Encoder,
    EncodedVideoChunk: Chunk,
    document: { createElement: () => canvas },
  }
  for (const [name, value] of Object.entries(api)) {
    const before = Object.getOwnPropertyDescriptor(globalThis, name)
    Object.defineProperty(globalThis, name, { value, configurable: true })
    t.after(() => {
      if (before) Object.defineProperty(globalThis, name, before)
      else delete globalThis[name]
    })
  }
  const run = (overrides = {}) =>
    exportVideo({
      width: 1080,
      height: 1920,
      duration: 1,
      signal: controller.signal,
      draw: (_, time) => draws.push(time),
      onProgress: (n) => progress.push(n),
      ...overrides,
    })
  function assertReleased() {
    assert.equal(encoder.state, 'closed')
    assert.ok(frames.every((f) => f.closed))
    assert.equal(canvas.width, 0)
  }
  return { run, frames, draws, progress, assertReleased }
}

test('24 frames cover one exact second, including encoder backpressure', async (t) => {
  const { run, frames, draws, progress, assertReleased } = harness(t)
  const result = await run()
  assert.equal(result.type, 'video/mp4')
  assert.equal(await result.slice(4, 8).text(), 'ftyp')
  assert.equal(frames.length, 24)
  for (const [i, frame] of frames.entries()) {
    assert.equal(draws[i], i / 24)
    assert.equal(frame.timestamp, Math.round((i * 1e6) / 24))
    assert.equal(frame.timestamp + frame.duration, Math.round(((i + 1) * 1e6) / 24))
  }
  assert.equal(progress[0], 0)
  assert.equal(progress.at(-1), 1)
  assertReleased()
})

test('invalid settings and unsupported encoders fail before drawing', async (t) => {
  const { run, draws } = harness(t, 'unsupported')
  await assert.rejects(run({ width: 801 }), RangeError)
  await assert.rejects(run({ duration: 0 }), RangeError)
  await assert.rejects(run(), TypeError)
  assert.equal(draws.length, 0)
})

for (const [mode, reason] of [
  ['abort', { name: 'AbortError' }],
  ['throw', /encode failed/],
  ['fail', /codec unavailable/],
]) {
  test(`export releases frames and encoder on ${mode}`, async (t) => {
    const { run, assertReleased, progress } = harness(t, mode)
    await assert.rejects(run(), reason)
    assert.ok(!progress.includes(1))
    assertReleased()
  })
}
