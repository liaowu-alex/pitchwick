import { US, GB, MX, JP } from 'country-flag-icons/react/3x2'
import type { MarketCode } from './campaigns.ts'
import { markets, channels, regions, outlets, type Channel } from './markets.ts'
import { Network } from './ProductMedia.tsx'
import { Picker } from './Picker.tsx'
import type { Lang } from './types.ts'

const flags = { US, GB, MX, JP }
export function Flag({ market }: { market: MarketCode }) {
  const Icon = flags[market]
  return (
    <span aria-hidden="true" className="rx-flag">
      <Icon />
    </span>
  )
}

type Props<T> = { value: T; lang: Lang; onChange: (value: T) => void; disabled?: boolean }

export function MarketPicker({ lang, ...props }: Props<MarketCode>) {
  return (
    <Picker
      {...props}
      kind="market"
      label={lang === 'en' ? 'Target market' : '目标市场'}
      choices={markets.map((id) => ({
        id,
        label: regions[id][lang],
        icon: <Flag market={id} />,
        detail: regions[id].language,
        meta: regions[id].currency,
      }))}
    />
  )
}

export function ChannelPicker({ lang, ...props }: Props<Channel>) {
  return (
    <Picker
      {...props}
      kind="channel"
      label={lang === 'en' ? 'Channel' : '发布渠道'}
      choices={channels.map((id) => ({
        id,
        label: outlets[id].name,
        icon: <Network channel={id} />,
        detail: outlets[id][lang],
        meta: outlets[id].ratio,
      }))}
    />
  )
}
