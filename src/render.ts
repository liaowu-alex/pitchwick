import { mediaUrl } from './embedded.ts'
import { assetFrame } from './assetFrame.ts'
import { productFrame } from './productFrame.ts'
import { locate, uid } from './story.ts'
import type { Asset, Cut, Ratio, Shot, Style } from './types.ts'
export type Sources = Map<string, { a: Asset; img: HTMLImageElement }>
export function resolution(r: Ratio, h = 1080): [number, number] {
  const w = Math.round((h * 16) / 9)
  return r === '9:16' ? [h, w] : r === '1:1' ? [h, h] : [w, h]
}
export async function loadSources(assets: Asset[]): Promise<Sources> {
  const images = new Map<string, HTMLImageElement>()
  const map: Sources = new Map()
  for (const a of assets) {
    let img = images.get(a.src)
    if (!img) {
      img = new Image()
      img.src = mediaUrl(a.src)
      images.set(a.src, img)
    }
    map.set(a.id, { img, a })
  }
  await Promise.all([...images.values()].map((img) => img.decode()))
  return map
}
export async function upload(files: File[], limit: number): Promise<Asset[]> {
  if (files.length > limit) throw Error('limit')
  const res: Asset[] = []
  for (const file of files) {
    if (!/^image\/(png|jpeg|webp)$/.test(file.type) || file.size > 18 * 1024 * 1024)
      throw Error('image')
    const bitmap = await createImageBitmap(file)
    try {
      if (bitmap.width * bitmap.height > 50000000) throw Error('image')
      const c = document.createElement('canvas')
      const scale = Math.min(1, 2400 / Math.max(bitmap.width, bitmap.height))
      c.width = Math.max(1, Math.round(bitmap.width * scale))
      c.height = Math.max(1, Math.round(bitmap.height * scale))
      const g = c.getContext('2d')!
      g.fillStyle = '#f5f2ed'
      g.fillRect(0, 0, c.width, c.height)
      g.drawImage(bitmap, 0, 0, c.width, c.height)
      let src = c.toDataURL('image/jpeg', 0.93)
      if (src.length > 5500000) src = c.toDataURL('image/jpeg', 0.77)
      if (src.length > 5500000) throw Error('image')
      res.push({ id: uid(), name: file.name.slice(0, 512), src })
    } finally {
      bitmap.close()
    }
  }
  return res
}
type Ctx = CanvasRenderingContext2D
export function paintImage(
  g: Ctx,
  source: { img: HTMLImageElement; a: Asset },
  w: number,
  h: number,
  pan: string = 'still',
  t = 0,
) {
  const { img, a } = source
  const { sx, sy, sw, sh } = assetFrame(a, img.naturalWidth, img.naturalHeight)
  const f = t * t * (3 - 2 * t)
  const horiz = pan === 'left' || pan === 'right'
  const zoom = pan === 'push' ? 1 + f * 0.14 : pan === 'pull' ? 1.14 - f * 0.14 : horiz ? 1.14 : 1
  const scale = Math.max(w / sw, h / sh) * zoom
  const viewW = w / scale,
    viewH = h / scale
  const offset = horiz
    ? (pan === 'left' ? 1 : -1) * (f - 0.5) * Math.min(sw - viewW, 0.23 * viewW)
    : 0
  g.drawImage(
    img,
    sx + (sw - viewW) * 0.5 + offset,
    sy + (sh - viewH) * 0.5,
    viewW,
    viewH,
    0,
    0,
    w,
    h,
  )
}
function lines(g: Ctx, text: string, max: number) {
  const out: string[] = []
  let line = ''
  for (const token of text
    .trim()
    .split(/(\s+|[\u3000-\u9fff])/u)
    .filter(Boolean)) {
    if (g.measureText(line + token).width <= max) {
      line += token
      continue
    }
    if (line.trim()) out.push(line.trim())
    line = ''
    for (const c of token.trim()) {
      if (g.measureText(line + c).width > max && line) {
        out.push(line)
        line = ''
      }
      line += c
    }
  }
  if (line.trim()) out.push(line.trim())
  return out
}
function fit(
  g: Ctx,
  text: string,
  w: number,
  size: number,
  bold: string,
  font: string,
  maxLines: number,
) {
  let rows: string[]
  do {
    g.font = bold + ' ' + size + 'px ' + font
    rows = lines(g, text, w)
    if (rows.length <= maxLines || size < 12) break
    size *= 0.92
  } while (true)
  return { rows, size, font: g.font }
}
export function draw(canvas: HTMLCanvasElement, cut: Cut, sec: number, src: Sources) {
  const g = canvas.getContext('2d', { alpha: false })!
  const { s, phase, i } = locate(cut, sec)
  const w = canvas.width,
    h = canvas.height
  const source = src.get(s.assetId)
  if (!source) throw Error('Image is not ready')
  if (cut.layout === 'product' && cut.style === 'minimal' && s.fit && w > h)
    return productFrame(g, source, w, h, s, phase, i)
  g.save()
  if (!s.fit) paintImage(g, source, w, h, s.motion, phase)
  else {
    const { img, a } = source
    const { sx, sy, sw, sh } = assetFrame(a, img.naturalWidth, img.naturalHeight)
    const size = Math.min(w, h)
    g.save()
    g.filter = 'blur(' + size * 0.034 + 'px) brightness(0.58)'
    g.translate(-w * 0.12, -h * 0.12)
    paintImage(g, source, w * 1.24, h * 1.24)
    g.restore()
    const f = phase * phase * (3 - 2 * phase)
    const scale = Math.min(w / sw, h / sh)
    const move = s.motion === 'left' || s.motion === 'right'
    const zoom =
      s.motion === 'push' ? 0.9 + 0.1 * f : s.motion === 'pull' ? 1 - 0.1 * f : move ? 0.92 : 1
    const dw = sw * scale * zoom,
      dh = sh * scale * zoom
    const dx = move ? (s.motion === 'left' ? 1 : -1) * (0.5 - f) * Math.min(w - dw, w * 0.125) : 0
    g.drawImage(img, sx, sy, sw, sh, (w - dw) / 2 + dx, (h - dh) / 2, dw, dh)
  }
  const v = 1080 / Math.min(w, h)
  g.scale(1 / v, 1 / v)
  if (s.title.trim() || s.subtitle.trim()) caption(g, w * v, h * v, s, cut.style, phase)
  g.restore()
}
function caption(g: Ctx, w: number, h: number, s: Shot, style: Style, phase: number) {
  const wide = w > h,
    landscape = w >= h
  const editorial = style === 'editorial',
    bold = style === 'bold',
    center = style === 'minimal'
  const margin = wide ? 110 : 78
  const x = center ? w / 2 : margin
  const y = h * (landscape ? 0.895 : 0.865)
  const sans = 'Arial, "PingFang SC", "Microsoft YaHei", sans-serif'
  const main = fit(
    g,
    s.title,
    w - margin * 2,
    bold ? 147 : 117,
    bold ? '900' : center ? '600' : '700',
    editorial ? 'Georgia, "Songti SC", serif' : sans,
    2,
  )
  const sub = fit(g, s.subtitle, w - margin * 2, 46, '600', sans, 2)
  const full =
    main.rows.length * main.size * 1.12 +
    sub.rows.length * sub.size * 1.32 +
    (sub.rows.length ? 22 : 0)
  const shade = g.createLinearGradient(0, Math.max(0, y - full - 300), 0, h)
  shade.addColorStop(0, 'rgba(6,10,16,0)')
  shade.addColorStop(0.68, 'rgba(5,8,14,.46)')
  shade.addColorStop(1, 'rgba(6,9,13,.7)')
  g.fillStyle = shade
  g.fillRect(0, 0, w, h)
  g.translate(0, 24 * (1 - Math.min(1, phase * 6)) ** 3)
  g.fillStyle = '#fff'
  g.textAlign = center ? 'center' : 'left'
  g.textBaseline = 'alphabetic'
  let top = y - full
  if (editorial) {
    g.fillRect(margin, top - 33, 120, 5)
  }
  g.shadowColor = 'rgba(0,0,0,.18)'
  g.shadowBlur = 9
  g.font = main.font
  for (const line of main.rows) {
    top += main.size * 1.12
    g.fillText(line, x, top)
  }
  top += 22
  g.font = sub.font
  for (const line of sub.rows) {
    top += sub.size * 1.32
    g.fillText(line, x, top)
  }
}
