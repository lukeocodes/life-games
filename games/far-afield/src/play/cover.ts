import { coverOf } from '../art/living.ts'
import type { Thing } from '../world/land.ts'
import { BUILDINGS } from '../world/town.ts'

/** The part of a thing that can hide an animal: half its width and height, and how high up it is */
const roundOf = ({ kind, plant }: Pick<Thing, 'kind' | 'plant'>) =>
  plant ? coverOf(plant.look) : kind === 'rock' ? ([28, 14, 14] as const) : undefined

/** How high up a bird perches in a tree, from the lowest to the highest */
export function perchOf(tree: Thing | undefined): [number, number] {
  const middle = ((tree && roundOf(tree)?.[2]) ?? 140) * ((tree?.scale ?? 100) / 100)
  return [Math.round(middle * 0.5), Math.round(middle * 0.85)]
}
/** The same for what stands in a town, as boxes: half its width, and how high it is */
const BLOCKS: Record<string, [number, number]> = {
  stall: [98, 172],
  board: [54, 134],
  busstop: [90, 162],
  bench: [54, 46],
  planter: [44, 62],
}
type Cover = Pick<Thing, 'kind' | 'x' | 'y' | 'scale' | 'plant'>
/** How high buildings are drawn, roofs and all. Landmarks say how high they are */
const ROOF = 300
/** What a building hides. Nothing's hidden by an arch, which people walk through */
function blockOf(kind: string): readonly [number, number] | undefined {
  const building = BUILDINGS[kind]
  if (!building) return BLOCKS[kind]
  return [building.arch ? 0 : building.wide / 2, building.high ?? ROOF]
}

/** Someone this far to the side of a thing is still under it, or behind it */
const BESIDE = 34
/** With a camera up they lean and crouch to see round things, so a bit more counts */
export const LEANING = 90

/**
 * Whether someone's under a tree or behind a building, so that they can see past it. It's drawn
 * faintly for them, and it doesn't get in the way of their photos.
 */
export function isOver(thing: Cover, me: { x: number; y: number }, beside = BESIDE): boolean {
  const below = thing.y - me.y
  if (below <= 0) return false
  const k = thing.scale / 100
  const block = blockOf(thing.kind)
  if (block)
    return (
      Math.abs(me.x - thing.x) < block[0] * k + beside && below < block[1] * k + beside - BESIDE
    )
  const cover = roundOf(thing)
  if (!cover) return false
  const [rx, ry, up] = cover
  return Math.abs(me.x - thing.x) < rx * k + beside && below < (up + ry) * k + beside - BESIDE
}

/** Whether a thing is in front of a point on something that stands at `foot`. */
export function hides(thing: Thing, x: number, y: number, foot: number): boolean {
  const block = blockOf(thing.kind)
  if (thing.y <= foot + (block ? 0 : 2)) return false
  if (block) {
    const k = thing.scale / 100
    return Math.abs(x - thing.x) < block[0] * k && y < thing.y && y > thing.y - block[1] * k
  }
  const cover = roundOf(thing)
  if (!cover) return false
  const k = thing.scale / 100
  const [rx, ry, up] = cover
  return ((x - thing.x) / (rx * k)) ** 2 + ((y - thing.y + up * k) / (ry * k)) ** 2 < 1
}
