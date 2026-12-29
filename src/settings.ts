export const effects = [
  'flame',
  'lightning',
  'wave',
  'ripple',
  'wind',
  'blade',
  'frost',
  'orrery',
  'morpho',
  'waterblade',
  'blossom',
  'fireworks',
  'redstorm',
] as const
export const names = [
  '火焰',
  '雷电',
  '水波',
  '水纹',
  '风道',
  '刀影',
  '冰棘',
  '星仪',
  '幻蝶',
  '水刀',
  '花开',
  '烟花',
  '赤雷',
]
export const shortcuts = [...'1234567890-=R']
export const palette = [
  '#ff681f',
  '#775aff',
  '#329fff',
  '#62ddec',
  '#70f1cb',
  '#ff357b',
  '#74caff',
  '#ffba42',
  '#c468ff',
  '#c2d8ff',
  '#614fff',
  '#ff973c',
  '#ff3022',
]
export const levels = ['低', '中', '高', '极致']
export interface Settings {
  effect: number
  intensity: number
  width: number
  length: number
  decay: number
  particles: number
  glow: number
  distortion: number
  sensitivity: number
  color: string
  quality: number
  auto: boolean
  background: number
}
export const defaults = (effect = 0): Settings => ({
  effect,
  intensity: 1,
  width: 1,
  length: 1,
  decay: 1,
  particles: 1,
  glow: 0.8,
  distortion: 1,
  sensitivity: 1,
  color: palette[effect],
  quality: 2,
  auto: true,
  background: 0,
})
export function lifetime(s: Settings) {
  return (
    [1.85, 0.76, 2.8, 3.35, 1.7, 1.04, 1.34, 1.48, 1.92, 1.18, 2.38, 1.98, 1.2][s.effect] *
    s.decay *
    (0.5 + 0.5 * s.length)
  )
}
