import type { Looks } from './save.ts'

/** What someone has on that keeps the rain off, and the water out while they wade */
export type Dry = { rain: boolean; water: boolean }

/** Only what they're wearing counts, not what they own. */
export const keepsOff = (looks: Looks): Dry => ({
  rain: looks.coat === 'rain-jacket',
  water: looks.feet === 'waders',
})

/** How fast people go through each thing, as a share of walking on open ground */
const SHRUB = 0.5
const WADING = 0.35
const WADERS = 0.6
/** How much being soaked takes off anyone's pace on land */
const HEAVY = 0.4

/** Seconds to go from dry to soaked wading, and in the hardest and the lightest rain */
const SOAKS = { wading: 12, pouring: 80, drizzle: 240 }
/** And from soaked to dry */
export const DRIES = 90

export type Underfoot = 'shrub' | 'water' | undefined

/** How fast someone goes, as a share of their usual pace. `wet` is from 0, dry, to 1, soaked. */
export function paceOf(under: Underfoot, wet: number, { water }: Dry): number {
  // Nobody wades any slower for being wet already
  if (under === 'water') return water ? WADERS : WADING
  return (under === 'shrub' ? SHRUB : 1) * (1 - HEAVY * wet)
}

/** How wet someone is after some time. `rain` is how hard it's raining, from 0 to 1. */
export function wetAfter(
  wet: number,
  seconds: number,
  { under, rain, dry }: { under?: Underfoot; rain: number; dry: Dry },
): number {
  const { wading, pouring, drizzle } = SOAKS
  const wades = under === 'water' && !dry.water
  const rained = rain > 0.02 && !dry.rain
  let rate = 0
  if (wades) rate += 1 / wading
  if (rained) rate += 1 / drizzle + rain * (1 / pouring - 1 / drizzle)
  // Nothing dries while they're standing in water
  if (!rate && under !== 'water') rate = -1 / DRIES
  return Math.max(0, Math.min(1, wet + rate * seconds))
}

/** How wet someone has to be for each word: dry, damp, wet and soaked */
const LEVELS = [0, 0.12, 0.45, 0.9]
/** How far past one they have to go before it changes back */
const SPARE = 0.06

/** Which word fits, from 0, dry, to 3, soaked. It keeps the last one until it's clearly wrong. */
export function levelOf(wet: number, last: number): number {
  let level = last
  while (level < 3 && wet >= (LEVELS[level + 1] as number)) level++
  while (level > 0 && wet < Math.max(0.01, (LEVELS[level] as number) - SPARE)) level--
  return level
}

const WETTER = [
  '',
  'You’re getting wet. The wetter you are, the slower you walk',
  'You’re wet, and walking slower',
  'You’re soaked, and walking much slower',
]
const DRIER = ['You’re dry again', 'You’re nearly dry', 'You’re still wet, but drying off']

/** What to tell them when the word changes. */
export const wetWords = (level: number, last: number): string =>
  (level > last ? WETTER : DRIER)[level] ?? ''
