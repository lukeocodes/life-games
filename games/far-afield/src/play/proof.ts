import type { Landed, Note } from './nature.ts'
import type { Aim } from './shoot.ts'

/**
 * What a photo was made from. The server makes it again from this, and only what comes out counts
 * on a leaderboard. Nothing else a device says about a score is believed.
 */
export type Proof = {
  /** The release of the base data they had. Changing that data mustn't spoil older photos */
  base?: string
  at: number
  place: string
  camera: string
  lens: string
  aim: Aim
  /** What was found before it was taken, or else the fish they held up */
  notes?: Note[]
  landed?: Landed
  /** What each species in it was worth, which says whether it's worth sending */
  points: [id: string, points: number][]
}
