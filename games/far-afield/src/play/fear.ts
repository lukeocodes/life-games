/** How close, in the open and with no wind, someone can walk to an ordinary animal before it minds */
const NERVE = 62
/** Someone going faster than this is running, and slower than this is standing still */
const RUNNING = 200
const STILL = 5
/** How fast an animal takes fright, from nothing to running away, for each second someone's close */
const FRIGHT = { still: 0.15, walking: 3, running: 6 }
/** And how fast it settles once they aren't */
const CALM = 0.2

export type Approach = {
  /** How shy the animal is, about 0.1 to 1.4 */
  shy: number
  /** Birds singing in a tree see further */
  singing: boolean
  away: number
  speed: number
  /** From −1, when the wind hides their scent, to 1, when it carries it to the animal */
  downwind: number
  boots: boolean
  camouflage: boolean
  /** Sitting in a hide, which only works when they're still */
  hide: boolean
}

/**
 * How frightened an animal is after some time. It runs at 1. Running at one always loses it, and
 * so does walking straight up to most. Stopping, the wind and the right clothes get people closer.
 */
export function fearAfter(fear: number, seconds: number, how: Approach): number {
  const { speed, away } = how
  const still = speed < STILL
  let near = NERVE * Math.max(0.25, how.shy) * (how.singing ? 1.35 : 1)
  if (how.boots) near *= 0.72
  if (how.camouflage) near *= 0.78
  if (speed > RUNNING) near *= 1.8
  near *= 1 + 0.35 * how.downwind
  const close = Math.max(0, Math.min(1, (near * 2 - away) / near))
  const rate = still ? FRIGHT.still : speed > RUNNING ? FRIGHT.running : FRIGHT.walking
  return Math.max(0, fear + (close && !(still && how.hide) ? close * rate : -CALM) * seconds)
}
