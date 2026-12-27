import { useState } from 'react'
import { Globe2 } from 'lucide-react'
import { campaigns } from './campaigns.ts'
import { demoAssets, regions, outlets } from './markets.ts'
import { Flag } from './MarketPickers.tsx'
import { Network, Picture } from './ProductMedia.tsx'
import type { Lang } from './types.ts'

const samples = [
  { market: 'US', product: 'audio', channel: 'tiktok' },
  { market: 'JP', product: 'serum', channel: 'reels' },
  { market: 'GB', product: 'lamp', channel: 'shopify' },
  { market: 'MX', product: 'jacket', channel: 'tiktok' },
] as const

// These examples never read or change the destination on the user's brief.
export function MarketPreview({ lang }: { lang: Lang }) {
  const [index, select] = useState(0)
  const { product, market, channel } = samples[index]
  const copy = campaigns[product][market]
  const label = lang === 'zh' ? '市场示例' : 'Market previews'
  return (
    <aside className="acct-preview" aria-label={label}>
      <header>
        <span>
          <Globe2 aria-hidden />
          {label}
        </span>
        <span>
          0{index + 1} / 0{samples.length}
        </span>
      </header>
      <div className="acct-deck" key={market}>
        {[-1, 1].map((offset) => {
          const item = samples[(index + offset + samples.length) % samples.length]
          return (
            <div
              key={item.market}
              aria-hidden
              className={'acct-print ' + (offset < 0 ? 'acct-left' : 'acct-right')}
            >
              <Picture a={demoAssets(item.product)[0]} />
            </div>
          )
        })}
        <div className="acct-print acct-feature">
          <Picture a={demoAssets(product)[0]} />
          <span className="acct-channel">
            <Network channel={channel} />
            {outlets[channel].name}
          </span>
          <div className="acct-hook" lang={regions[market].locale}>
            <span>{copy.name}</span>
            <strong>{copy.hook}</strong>
          </div>
        </div>
      </div>
      <div className="acct-markets" role="group" aria-label={label}>
        {samples.map(({ market: code }, i) => (
          <button
            key={code}
            aria-label={regions[code][lang]}
            title={regions[code][lang]}
            aria-pressed={i === index}
            onClick={() => select(i)}
          >
            <Flag market={code} />
            {code}
          </button>
        ))}
      </div>
      <span className="acct-reader" aria-live="polite" lang={regions[market].locale}>
        {copy.name} · {copy.hook}
      </span>
    </aside>
  )
}
