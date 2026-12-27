import { getAmazon } from './amazon.ts'
import type { MarketCode } from './campaigns.ts'
import type { Asset } from './types.ts'
import { upload } from './render.ts'

export async function amazonPhotos(site: MarketCode, asin: string, signal: AbortSignal) {
  const { source, images } = await getAmazon(site, asin, signal)
  const photos: Asset[] = []
  for (const [i, src] of images.entries()) {
    signal.throwIfAborted()
    if (!/^data:image\/(jpeg|png|webp);base64,/.test(src)) continue
    try {
      const photo = await (await fetch(src)).blob()
      const file = new File([photo], asin + '-' + (i + 1) + '.' + photo.type.split('/')[1], {
        type: photo.type,
      })
      photos.push(...(await upload([file], 1)))
    } catch {
      /* Retain usable photos if an individual gallery asset cannot be decoded. */
    }
  }
  signal.throwIfAborted()
  return { source, photos }
}
