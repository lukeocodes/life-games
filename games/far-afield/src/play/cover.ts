import { GROWTH } from '../world/biomes.ts'
import type { Thing } from '../world/land.ts'
import { BUILDINGS } from '../world/town.ts'

/** The leafy part of each thing that can hide an animal: half its width and height, and how high */
const COVER: Record<string, [number, number, number]> = {
  acacia: [120, 38, 160],
  oak: [104, 66, 140],
  pine: [54, 100, 130],
  fig: [104, 66, 118],
  bush: [36, 22, 24],
  rock: [28, 14, 14],
}
/** The same for what stands in a town, as boxes: half its width, and how high it is */
const BLOCKS: Record<string, [number, number]> = {
  stall: [98, 172],
  board: [54, 134],
  busstop: [90, 162],
  bench: [54, 46],
  planter: [44, 62],
}
type Cover = Pick<Thing, 'kind' | 'x' | 'y' | 'scale'>
/** How high buildings are drawn, roofs and all */
const ROOF = 300

/** Someone this far to the side of a thing is still under it, or behind it */
const BESIDE = 34
/** With a camera up they lean and crouch to see round things, so a bit more counts */
export const LEANING = 90

/**
 * Whether someone's under a tree or behind a building, so that they can see past it. It's drawn
 * faintly for them, and it doesn't get in the way of their photos.
 */
export function isOver(
  thing: Cover,
  grows: string,
  me: { x: number; y: number },
  beside = BESIDE,
): boolean {
  const below = thing.y - me.y
  if (below <= 0) return false
  const k = thing.scale / 100
  const wide = BUILDINGS[thing.kind]?.wide
  const block = wide ? ([wide / 2, ROOF] as const) : BLOCKS[thing.kind]
  if (block)
    return (
      Math.abs(me.x - thing.x) < block[0] * k + beside && below < block[1] * k + beside - BESIDE
    )
  const cover = COVER[thing.kind === 'tree' ? (GROWTH[grows]?.tree ?? 'oak') : thing.kind]
  if (!cover) return false
  const [rx, ry, up] = cover
  return Math.abs(me.x - thing.x) < rx * k + beside && below < (up + ry) * k + beside - BESIDE
}

/** Whether a thing is in front of a point on something that stands at `foot`. */
export function hides(thing: Thing, grows: string, x: number, y: number, foot: number): boolean {
  const wide = BUILDINGS[thing.kind]?.wide
  const block = wide ? ([wide / 2, ROOF] as const) : BLOCKS[thing.kind]
  if (thing.y <= foot + (block ? 0 : 2)) return false
  if (block) {
    const k = thing.scale / 100
    return Math.abs(x - thing.x) < block[0] * k && y < thing.y && y > thing.y - block[1] * k
  }
  const cover = COVER[thing.kind === 'tree' ? (GROWTH[grows]?.tree ?? 'oak') : thing.kind]
  if (!cover) return false
  const k = thing.scale / 100
  const [rx, ry, up] = cover
  return ((x - thing.x) / (rx * k)) ** 2 + ((y - thing.y + up * k) / (ry * k)) ** 2 < 1
}
