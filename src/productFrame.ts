import { assetFrame } from './assetFrame.ts'
import type { Asset, Shot } from './types.ts'

type Context = CanvasRenderingContext2D
const face = 'Arial, "PingFang SC", "Hiragino Sans", sans-serif'

// Measure at the actual weight. Break long model numbers and unspaced scripts
// only when a token cannot fit, without losing the end of a specification.
function wrap(g: Context, text: string, width: number) {
  const rows: string[] = []
  let row = ''
  for (const word of text.trim().split(/\s+/u)) {
    const next = row ? row + ' ' + word : word
    if (g.measureText(next).width <= width) {
      row = next
      continue
    }
    if (row) rows.push(row)
    row = word
    if (g.measureText(word).width <= width) continue
    row = ''
    for (const ch of word) {
      if (row && g.measureText(row + ch).width > width) {
        rows.push(row)
        row = ''
      }
      row += ch
    }
  }
  if (row) rows.push(row)
  return rows
}

function typeset(g: Context, text: string, width: number, headline: boolean) {
  let size = headline ? 124 : 50
  const weight = headline ? 700 : 400
  const maxLines = headline ? 3 : 4
  for (;;) {
    g.font = weight + ' ' + size + 'px ' + face
    const rows = wrap(g, text, width)
    const longest = Math.max(...text.split(/\s+/u).map((word) => g.measureText(word).width))
    const wordFits = longest <= width || size <= (headline ? 66 : 36)
    if ((rows.length <= maxLines && wordFits) || size <= 24) {
      // Balance a short last line without introducing unnecessary word breaks.
      let lines = rows
      if (rows.length > 1 && longest < width) {
        for (const ratio of [0.92, 0.84, 0.76]) {
          const tighter = wrap(g, text, Math.max(width * ratio, longest))
          if (tighter.length !== rows.length) break
          lines = tighter
        }
      }
      const leading = size * (headline ? 1.12 : 1.29)
      return { lines, font: g.font, size, leading, height: leading * rows.length }
    }
    size = Math.floor(size * 0.92)
  }
}

/** Four-shot, landscape product film. Copy never covers artwork or its embedded type. */
export function productFrame(
  g: Context,
  source: { img: HTMLImageElement; a: Asset },
  w: number,
  h: number,
  s: Shot,
  phase: number,
  index: number,
) {
  const { img, a } = source
  const { sx, sy, sw, sh } = assetFrame(a, img.naturalWidth, img.naturalHeight)
  const t = Math.max(0, Math.min(1, phase))
  const ease = t * t * (3 - 2 * t)
  const middle = index === 1 || index === 2
  const hasCopy = Boolean(s.title.trim() || s.subtitle.trim())
  // Both preview and encoder use the same 1080-high reference coordinates.
  const width = (1080 * w) / h
  const split = hasCopy ? Math.round(width * (sw > sh * 1.35 ? 0.403 : 0.445)) : 0
  const space = width - split - 84
  const pan = s.motion === 'left' || s.motion === 'right'
  const zoom =
    s.motion === 'push'
      ? 0.87 + ease * 0.13
      : s.motion === 'pull'
        ? 1 - ease * 0.13
        : pan
          ? 0.91
          : 1
  const scale = Math.min(space / sw, 990 / sh) * zoom
  const dw = sw * scale,
    dh = sh * scale
  const dx = pan ? (s.motion === 'left' ? -1 : 1) * (ease - 0.5) * Math.min(space - dw, 115) : 0

  g.save()
  g.scale(h / 1080, h / 1080)
  g.fillStyle = '#ffffff'
  g.fillRect(0, 0, width, 1080)
  const cx = middle ? (width - split) / 2 : (width + split) / 2
  g.imageSmoothingEnabled = true
  g.imageSmoothingQuality = 'high'
  g.drawImage(img, sx, sy, sw, sh, cx - dw / 2 + dx, (1080 - dh) / 2, dw, dh)

  if (hasCopy) {
    // A moving curved seam stays inside the reserved gutter. Mirror only the
    // background on the two detail shots, never the artwork or characters.
    g.save()
    if (middle) {
      g.translate(width, 0)
      g.scale(-1, 1)
    }
    const sweep = index % 2 === 0 ? ease : 1 - ease
    const gradient = g.createRadialGradient(
      split * (0.85 - sweep * 0.25),
      1250,
      5,
      split * 0.7,
      1140,
      1120,
    )
    gradient.addColorStop(0, middle ? '#bcebe8' : '#127a89')
    gradient.addColorStop(0.54, middle ? '#def0fa' : '#143057')
    gradient.addColorStop(1, middle ? '#eff3ff' : '#091428')
    g.fillStyle = gradient
    g.beginPath()
    g.moveTo(0, 0)
    g.lineTo(split - 21 + 26 * sweep, 0)
    g.bezierCurveTo(split + 95, 425, split - 105, 690, split - 20 * sweep, 1080)
    g.lineTo(0, 1080)
    g.closePath()
    g.fill()
    g.restore()

    const left = middle ? width - split + 92 : 90
    const measure = split - 186
    const title = typeset(g, s.title, measure, true)
    const sub = typeset(g, s.subtitle, measure, false)
    const gap = title.height && sub.height ? 36 : 0
    let y = (1080 - title.height - sub.height - gap) / 2 + 24
    y += 17 * Math.pow(1 - Math.min(1, t * 4), 3)
    const ink = middle ? '#0a2140' : '#ffffff'
    const accent = middle ? '#046e79' : '#7ceadb'
    // Four small ticks place the current feature within the sequence.
    for (let i = 0; i < 4; i++) {
      g.fillStyle = i <= index ? accent : middle ? '#a4c0d0' : '#516581'
      g.fillRect(left + 45 * i, y - 54, 34, 7)
    }
    g.textAlign = 'left'
    g.textBaseline = 'alphabetic'
    for (const block of [title, sub]) {
      g.font = block.font
      g.fillStyle = block === title ? ink : middle ? '#314d69' : '#dcebf8'
      for (const line of block.lines) {
        g.fillText(line, left, y + block.size * 0.91)
        y += block.leading
      }
      y += gap
    }
  }
  g.restore()
}
