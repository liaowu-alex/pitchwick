import type { Asset } from './types.ts'

/** Natural-pixel source rectangle shared by the thumbnail, preview and encoder. */
export function assetFrame(
  { src, panel }: Pick<Asset, 'src' | 'panel'>,
  width: number,
  height: number,
) {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0)
    throw new RangeError('Invalid image dimensions')
  if (panel === undefined) return { sx: 0, sy: 0, sw: width, sh: height }

  const collection = src === '/demo/collection.png'
  const columns = collection ? 4 : 3
  const rows = collection ? 2 : 1
  if (!collection && src !== '/demo/fizz.png') throw new RangeError('Unknown image sheet')
  if (!Number.isInteger(panel) || panel < 0 || panel >= columns * rows)
    throw new RangeError('Invalid image panel')

  // Inset the edges to keep interpolation from sampling adjacent photos.
  // The original FIZZ triptych has a wider seam and a single full-height row.
  const insetX = collection ? 1 : 2.5
  const insetY = collection ? 1 : 0
  const sw = width / columns - 2 * insetX
  const sh = height / rows - 2 * insetY
  if (sw <= 0 || sh <= 0) throw new RangeError('Image sheet too small')
  return {
    sx: ((panel % columns) * width) / columns + insetX,
    sy: (Math.floor(panel / columns) * height) / rows + insetY,
    sw,
    sh,
  }
}
