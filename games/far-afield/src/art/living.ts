import { type Drawings, drawAnimal, type Picture } from './beasts.ts'
import { type Box, boxOf } from './box.ts'
import { drawHerb } from './herbs.ts'
import { readLook } from './look.ts'
import type { Season } from './palette.ts'
import { crownOf, drawPlant } from './plants.ts'

export type Living = {
  /** The hand-drawn animals. Plants don't need them */
  drawings?: Drawings
  /** The time of year, for plants. With none, blossom and fruit are both on show. */
  season?: Season
  /** Which one of its kind it is. No two trees are quite alike. */
  seed?: number
}

const PLANTS = ['tree', 'bush', 'grass', 'flower']
function plantFrom(text: string, colours: string[], season?: Season, seed?: number) {
  const look = readLook(text)
  const isLow = look.shape === 'grass' || look.shape === 'flower'
  return (isLow ? drawHerb : drawPlant)(look, colours, season, seed)
}

export const isPlant = (look: string) => PLANTS.includes(look.split(' ')[0] ?? '')

/** Draw anything alive from its line of text, as it's written in the seeds. */
export function drawLiving(
  look: string,
  colours: string[],
  { drawings = { parts: {}, drawings: {} }, season, seed }: Living = {},
): Picture {
  if (!isPlant(look)) return drawAnimal(look, colours, drawings)
  const { marks, palette } = plantFrom(look, colours, season, seed)
  return { marks, palette, box: boxOf(marks) }
}

const crowns = new Map<string, [number, number, number]>()
/** What a plant hides: half the width and height of its leafy part, and how high up that is. */
export function coverOf(look: string): [number, number, number] {
  let crown = crowns.get(look)
  if (!crown) {
    crown = crownOf(readLook(look))
    crowns.set(look, crown)
  }
  return crown
}

const reaches = new Map<string, [number, number, number, number]>()
/** How far a plant reaches from its foot at any time of year: left, up, right and down. */
export function plantReach(look: string, seed: number): [number, number, number, number] {
  const key = `${look}|${seed}`
  const already = reaches.get(key)
  if (already) return already
  const [left, top, right, bottom]: Box = boxOf(plantFrom(look, [], undefined, seed).marks)
  const spare = 4
  const reach: [number, number, number, number] = [
    spare - left,
    spare - top,
    spare + right,
    spare + bottom,
  ]
  reaches.set(key, reach)
  return reach
}

/** How much each trunk gives in the wind */
const GIVE: Record<string, number> = {
  bottle: 0.35,
  buttress: 0.45,
  spreading: 0.5,
  twisted: 0.5,
  stilts: 0.6,
  many: 0.8,
  straight: 0.85,
  forked: 0.85,
  leaning: 1.2,
}
/** Leaves that catch it more or less than most */
const CATCH: Record<string, number> = { arms: 0.3, fronds: 1.2, weeping: 1.3, airy: 1.2, cone: 0.8 }

/** How far a plant bends in the wind: about 1 for a birch, half that for an oak and more for grass. */
export function bendOf(look: string): number {
  const { shape, kind } = readLook(look)
  if (shape === 'grass') return 1.7
  if (shape === 'flower') return 1.4
  if (shape === 'bush') return 0.8
  return (GIVE[kind('trunk')] ?? 0.85) * (CATCH[kind('leaves')] ?? 1)
}
