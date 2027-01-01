import { type Land, seaTiles, TILE, wetPast } from '../world/land.ts'
import type { LowPlace } from '../world/plants.ts'
import { roll } from '../world/random.ts'
import { drawLiving } from './living.ts'
import type { Season } from './palette.ts'
import { type Mark, type Palette, paint } from './pen.ts'
import { mix } from './plants.ts'

/** The grasses, flowers, reeds and lilies that lie flat with the ground, much smaller than clumps */

const seas = new WeakMap<Land, Uint8Array>()
function seaOf(land: Land) {
  let sea = seas.get(land)
  if (!sea) {
    sea = seaTiles(land)
    seas.set(land, sea)
  }
  return sea
}

/** Drawings for the ground, made once: fewer blades and flowers than a clump has */
const small = new Map<string, { marks: Mark[]; palette: Palette }>()
function smallOne(look: string, colours: string[], season: Season, seed: number, full: number) {
  const key = [look, colours, season, seed, full].join()
  let drawing = small.get(key)
  if (!drawing) {
    drawing = drawLiving(`${look} full=${full}`, colours, { season, seed })
    small.set(key, drawing)
  }
  return drawing
}

function plantAt(
  context: CanvasRenderingContext2D,
  land: Land,
  seed: number,
  season: Season,
  kind: 'grass' | 'flower',
  where: LowPlace,
  /** Which of the map's tiles it grows on, and where that's drawn, which can be past the edge */
  [x, y]: Spot,
  [left, top]: Spot,
  scale: number,
  full: number,
  ground?: string,
) {
  const plant = land.low?.(kind, where, x, y, season)
  if (!plant) return
  const { marks, palette } = smallOne(
    plant.look,
    plant.colours,
    season,
    roll(seed + 81, x, y, 4),
    full,
  )
  // Grass takes some of its colour from the ground, so that it doesn't shout
  const colours =
    ground && kind === 'grass'
      ? Object.fromEntries(Object.entries(palette).map(([id, own]) => [id, mix(own, ground, 0.5)]))
      : palette
  const size = scale * (0.85 + roll(seed + 82, x, y, 30) / 100)
  context.save()
  context.translate(
    left * TILE + 6 + roll(seed + 83, x, y, 20),
    top * TILE + 14 + roll(seed + 84, x, y, 16),
  )
  context.scale(size, size)
  paint(context, marks, colours)
  context.restore()
}

type Spot = readonly [x: number, y: number]
type Tiles = Iterable<readonly [x: number, y: number, tile: number]>

/** Grass and flowers on dry land, before the paths go over them */
export function drawLow(
  context: CanvasRenderingContext2D,
  land: Land,
  seed: number,
  season: Season,
  tiles: Tiles,
  ground: string,
) {
  if (!land.low) return
  const { size, wet } = land
  const sea = seaOf(land)
  const nearSea = (x: number, y: number) => {
    for (const [dx, dy] of [
      [4, 0],
      [-4, 0],
      [0, 4],
      [0, -4],
      [2, 2],
      [-2, 2],
      [2, -2],
      [-2, -2],
    ] as const)
      if (sea[(y + dy) * size + x + dx] && x + dx >= 0 && x + dx < size) return true
    return false
  }
  for (const [left, top, tile] of tiles) {
    const [x, y] = [tile % size, Math.trunc(tile / size)]
    if (land.path[tile] || land.paved?.[tile] || (wet[y * (size + 1) + x] ?? 0) > -16) continue
    const luck = roll(seed + 85, x, y, 100)
    const plant = (kind: 'grass' | 'flower', where: LowPlace, scale: number, full: number) =>
      plantAt(context, land, seed, season, kind, where, [x, y], [left, top], scale, full, ground)
    if (luck < 22 && nearSea(x, y)) plant(luck < 15 ? 'grass' : 'flower', 'shore', 0.5, 0.6)
    else if (luck < 5) plant('grass', 'wild', 0.5, 0.45)
    else {
      // Flowers come in drifts, with one here and there between them
      const drift = roll(seed + 86, Math.trunc(x / 7), Math.trunc(y / 7), 100) < 30
      if (luck < (drift ? 34 : 8)) plant('flower', 'wild', 0.44, 0.55)
    }
  }
}

/** Reeds along fresh water, and lilies on it. Nothing grows where a path crosses. */
export function drawWaterside(
  context: CanvasRenderingContext2D,
  land: Land,
  seed: number,
  season: Season,
  tiles: Tiles,
) {
  if (!land.low) return
  const { size, wet, path } = land
  const sea = seaOf(land)
  const depthAt = (x: number, y: number) =>
    ((wet[y * (size + 1) + x] ?? 0) + (wet[(y + 1) * (size + 1) + x + 1] ?? 0)) >> 1
  const isPast = (x: number, y: number) => x < 0 || y < 0 || x >= size || y >= size
  for (const [left, top, tile] of tiles) {
    const [x, y] = [tile % size, Math.trunc(tile / size)]
    const depth = depthAt(x, y)
    // Where the sea goes on past the edge, there's no bank for them
    if (isPast(left, top) && wetPast(land, left, top) > 0) continue
    if (depth < -3 || sea[tile] || sea[tile + 1] || sea[tile + size]) continue
    let crossed = false
    for (let j = -1; j <= 1; j++)
      for (let i = -1; i <= 1; i++) crossed ||= !!path[tile + j * size + i]
    if (crossed) continue
    const luck = roll(seed + 87, x, y, 100)
    const bed = roll(seed + 88, Math.trunc(x / 5), Math.trunc(y / 5), 100)
    const plant = (kind: 'grass' | 'flower', where: LowPlace, scale: number, full: number) =>
      plantAt(context, land, seed, season, kind, where, [x, y], [left, top], scale, full)
    if (depth < 5 && bed < 60 && luck < 60)
      plant(luck < 50 ? 'grass' : 'flower', 'water', 0.62, 0.6)
    else if (depth >= 5 && depth < 26 && bed > 66 && luck < 38)
      plant('flower', 'floating', 0.6, 0.6)
  }
}
