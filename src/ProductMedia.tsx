import { mediaUrl } from './embedded.ts'
import { ShoppingBag } from 'lucide-react'
import type { Channel } from './markets.ts'
import type { Asset } from './types.ts'
export function Network({ channel }: { channel: Channel }) {
  return (
    <i className={'network ' + channel} aria-hidden="true">
      {channel === 'tiktok' ? (
        <svg viewBox="0 0 24 24">
          <path
            d="M14 3v12.5a4.8 4.8 0 1 1-4.4-4.8M14 3c.3 4 3.6 6 7 6"
            stroke="white"
            fill="none"
            strokeWidth="3.7"
          />
        </svg>
      ) : channel === 'amazon' ? (
        <b aria-hidden="true" />
      ) : channel === 'reels' ? (
        <svg viewBox="0 0 24 24">
          <rect
            x="3"
            y="3"
            width="18"
            height="18"
            rx="5"
            stroke="white"
            fill="none"
            strokeWidth="2.15"
          />
          <circle cx="12" cy="12" r="4.3" stroke="white" fill="none" strokeWidth="2.15" />
          <circle cx="17.4" cy="6.6" r="1.2" fill="white" />
        </svg>
      ) : (
        <ShoppingBag />
      )}
    </i>
  )
}
export function Picture({ a }: { a: Asset }) {
  if (a.panel === undefined) return <img src={mediaUrl(a.src)} alt={a.name} className="mkimage" />
  const col = a.src === '/demo/collection.png',
    cols = col ? 4 : 3,
    rows = col ? 2 : 1
  return (
    <span className="mksheet" role="img" aria-label={a.name}>
      <img
        src={mediaUrl(a.src)}
        alt=""
        style={{
          width: cols * 100 + '%',
          height: rows * 100 + '%',
          left: -(a.panel % cols) * 100 + '%',
          top: -Math.floor(a.panel / cols) * 100 + '%',
        }}
      />
    </span>
  )
}
