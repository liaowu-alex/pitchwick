export type Lang = 'zh' | 'en'
export type Motion = 'push' | 'pull' | 'left' | 'right' | 'still'
export type Ratio = '9:16' | '1:1' | '16:9'
export type Style = 'bold' | 'minimal' | 'editorial'
export type Direction = 'hook' | 'detail' | 'ritual'
export type Brief = {
  name: string
  audience: string
  selling: string
  cta: string
  locale: Lang | 'ja' | 'es'
}
export type Shot = {
  id: string
  title: string
  subtitle: string
  seconds: number
  assetId: string
  motion: Motion
  fit?: boolean
  locked: boolean
}
export type Cut = { id: Direction; style: Style; shots: Shot[]; layout?: 'product' }
export type Asset = { id: string; name: string; src: string; panel?: number }
export type Project = {
  distribution?: import('./markets.ts').RecordInfo
  id: string
  label: string
  brief: Brief
  assets: Asset[]
  cuts: Cut[]
  active: Direction
  ratio: Ratio
  updated: number
}
export const directions: Direction[] = ['hook', 'detail', 'ritual']
export const motions: Motion[] = ['push', 'pull', 'left', 'right', 'still']
