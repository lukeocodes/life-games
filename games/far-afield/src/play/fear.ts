import { reachOf } from '../art/beasts.ts'

/** How close, in the open and with no wind, someone can walk to an animal as big as them before it minds */
const NERVE = 62
/** An animal that big, and how much less or more room the smallest and biggest want */
const ORDINARY = reachOf(175)
const ROOM = [0.6, 1.5] as const
/** Someone going faster than this is on a bicycle or in a boat, and slower than this is standing still */
const FAST = 200
const STILL = 5
/** How fast an animal takes fright, from nothing to running away, for each second someone's close */
const FRIGHT = { still: 0.15, walking: 3, fast: 6 }
/** And how fast it settles once they aren't */
const CALM = 0.2

export type Approach = {
  /** How shy the animal is, about 0.1 to 1.4 */
  shy: number
  /** How long or tall it is. Small ones let people closer, which they have to be for a photo */
  cm: number
  /** Birds singing in a tree see further */
  singing: boolean
  away: number
  speed: number
  /** From −1, when the wind hides their scent, to 1, when it carries it to the animal */
  downwind: number
  /** How hard the wind blows, from 0 to 1. It carries scent further, and hides the sound of steps */
  strong: number
  /** How much rain, snow or fog hides them, from 0 to 1 */
  hidden: number
  boots: boolean
  camouflage: boolean
  /** Sitting in a hide, which only works when they're still */
  hide: boolean
}

/**
 * How frightened an animal is after some time. It runs at 1. Cycling at one always loses it, and
 * so does walking straight up to most. Stopping, the weather and the right clothes get people closer.
 */
export function fearAfter(fear: number, seconds: number, how: Approach): number {
  const { speed, away } = how
  const still = speed < STILL
  const room = Math.max(ROOM[0], Math.min(ROOM[1], Math.sqrt(reachOf(how.cm) / ORDINARY)))
  let near = NERVE * room * Math.max(0.25, how.shy) * (how.singing ? 1.35 : 1)
  if (how.boots) near *= 0.72
  if (how.camouflage) near *= 0.78
  if (speed > FAST) near *= 1.8
  near *= 1 + (0.22 + 0.4 * how.strong) * how.downwind
  near *= (1 - 0.15 * how.strong) * (1 - 0.3 * how.hidden)
  const close = Math.max(0, Math.min(1, (near * 2 - away) / near))
  const rate = still ? FRIGHT.still : speed > FAST ? FRIGHT.fast : FRIGHT.walking
  return Math.max(0, fear + (close && !(still && how.hide) ? close * rate : -CALM) * seconds)
}
