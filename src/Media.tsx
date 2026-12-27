import { useLayoutEffect, useRef } from 'react'
import type { Cut, Ratio } from './types.ts'
import { draw, paintImage, resolution, type Sources } from './render.ts'
export function Thumb({ id, src }: { id: string; src: Sources }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useLayoutEffect(() => {
    const c = ref.current!,
      item = src.get(id)
    if (item) paintImage(c.getContext('2d')!, item, c.width, c.height)
  }, [src, id])
  return <canvas className="thumb" ref={ref} width={180} height={200} />
}
export function Player({
  cut,
  ratio,
  time,
  src,
  guides = false,
}: {
  cut: Cut
  ratio: Ratio
  time: number
  src: Sources
  guides?: boolean
}) {
  const ref = useRef<HTMLCanvasElement>(null)
  const [w, h] = resolution(ratio, 540)
  useLayoutEffect(() => {
    if (cut.shots.every((s) => src.has(s.assetId))) draw(ref.current!, cut, time, src)
  }, [src, cut, time, w, h])
  return (
    <div
      className={'film ' + (guides ? 'guides' : '')}
      style={{ aspectRatio: w + '/' + h, width: 'min(100cqw, ' + (w / h) * 100 + 'cqh)' }}
    >
      <canvas ref={ref} width={w} height={h} />
    </div>
  )
}
