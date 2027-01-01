import type { MapSeed } from '../seeds/types.ts'
import { blocked, type Land, seaTiles, type Thing, TILE } from '../world/land.ts'
import { hashOf, roll } from '../world/random.ts'
import { hides, perchOf } from './cover.ts'

/** Somewhere on a map that something might be */
export type SpotKind =
  /** Long grass, which rustles */
  | 'grass'
  /** Open ground, with tracks across it */
  | 'open'
  /** The water's edge */
  | 'water'
  | 'tree'
  | 'flowers'
  /** Birds singing, which take binoculars to find */
  | 'song'
  | 'shore'
  /** Ripples, where the fish are */
  | 'river'
  | 'surf'
  /** Out at sea: something breaking the surface, and birds over a shoal */
  | 'inshore'
  | 'offshore'
  | 'shoal'
  | 'town'
  /** A fenced field, with farm animals in it */
  | 'pen'
  /** A street where a cat or a dog might be */
  | 'pet'

export type Spot = { i: number; kind: SpotKind; x: number; y: number }

/** Which spots need binoculars, and which need a rod */
export const isSong = (kind: SpotKind) => kind === 'song' || kind === 'shore'
export const isWater = (kind: SpotKind) => kind === 'river' || kind === 'surf' || kind === 'shoal'

/** In a street there's furniture on every side, so leave room for a whole fox */
const ABOUT = [
  [-58, 6],
  [58, 6],
  [-40, 24],
  [40, 24],
] as const
/** Points on an animal, to check that it can be seen */
const AROUND = [
  [0, 2],
  [0, 10],
  [-10, 6],
  [10, 6],
  [-26, 16],
  [26, 16],
  [0, 44],
] as const
/** How far down its tile an animal stands. In front of a tree or a bush, not in it */
export const STANDS: Partial<Record<SpotKind, number>> = { tree: 28, flowers: 26, song: 30 }

/** How many of each kind there are for every 64 × 64 tiles, and how far apart */
const PLENTY: [SpotKind, number, number][] = [
  ['grass', 9, 9],
  ['open', 6, 11],
  ['water', 5, 9],
  ['tree', 4, 10],
  ['flowers', 4, 9],
  ['song', 12, 8],
  ['shore', 6, 8],
  ['river', 4, 9],
  ['surf', 4, 9],
]
const AT_SEA: [SpotKind, number, number][] = [
  ['inshore', 9, 10],
  ['offshore', 9, 10],
  ['shoal', 9, 9],
]
/**
 * More water, because fish are only ever at some of it. These are found last, so that every other
 * spot keeps the number it has always had.
 */
const MORE_WATER: [SpotKind, number, number][] = [
  ['river', 8, 5],
  ['surf', 8, 5],
]
const MORE_SEA: [SpotKind, number, number][] = [['shoal', 18, 6]]
const IN_TOWN: [SpotKind, number, number][] = [
  ['town', 4, 4],
  ['song', 5, 5],
  ['tree', 2, 5],
  ['flowers', 2, 5],
]
/** A town that's been planned is bigger, and has fields. One without them keeps its spots, for old photos */
const WITH_FIELDS: typeof IN_TOWN = [
  ['town', 5, 5],
  ['pet', 4, 7],
  ['song', 7, 5],
  ['tree', 3, 5],
  ['flowers', 3, 5],
]

/**
 * Every place on a map where an animal could be. They come from the map's own number, so they're
 * always the same, and knowing them all says nothing about which have anything in them.
 */
export function spotsOn(map: Pick<MapSeed, 'id' | 'biome'>, land: Land): Spot[] {
  const seed = hashOf(`spots:${map.id}`)
  const { size, solid, path, wet } = land
  const corner = (x: number, y: number) => wet[y * (size + 1) + x] ?? 0
  const depth = (x: number, y: number) =>
    (corner(x, y) + corner(x + 1, y) + corner(x, y + 1) + corner(x + 1, y + 1)) >> 2
  const free = (x: number, y: number) =>
    x > 2 && y > 2 && x < size - 3 && y < size - 3 && !solid[y * size + x]
  const beside = (x: number, y: number, test: (x: number, y: number) => boolean) =>
    test(x + 1, y) || test(x - 1, y) || test(x, y + 1) || test(x, y - 1)
  const isWet = (x: number, y: number) =>
    x >= 0 && y >= 0 && x < size && y < size && depth(x, y) > 0
  const pens = land.pens ?? []
  const inPen = (x: number, y: number) =>
    pens.some(([x0, y0, x1, y1]) => x >= x0 - 1 && x <= x1 + 1 && y >= y0 - 1 && y <= y1 + 1)
  const reached = walkable(land)
  const sea = map.biome === 'inshore' || map.biome === 'offshore'
  const town = map.biome === 'town'
  // Lakes keep six tiles from the edge, so water nearer than that is the sea
  const isSea = seaTiles(land)

  const things = new Map<number, Thing>()
  for (const thing of land.things)
    things.set(Math.floor(thing.y / TILE) * size + Math.floor(thing.x / TILE), thing)
  /** Whether anything in front would hide whatever was there */
  const hidden = (x: number, y: number, right: number, down: number, up = 0) => {
    const [px, foot] = [x * TILE + right, y * TILE + down]
    // Landmarks are taller and wider than anything else
    const [rows, sides] = pens.length ? [22, 12] : [11, 6]
    for (let j = 0; j < rows; j++)
      for (let i = -sides; i <= sides; i++) {
        const thing = things.get((y + j) * size + x + i)
        if (thing)
          for (const [dx, high] of map.biome === 'town' ? [...AROUND, ...ABOUT] : AROUND)
            if (hides(thing, px + dx, foot - up - high, foot)) return true
      }
    return false
  }

  const suits = (kind: SpotKind, x: number, y: number): boolean => {
    const tile = y * size + x
    const near = reached[tile] === 1
    switch (kind) {
      case 'inshore':
      case 'offshore':
        return kind === map.biome && near
      case 'shoal':
        return near
      case 'grass':
      case 'open':
      case 'flowers':
        return near && free(x, y) && !path[tile] && depth(x, y) < -26 && !inPen(x, y)
      case 'town':
      case 'pet':
        return near && free(x, y) && !inPen(x, y)
      // Each field has its own, in the middle of it
      case 'pen':
        return false
      case 'water':
      case 'shore':
        return near && free(x, y) && !path[tile] && beside2(x, y, isWet)
      case 'river':
      case 'surf':
        return (
          isWet(x, y) &&
          (isSea[tile] === 1) === (kind === 'surf') &&
          beside2(x, y, (a, b) => reached[b * size + a] === 1)
        )
      case 'tree':
      case 'song':
        return (
          // Not right at the top, where nobody could get behind what's in front of it
          y > 3 &&
          things.get(tile)?.kind === 'tree' &&
          beside(x, y, (a, b) => reached[b * size + a] === 1)
        )
    }
  }
  const beside2 = (x: number, y: number, test: (x: number, y: number) => boolean) =>
    beside(x, y, test) || beside(x + 1, y, test) || beside(x - 1, y, test) || beside(x, y + 1, test)

  const first = sea ? map.biome : town ? 'town' : 'grass'
  const spots: Spot[] = []
  const share = Math.max(1, Math.round((size / 64) ** 1.6))
  const inTown = pens.length ? WITH_FIELDS : IN_TOWN
  const kinds = sea ? [...AT_SEA, ...MORE_SEA] : town ? inTown : [...PLENTY, ...MORE_WATER]
  for (const [kind, many, apart] of kinds) {
    let left = many * share
    const own: Spot[] = []
    const again = spots.some((each) => each.kind === kind)
    const luck = seed + hashOf(again ? `more ${kind}` : kind)
    for (let n = 0; n < 2600 * share && left > 0; n++) {
      let x = roll(luck, n, 1, size)
      let y = roll(luck, n, 2, size)
      // The first is near where people arrive, so there's always something to find
      if (kind === first && !own.length) {
        x = Math.floor(land.start.x / TILE) - 9 + (x % 19)
        y = Math.floor(land.start.y / TILE) - 7 + (y % 15)
        const away = Math.hypot(x - land.start.x / TILE, y - land.start.y / TILE)
        if (away < 5) continue
        // The bus stop beside the start would be in the way
        const [right, down] = [x * TILE - land.start.x, y * TILE - land.start.y]
        if (!town && right > -10 && right < 150 && down > -150 && down < 10) continue
      }
      // And a bird sings within earshot of there, if there's a tree for it
      if (kind === 'song' && !own.length && n < 400) {
        x = Math.floor(land.start.x / TILE) - 11 + (x % 23)
        y = Math.floor(land.start.y / TILE) - 9 + (y % 19)
      }
      if (!suits(kind, x, y)) continue
      // Most can be under a tree or behind a building, because someone there too can see them. Birds
      // sing where they can be seen, and so does whatever's first
      if (
        (isSong(kind) || (kind === first && !own.length)) &&
        hidden(
          x,
          y,
          kind === 'tree' ? 50 : 16,
          STANDS[kind] ?? 18,
          kind === 'song' ? perchOf(things.get(y * size + x))[1] : 0,
        )
      )
        continue
      // Spread out from its own kind, and a little from the rest
      const clear = (each: Spot, tiles: number) =>
        Math.abs(each.x / TILE - x) >= tiles || Math.abs(each.y / TILE - y) >= tiles
      if (!own.every((each) => clear(each, apart))) continue
      if (!spots.every((each) => clear(each, each.kind === kind ? apart : 3))) continue
      const spot = { i: spots.length + own.length, kind, x: x * TILE + 16, y: y * TILE + 18 }
      own.push(spot)
      left--
    }
    spots.push(...own)
  }
  for (const [x0, y0, x1, y1] of pens)
    spots.push({
      i: spots.length,
      kind: 'pen',
      x: ((x0 + x1 + 1) / 2) * TILE,
      y: Math.floor((y0 + y1) / 2) * TILE + 18,
    })
  return spots
}

/** 1 for each tile that someone can walk or sail to from the start. */
export function walkable({ size, solid, start }: Land): Uint8Array {
  const seen = new Uint8Array(size * size)
  const first = Math.floor(start.y / TILE) * size + Math.floor(start.x / TILE)
  const queue = [first]
  seen[first] = 1
  for (const tile of queue) {
    const x = tile % size
    const step = (next: number) => {
      if (next < 0 || next >= size * size || seen[next] || solid[next]) return
      seen[next] = 1
      queue.push(next)
    }
    if (x > 0) step(tile - 1)
    if (x < size - 1) step(tile + 1)
    step(tile - size)
    step(tile + size)
  }
  return seen
}

/** Whether they'd be able to get from there to everywhere else, and not be shut in. */
export function canReach(land: Land, x: number, y: number): boolean {
  const { size } = land
  // Through shrubs and shallow water too, which nothing else counts on
  const solid = land.solid.map((full, tile) => {
    const [tx, ty] = [(tile % size) * TILE, Math.floor(tile / size) * TILE]
    return full && blocked(land, tx + TILE / 2, ty + TILE / 2) ? 1 : 0
  })
  return walkable({ ...land, solid })[Math.floor(y / TILE) * size + Math.floor(x / TILE)] === 1
}
