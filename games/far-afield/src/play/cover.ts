import { GROWTH } from '../world/biomes.ts'
import type { Thing } from '../world/land.ts'

/** The leafy part of each thing that can hide an animal: half its width and height, and how high */
const COVER: Record<string, [number, number, number]> = {
  acacia: [120, 38, 160],
  oak: [104, 66, 140],
  pine: [54, 100, 130],
  fig: [104, 66, 118],
  bush: [36, 22, 24],
  rock: [28, 14, 14],
}

/** Whether a thing is in front of a point on something that stands at `foot`. */
export function hides(thing: Thing, grows: string, x: number, y: number, foot: number): boolean {
  if (thing.y <= foot + 2) return false
  const cover = COVER[thing.kind === 'tree' ? (GROWTH[grows]?.tree ?? 'oak') : thing.kind]
  if (!cover) return false
  const k = thing.scale / 100
  const [rx, ry, up] = cover
  return ((x - thing.x) / (rx * k)) ** 2 + ((y - thing.y + up * k) / (ry * k)) ** 2 < 1
}
