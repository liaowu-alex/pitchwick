import test from 'node:test'
import assert from 'node:assert/strict'
import { productFrame } from '../src/productFrame.ts'

const title = 'Portable wireless headphones'
const subtitle = 'Soft cushions and an adjustable headband'
function render({
  width = 1920,
  index = 0,
  phase = 0,
  motion = 'still',
  photo = [1600, 1000],
  copy = [title, subtitle],
} = {}) {
  const text = []
  let image
  let depth = 0
  const g = {
    save() {
      depth++
    },
    restore() {
      depth--
    },
    scale() {},
    translate() {},
    fillRect() {},
    beginPath() {},
    moveTo() {},
    lineTo() {},
    bezierCurveTo() {},
    closePath() {},
    fill() {},
    createRadialGradient() {
      return { addColorStop() {} }
    },
    drawImage(_img, ...args) {
      image = args
    },
    measureText(line) {
      const px = Number(this.font.match(/(\d+)px/)[1])
      return { width: [...line].reduce((sum, c) => sum + px * (/[W漢]/.test(c) ? 1 : 0.57), 0) }
    },
    fillText(line, x, y) {
      text.push({
        line,
        x,
        y,
        right: x + this.measureText(line).width,
        size: Number(this.font.match(/(\d+)px/)[1]),
      })
    },
  }
  const img = { naturalWidth: photo[0], naturalHeight: photo[1] }
  productFrame(
    g,
    { img, a: { src: 'local' } },
    width,
    (width * 9) / 16,
    { motion, title: copy[0], subtitle: copy[1] },
    phase,
    index,
  )
  assert.equal(depth, 0)
  return { image, text }
}

test('all shots and camera motions preserve the complete photo and a separate text column', () => {
  for (const index of [0, 1, 2, 3]) {
    for (const photo of [
      [1500, 1500],
      [2400, 880],
      [700, 1500],
    ]) {
      for (const motion of ['left', 'right', 'push', 'pull', 'still']) {
        for (const phase of [0, 0.5, 1]) {
          const copy = ['W'.repeat(44), '漢'.repeat(80)]
          const { image, text } = render({ index, photo, phase, motion, copy })
          const [sx, sy, sw, sh, x, y, w, h] = image
          assert.deepEqual([sx, sy, sw, sh], [0, 0, ...photo])
          assert.ok(x >= 0 && y >= 0 && x + w <= 1920 && y + h <= 1080)
          assert.ok(Math.abs(w / h - sw / sh) < 1e-9)
          assert.equal(text.map((r) => r.line).join(''), copy.join(''))
          assert.ok(
            text.every(
              (r) => r.x >= 0 && r.right <= 1920 && r.y - r.size > 0 && r.y + r.size * 0.25 < 1080,
            ),
          )
          assert.ok(text.every((r) => r.right < x || r.x > x + w))
        }
      }
    }
  }
})

test('preview and MP4 use the same framing, ordinary words survive wrapping and hidden text re-centers the image', () => {
  assert.deepEqual(render({ width: 960 }), render({ width: 1920 }))
  assert.equal(
    render()
      .text.map((r) => r.line)
      .join(' '),
    title + ' ' + subtitle,
  )
  const { image, text } = render({ copy: ['', ''] })
  assert.equal(image[4] + image[6] / 2, 960)
  assert.deepEqual(text, [])
})

test('the product follows the selected motion with no cropping', () => {
  const delta = (motion, field) =>
    render({ motion, phase: 1 }).image[field] - render({ motion }).image[field]
  assert.ok(delta('left', 4) < 0)
  assert.ok(delta('right', 4) > 0)
  assert.ok(delta('push', 6) > 0)
  assert.ok(delta('pull', 6) < 0)
  assert.deepEqual(render({ phase: 1 }).image, render().image)
})
