import { boxFor } from '../art/beasts.ts'
import type { AnimalSeed } from '../seeds/types.ts'
import { type Frame, fishPoints, fullShare, type Seen } from './score.ts'

type Box = readonly [left: number, top: number, right: number, bottom: number]
type Fish = Pick<AnimalSeed, 'look' | 'colours'>

/** From this long, a fish hangs beside whoever caught it instead of lying in their hands. */
const HUNG = 150
/** Someone 170 cm tall is about 72 units, and a fish is drawn to match */
const UNITS = 0.43

export type Pose = {
  /** How many times bigger than its drawing the fish is */
  scale: number
  hung: boolean
  /** The middle of the fish */
  at: { x: number; y: number }
  fish: Box
  /** Them and the fish together */
  all: Box
}

/** Where everything is when someone at a point holds up a fish. The page draws it, and the server judges it. */
export function poseOf(fish: Fish, cm: number, x: number, y: number): Pose {
  const [left, top, right, bottom] = boxFor(fish.look, fish.colours)
  const [long, high] = [right - left, bottom - top]
  const scale = Math.max(9, cm * UNITS) / Math.max(long, high)
  const hung = cm >= HUNG
  const [wide, tall] = hung ? [high * scale, long * scale] : [long * scale, high * scale]
  const at = hung ? { x: x + 20 + wide / 2, y: y - 3 - tall / 2 } : { x: x + 9, y: y - 32 }
  const box: Box = [at.x - wide / 2, at.y - tall / 2, at.x + wide / 2, at.y + tall / 2]
  const all: Box = [
    Math.min(x - 17, box[0]),
    Math.min(y - 78, box[1]),
    Math.max(x + 17, box[2]),
    Math.max(y + 2, box[3]),
  ]
  return { scale, hung, at, fish: box, all }
}

export const middleOf = ([left, top, right, bottom]: Box) => ({
  x: (left + right) / 2,
  y: (top + bottom) / 2,
})

/** How far back the camera is: far enough that someone and any fish can fit. */
export const awayFrom = ({ all }: Pose) => 56 + Math.max(0, all[3] - all[1] - 80) * 1.5

/** How much of a photo's longer way someone and their fish should fill */
const WHOLE = 0.48
const LEAST = 0.05

/**
 * Judge a photo of a catch. It's as good with all of them in it as close up on the fish, whatever
 * its size, so long as the photo's full. A longer fish is worth more.
 */
export function judgeCatch(frame: Frame, pose: Pose, animal: AnimalSeed, cm: number): Seen[] {
  const inside = (box: Box) => {
    const [halfW, halfH] = [frame.w / 2, frame.h / 2]
    const wide = Math.min(box[2], frame.x + halfW) - Math.max(box[0], frame.x - halfW)
    const tall = Math.min(box[3], frame.y + halfH) - Math.max(box[1], frame.y - halfH)
    const part = Math.max(0, wide) * Math.max(0, tall)
    return part / ((box[2] - box[0]) * (box[3] - box[1]))
  }
  if (inside(pose.fish) < 0.35) return []
  const starsFor = (box: Box, full: number) => {
    const share = Math.max((box[2] - box[0]) / frame.w, (box[3] - box[1]) / frame.h)
    if (share < LEAST) return 0
    const { x, y } = middleOf(box)
    const centred = Math.hypot((x - frame.x) / frame.w, (y - frame.y) / frame.h) < 0.24
    return 1 + Number(share > full * 0.7) + Number(inside(box) > 0.9 && centred)
  }
  const stars = Math.max(starsFor(pose.all, WHOLE), starsFor(pose.fish, fullShare(cm)))
  if (!stars) return []
  const points = Math.max(1, Math.round(fishPoints(animal, cm) * (0.4 + 0.2 * stars)))
  return [{ id: animal.id, many: 1, points, stars: stars as 1 | 2 | 3 }]
}
