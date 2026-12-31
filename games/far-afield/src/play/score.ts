import { reachOf } from '../art/beasts.ts'
import type { AnimalSeed } from '../seeds/types.ts'
import type { Land } from '../world/land.ts'
import { PHOTO_SHAPE } from './camera.ts'
import { hides } from './cover.ts'
import { boxAt, type Member } from './meet.ts'

/** What a photo shows: its middle, and how wide it is */
export type Frame = { x: number; y: number; w: number }
export type Subject = {
  animal: AnimalSeed
  members: Member[] /** Tells this group from every other */
  tag?: string
}
export type Seen = {
  id: string
  /** Which of its group did best, and how many of them are in the photo */
  many: number
  points: number
  stars: 1 | 2 | 3
  /** Which animals these are, so that the same ones only count once */
  who?: string[]
}

/** More for each species in a photo together */
export const TOGETHER = [0, 0, 0.25, 0.5, 1] as const
export const ON_FILM = 0.25

/** How much of a photo an animal has to fill for all its points. Less for small ones. */
export const fullShare = (cm: number) => Math.min(0.6, 0.12 + reachOf(cm) / 110)

/** Any smaller than this share of a full one, and it's too small to make out. */
const LEAST = 0.12
/** How an animal's size in a photo compares: too small to count, small, or big enough. */
export function sizeIn(box: ReturnType<typeof boxAt>, w: number, cm: number) {
  const full = fullShare(cm)
  const share = Math.max((box[2] - box[0]) / w, (box[3] - box[1]) / (w * PHOTO_SHAPE))
  return share < full * LEAST ? 'tiny' : share < full * 0.5 ? 'small' : 'big'
}

/** Judge a photo: which animals are in it, and what each is worth. */
export function judge(frame: Frame, subjects: Subject[], land: Land, grows: string): Seen[] {
  const seen = new Map<string, Seen>()
  for (const { animal, members, tag = '' } of subjects) {
    const full = fullShare(animal.cm)
    let best: Seen | undefined
    const who: string[] = []
    for (const [i, member] of members.entries()) {
      const box = boxAt(member, animal.colours)
      const shown = shownOf(frame, box, member.y, land, grows)
      const share = Math.max(
        (box[2] - box[0]) / frame.w,
        (box[3] - box[1]) / (frame.w * PHOTO_SHAPE),
      )
      if (shown < 0.35 || share < full * LEAST) continue
      who.push(`${tag}.${i}`)
      const size = Math.min(1, Math.ceil(Math.min(1, share / full) * 4) / 4)
      const [dx, dy] = [(box[0] + box[2]) / 2 - frame.x, (box[1] + box[3]) / 2 - frame.y]
      const centred = Math.hypot(dx, dy / PHOTO_SHAPE) < frame.w * 0.24
      const stars = (1 + Number(share > full * 0.7) + Number(shown > 0.85 && centred)) as 1 | 2 | 3
      const points = Math.max(1, Math.round(animal.points * size * (shown > 0.85 ? 1 : 0.8)))
      if (!best || points > best.points || (points === best.points && stars > best.stars))
        best = { id: animal.id, many: 0, points, stars }
    }
    if (!best) continue
    const before = seen.get(animal.id)
    who.push(...(before?.who ?? []))
    const better = before && before.points > best.points ? before : best
    seen.set(animal.id, { ...better, many: who.length, who })
  }
  return [...seen.values()]
}

/** How much more a photo earns for several species, and for being on film. */
export const bonusOf = (species: number, film: boolean) =>
  (TOGETHER[Math.min(4, species)] ?? 0) + (film ? ON_FILM : 0)

/** The part of an animal that's in the photo and not behind anything, from 0 to 1. */
function shownOf(
  { x, y, w }: Frame,
  box: ReturnType<typeof boxAt>,
  foot: number,
  land: Land,
  grows: string,
): number {
  const tall = (w * PHOTO_SHAPE) / 2
  const [left, top, right, bottom] = box
  const near = land.things.filter(
    (thing) => Math.abs(thing.x - x) < 700 && thing.y > foot && thing.y - foot < 300,
  )
  let shown = 0
  for (let i = 0; i < 5; i++)
    for (let j = 0; j < 5; j++) {
      const px = left + ((right - left) * (i + 0.5)) / 5
      const py = top + ((bottom - top) * (j + 0.5)) / 5
      if (Math.abs(px - x) > w / 2 || Math.abs(py - y) > tall) continue
      if (near.some((thing) => hides(thing, grows, px, py, foot))) continue
      shown++
    }
  return shown / 25
}

// Fish are held up for the photo, so what counts is how big and how rare they are

export const fishStars = (cm: number): 1 | 2 | 3 => (cm < 50 ? 1 : cm < 150 ? 2 : 3)
export function fishPoints(animal: AnimalSeed, cm: number): number {
  const long = cm >= 300 ? 1 : cm >= 200 ? 0.5 : cm >= 100 ? 0.25 : 0
  return Math.round(animal.points * (0.4 + 0.3 * (fishStars(cm) - 1)) * (1 + long))
}
