import type { MapSeed, PlantSeed, Side } from '../seeds/types.ts'
import { GROWTH } from './biomes.ts'
import { growingOn, type Low, lowOn } from './plants.ts'
import { hashOf, noise, roll } from './random.ts'

/** Raise this when a change here would move anything, so that old photos keep their landscape. */
export const VERSION = 1
export const ACROSS = { small: 64, medium: 128, large: 256 } as const
/** Distances on a map are in units, and a tile is this many across. */
export const TILE = 32
/** Tiles of thick growth round the edge. Only a way out goes through it. */
const EDGE = 2
/** How wet it is where water's too deep to stand in. It's drawn darker from here. */
export const DEEP = 30
/** Where a cliff's face starts, in the same measure as how wet it is */
export const CLIFF = -38
/** What a field can have in it: 1 is grass, and the rest are crops */
const CROPS = 5
/** How near the water some trees like to be */
const BANK = -34

export type Thing = {
  /** `tree`, `bush`, `rock` or `sign`, or in a town, a building or something in the street */
  kind: string
  /** Which drawing of it to use */
  look: number
  /** Where its foot is, in units */
  x: number
  y: number
  /** Out of 100 */
  scale: number
  /** Which kind of tree or bush it is */
  plant?: PlantSeed | undefined
}

/** What can be walked through, slowly */
export const SHRUB = 1
export const WATER = 2

export type Way = { to: string; side: Side; x: number; y: number }

export type Land = {
  /** Tiles along each side */
  size: number
  /** How wet each corner of each tile is. Above 0 is water, and just below is the bank */
  wet: Int16Array
  /** Two sets of soft patches for colouring the ground, from 0 to 255 at each corner */
  patches: [Uint8Array, Uint8Array]
  /** Which tiles have a path on them */
  path: Uint8Array
  /** The tiles of the path to each way out, from the middle or from another path */
  trails: number[][]
  /** Which tiles are paved, in a town */
  paved?: Uint8Array
  /** The way into each building */
  doors?: { id: string; x: number; y: number }[]
  /** Fields with animals in, in a town, by the tiles inside their fences */
  pens?: [x0: number, y0: number, x1: number, y1: number][]
  /** What's growing in the field on each tile, from 1, or 0 where there's no field */
  fields?: Uint8Array
  /** How near the foot of a sea cliff each corner is. Above -38 it's the cliff's face */
  cliff?: Int16Array
  /** How bare each corner is, in a landscape with crags. Above 0 it's rock */
  bare?: Int16Array
  /** Which tiles have something in them. Animals and the things they leave keep off all of these */
  solid: Uint8Array
  /** Which of those people can push through anyway: a shrub, or water that may be shallow */
  soft?: Uint8Array
  /** From the top of the map to the bottom */
  things: Thing[]
  ways: Way[]
  /** Which grasses and flowers grow on each tile */
  low?: Low
  /** Where someone stands if they didn't walk in */
  start: { x: number; y: number }
}

/** Grow a whole map from its line in the seeds. The same line always grows the same map. */
export function grow(
  map: Pick<MapSeed, 'id' | 'biome' | 'size' | 'sea' | 'nextTo'>,
  plants: PlantSeed[] = [],
): Land {
  const growth = GROWTH[map.biome]
  const growing = growingOn(plants, map)
  if (!growth) throw new Error(`Nothing grows in ${map.biome} yet`)
  const seed = hashOf(`${VERSION}:${map.id}`)
  const size = ACROSS[map.size]
  const corners = size + 1

  // Water
  const wet = new Int16Array(corners * corners)
  // One lake that every map has, a little way from the middle
  const angle = roll(seed + 11, 0, 0, 4)
  const lakeX = Math.trunc(
    (size >> 1) + ((angle & 1 ? 1 : -1) * (size >> 2) * (70 + roll(seed + 11, 1, 0, 30))) / 100,
  )
  const lakeY = Math.trunc(
    (size >> 1) + ((angle & 2 ? 1 : -1) * (size >> 2) * (70 + roll(seed + 11, 2, 0, 30))) / 100,
  )
  const patches: Land['patches'] = [
    new Uint8Array(corners * corners),
    new Uint8Array(corners * corners),
  ]
  const cliff = growth.cliffs && map.sea ? new Int16Array(corners * corners).fill(-999) : undefined
  const bare = growth.crags ? new Int16Array(corners * corners) : undefined
  for (let y = 0; y < corners; y++)
    for (let x = 0; x < corners; x++) {
      const i = y * corners + x
      let depth = (growth.lakes - noise(seed + 10, x, y, 5)) * 3
      const fromLake = Math.max(Math.abs(x - lakeX), Math.abs(y - lakeY)) * 3
      const ragged = (noise(seed + 12, x, y, 3) - 128) >> 4
      depth = Math.max(depth, ((size >> 4) * 3 + ragged - fromLake) * 6)
      if (growth.river) {
        const bend = noise(seed + 20, x, y, 6) - 128
        depth = Math.max(depth, (growth.river - Math.abs(bend)) * 4)
      }
      // Lakes keep clear of the edge, so that only the sea ever reaches it
      const edge = Math.min(x, y, size - x, size - y)
      depth = Math.min(depth, (edge - 6) * 8)
      const wave = noise(seed + 30, x, y, 4) - 128
      for (const side of map.sea) {
        const inland = { N: y, S: size - y, W: x, E: size - x }[side as Side]
        const shore = (size >> 3) + ((wave * size) >> 10)
        depth = Math.max(depth, (shore - inland) * 10)
        // A cove wherever this is low, so there's still a beach to walk down to
        if (cliff) {
          const high = (noise(seed + 31, x, y, 4) - 104) * 3
          cliff[i] = Math.max(cliff[i] as number, Math.min((shore - inland) * 10, high + CLIFF))
        }
      }
      wet[i] = depth
      if (bare) bare[i] = (growth.crags ?? 0) - noise(seed + 41, x, y, 4)
      patches[0][i] = noise(seed + 40, x, y, 4)
      patches[1][i] = noise(seed + 50, x, y, 3)
    }
  /** How wet the middle of a tile is */
  const wetness = (x: number, y: number) => {
    const i = y * corners + x
    const sum =
      (wet[i] ?? 0) + (wet[i + 1] ?? 0) + (wet[i + corners] ?? 0) + (wet[i + corners + 1] ?? 0)
    return sum >> 2
  }

  const ways = placeWays(map.nextTo, size)
  const middle = driest(size, wetness)
  const falls = (x: number, y: number) => cliff && (cliff[y * corners + x + 1] ?? 0) > CLIFF - 8
  const trails = findTrails(seed, size, wetness, middle, ways)
  if (growth.bridges) {
    const dry = (x: number, y: number) => wetness(x, y) <= -2 && !falls(x, y)
    const far = cutOff(size, dry, trails.flat().concat(middle))
    trails.push(...findTrails(seed, size, wetness, middle, ways, trails, far).slice(ways.length))
  }
  const path = new Uint8Array(size * size)
  for (const trail of trails) for (const tile of wide(trail, size)) path[tile] = 1
  path[middle] = 1

  const fields = growth.fields ? fieldsOn(seed, size, growth.fields) : undefined

  // Everything that stands up
  const solid = new Uint8Array(size * size)
  const soft = new Uint8Array(size * size)
  const things: Thing[] = []
  const nearPath = (x: number, y: number) => {
    for (let j = -1; j <= 1; j++)
      for (let i = -1; i <= 1; i++)
        if (x + i >= 0 && x + i < size && path[(y + j) * size + x + i]) return true
    return false
  }
  const stand = (kind: Thing['kind'], x: number, y: number, scale: number) => {
    things.push({
      kind,
      look: roll(seed + 60, x, y, 4),
      x: x * TILE + 10 + roll(seed + 61, x, y, 13),
      y: y * TILE + 14 + roll(seed + 62, x, y, 13),
      scale,
      ...(kind === 'rock' ? {} : { plant: growing(kind === 'bush', wetness(x, y) > BANK, x, y) }),
    })
    solid[y * size + x] = 1
    const edge = Math.min(x, y, size - 1 - x, size - 1 - y)
    if (kind === 'bush' && edge >= EDGE) soft[y * size + x] = SHRUB
  }
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const tile = y * size + x
      const depth = wetness(x, y)
      if (path[tile]) continue
      const edge = Math.min(x, y, size - 1 - x, size - 1 - y)
      if (depth > -2) {
        solid[tile] = 1
        if (edge >= EDGE) soft[tile] = WATER
        continue
      }
      if (falls(x, y)) {
        solid[tile] = 1
        continue
      }
      if (edge < EDGE) {
        solid[tile] = 1
        if (depth > -20 || nearPath(x, y)) continue
        if (growth.edge === 'rocks' && (x * 2 + y) % 4)
          stand('rock', x, y, 110 + roll(seed + 63, x, y, 60))
        else if (!growth.edge && (x + 2 * y) % 5 === 0)
          stand('tree', x, y, 80 + roll(seed + 63, x, y, 30))
        else stand('bush', x, y, 90 + roll(seed + 63, x, y, 40))
        continue
      }
      if (depth > -14 || nearPath(x, y)) continue
      const hedge = fields?.hedge(x, y)
      if (hedge) {
        if (hedge === 'tree') stand('tree', x, y, 80 + roll(seed + 63, x, y, 30))
        else stand('bush', x, y, 74 + roll(seed + 63, x, y, 26))
        continue
      }
      // Nobody leaves a tree in the middle of their wheat
      if (fields?.grows[tile]) continue
      // One place to stand in each square of a loose grid
      const { spacing } = growth
      const cx = Math.trunc(x / spacing)
      const cy = Math.trunc(y / spacing)
      const here =
        x % spacing === roll(seed + 70, cx, cy, spacing) &&
        y % spacing === roll(seed + 71, cx, cy, spacing)
      // Woods where it's thick, and a tree here and there everywhere else
      const thick =
        fields !== undefined ||
        noise(seed + 72, x, y, 5) + (roll(seed + 73, x, y, 60) - 30) < growth.cover
      const rocky = bare && (bare[tile + y] ?? 0) > 0 ? 7 : 1
      if (here && rocky === 1 && (thick || roll(seed + 76, x, y, 100) < (growth.lone ?? 25)))
        stand('tree', x, y, 80 + roll(seed + 63, x, y, 40))
      else if (roll(seed + 74, x, y, 1000) < growth.rocks * rocky)
        stand('rock', x, y, (rocky > 1 ? 100 : 70) + roll(seed + 63, x, y, rocky > 1 ? 130 : 60))
      else if (roll(seed + 75, x, y, 1000) < (growth.bushes ?? 12))
        stand('bush', x, y, 70 + roll(seed + 63, x, y, 50))
    }
  for (const way of ways) {
    const [x, y] = beside(way)
    const old = things.findIndex(
      (thing) => Math.trunc(thing.x / TILE) === x && Math.trunc(thing.y / TILE) === y,
    )
    if (old >= 0) things.splice(old, 1)
    // Look 1 points left
    things.push({
      kind: 'sign',
      look: way.side === 'W' ? 1 : 0,
      x: x * TILE + 16,
      y: y * TILE + 20,
      scale: 100,
    })
    solid[y * size + x] = 1
    soft[y * size + x] = 0
  }
  things.sort((a, b) => a.y - b.y || a.x - b.x)

  const start = {
    x: (middle % size) * TILE + TILE / 2,
    y: Math.trunc(middle / size) * TILE + TILE / 2,
  }
  return {
    size,
    wet,
    patches,
    path,
    trails,
    solid,
    soft,
    things,
    ways,
    start,
    low: lowOn(plants, map),
    ...(fields && { fields: fields.grows }),
    ...(cliff && { cliff }),
    ...(bare && { bare }),
  }
}

/** Share the land out into fields in rows, like bricks, with a copse in place of one here and there. */
function fieldsOn(seed: number, size: number, wide: number) {
  const deep = wide - 3
  const where = (x: number, y: number) => {
    const row = Math.trunc(y / deep)
    const along = x + roll(seed + 90, row, 0, wide)
    return { row, column: Math.trunc(along / wide), right: along % wide, down: y % deep }
  }
  const grows = new Uint8Array(size * size)
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const { row, column } = where(x, y)
      if (roll(seed + 91, row, column, 100) < 84)
        grows[y * size + x] = 1 + roll(seed + 92, row, column, CROPS)
    }
  const hedge = (x: number, y: number): 'tree' | 'bush' | undefined => {
    const { row, column, right, down } = where(x, y)
    if (right && down) return
    // A gap three tiles wide in each side
    const gate = right ? right - 3 : down - 2
    const gap = roll(seed + (right ? 93 : 94), row, column, (right ? wide : deep) - 6)
    if ((right || down) && gate >= gap && gate < gap + 3) return
    return roll(seed + 95, x, y, 100) < 7 ? 'tree' : 'bush'
  }
  return { grows, hedge }
}

/** The tile for a way out's sign: a little way in, and off the path. */
function beside({ side, x, y }: Way): [number, number] {
  if (side === 'N') return [x + 3, y + 3]
  if (side === 'S') return [x + 3, y - 3]
  if (side === 'W') return [x + 3, y - 3]
  return [x - 3, y - 3]
}

/** The nearest dry tile to the middle. */
function driest(size: number, wetness: (x: number, y: number) => number): number {
  const half = size >> 1
  let best = half * size + half
  let least = Infinity
  for (let y = EDGE + 4; y < size - EDGE - 4; y++)
    for (let x = EDGE + 4; x < size - EDGE - 4; x++) {
      const away = Math.abs(x - half) + Math.abs(y - half)
      if (away < least && wetness(x, y) < -24) {
        least = away
        best = y * size + x
      }
    }
  return best
}

/** Tiles between two ways out on the same side, so that each has room for its sign */
const APART = 8

/** Put each way out at the edge of the map, on the side where the next map really is. */
function placeWays(nextTo: MapSeed['nextTo'], size: number): Way[] {
  const spots = nextTo.map(({ along }) => Math.trunc((along * size) / 100))
  for (const side of ['N', 'E', 'S', 'W']) {
    const here = nextTo
      .map((way, i) => ({ way, i }))
      .filter(({ way }) => way.side === side)
      .sort((a, b) => a.way.along - b.way.along || a.i - b.i)
      .map(({ i }) => i)
    let least = 6
    for (const i of here) {
      spots[i] = Math.max(least, spots[i] as number)
      least = (spots[i] as number) + APART
    }
    let most = size - 7
    for (const i of here.reverse()) {
      spots[i] = Math.min(most, spots[i] as number)
      most = (spots[i] as number) - APART
    }
  }
  return nextTo.map(({ to, side }, i) => {
    const spot = spots[i] as number
    const [x, y] = { N: [spot, 0], S: [spot, size - 1], W: [0, spot], E: [size - 1, spot] }[side]
    return { to, side, x: x as number, y: y as number }
  })
}

/** A trail's tiles, and both tiles beside each slanting step, so nobody squeezes past a corner. */
function* wide(trail: number[], size: number) {
  for (const [i, tile] of trail.entries()) {
    yield tile
    const next = trail[i + 1]
    if (next === undefined) continue
    yield Math.trunc(tile / size) * size + (next % size)
    yield Math.trunc(next / size) * size + (tile % size)
  }
}

/** A tile in the middle of each big piece of land that nobody can walk to from any of these. */
function cutOff(size: number, dry: (x: number, y: number) => boolean, from: number[]): number[] {
  const seen = new Uint8Array(size * size)
  const spread = (piece: number[]) => {
    for (const tile of piece) seen[tile] = 1
    for (const tile of piece)
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ] as const) {
        const [x, y] = [(tile % size) + dx, Math.trunc(tile / size) + dy]
        if (Math.min(x, y, size - 1 - x, size - 1 - y) < EDGE + 1) continue
        const next = y * size + x
        if (seen[next] || !dry(x, y)) continue
        seen[next] = 1
        piece.push(next)
      }
    return piece
  }
  spread([...from])
  const middles: number[] = []
  for (let y = EDGE + 1; y < size - EDGE - 1; y++)
    for (let x = EDGE + 1; x < size - EDGE - 1; x++) {
      if (seen[y * size + x] || !dry(x, y)) continue
      const piece = spread([y * size + x])
      if (piece.length < (size * size) / 50) continue
      const sum = (of: (tile: number) => number) =>
        Math.trunc(piece.reduce((total, tile) => total + of(tile), 0) / piece.length)
      const [mx, my] = [sum((tile) => tile % size), sum((tile) => Math.trunc(tile / size))]
      const away = (tile: number) =>
        Math.abs((tile % size) - mx) + Math.abs(Math.trunc(tile / size) - my)
      middles.push(piece.reduce((a, b) => (away(b) < away(a) ? b : a)))
    }
  return middles
}

/** A path to every way out, going round water and joining paths that are already there. */
function findTrails(
  seed: number,
  size: number,
  wetness: (x: number, y: number) => number,
  middle: number,
  ways: Way[],
  /** Trails there are already, and other tiles to take a path to */
  already?: number[][],
  more: number[] = [],
): number[][] {
  const near = (x: number, y: number) =>
    ways.some((way) =>
      way.side === 'N' || way.side === 'S'
        ? x === way.x && Math.abs(y - way.y) < EDGE + 2
        : y === way.y && Math.abs(x - way.x) < EDGE + 2,
    )
  const costs = new Uint16Array(size * size)
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const edge = Math.min(x, y, size - 1 - x, size - 1 - y)
      const depth = wetness(x, y)
      costs[y * size + x] =
        edge < EDGE + 2 && !near(x, y)
          ? 90
          : 4 + ((noise(seed + 80, x, y, 3) ** 2) >> 11) + (depth > 0 ? 40 : depth > -12 ? 8 : 0)
    }
  const trails: number[][] = already ? [...already] : ways.map(() => [])
  const paths = new Set([middle, ...(already?.flat() ?? [])])
  for (const tile of more) {
    const trail = easiest(size, costs, tile, paths)
    for (const each of trail) paths.add(each)
    trails.push(trail)
  }
  if (already) return trails
  const far = (way: Way) =>
    Math.abs(way.x - (middle % size)) + Math.abs(way.y - Math.trunc(middle / size))
  const order = ways
    .map((way, i) => ({ way, i }))
    .sort((a, b) => far(a.way) - far(b.way) || a.i - b.i)
  for (const { way, i } of order) {
    const trail = easiest(size, costs, way.y * size + way.x, paths)
    for (const tile of trail) {
      paths.add(tile)
      costs[tile] = 2
    }
    trails[i] = trail
  }
  return trails
}

/** The easiest walk between a tile and the nearest of some others, ending at the tile. */
function easiest(size: number, costs: Uint16Array, start: number, goals: Set<number>): number[] {
  const from = new Int32Array(size * size).fill(-1)
  const far = new Int32Array(size * size).fill(0x7fffffff)
  // Tiles waiting to be looked at, in piles by how far away they are. No step is over 1,023
  const piles: number[][] = Array.from({ length: 1024 }, () => [])
  far[start] = 0
  piles[0]?.push(start)
  for (let distance = 0, waiting = 1; waiting > 0; distance++) {
    const pile = piles[distance & 1023] as number[]
    while (pile.length) {
      const tile = pile.pop() as number
      waiting--
      if (far[tile] !== distance) continue
      if (goals.has(tile)) {
        const trail = [tile]
        for (let back = tile; back !== start; ) {
          back = from[back] as number
          trail.push(back)
        }
        return trail
      }
      const x = tile % size
      const y = Math.trunc(tile / size)
      for (let j = -1; j <= 1; j++)
        for (let i = -1; i <= 1; i++) {
          if ((!i && !j) || x + i < 0 || y + j < 0 || x + i >= size || y + j >= size) continue
          const next = tile + j * size + i
          // A slanting step is 7/5 as long as a straight one
          const total = distance + (costs[next] as number) * (i && j ? 7 : 5)
          if (total >= (far[next] as number)) continue
          far[next] = total
          from[next] = tile
          piles[total & 1023]?.push(next)
          waiting++
        }
    }
  }
  return []
}

/** How wet it is at a point, between the corners of its tile. Above 0 is water. */
export function depthAt({ size, wet }: Pick<Land, 'size' | 'wet'>, x: number, y: number): number {
  const [tx, ty] = [Math.floor(x / TILE), Math.floor(y / TILE)]
  const [right, down] = [x / TILE - tx, y / TILE - ty]
  const corner = (i: number, j: number) => wet[(ty + j) * (size + 1) + tx + i] ?? 0
  const top = corner(0, 0) * (1 - right) + corner(1, 0) * right
  const bottom = corner(0, 1) * (1 - right) + corner(1, 1) * right
  return top * (1 - down) + bottom * down
}

/** What someone at a point is pushing through, if it's anything. */
export function underfoot(land: Land, x: number, y: number): 'shrub' | 'water' | undefined {
  const soft = land.soft?.[Math.floor(y / TILE) * land.size + Math.floor(x / TILE)]
  if (soft === SHRUB) return 'shrub'
  return soft === WATER && depthAt(land, x, y) > 0 ? 'water' : undefined
}

/** Whether someone standing at a point would be in a tree, in deep water or off the map. */
export function blocked(land: Land, x: number, y: number): boolean {
  for (const [dx, dy] of [
    [-7, -4],
    [7, -4],
    [-7, 3],
    [7, 3],
  ] as const) {
    const tx = Math.floor((x + dx) / TILE)
    const ty = Math.floor((y + dy) / TILE)
    if (tx < 0 || ty < 0 || tx >= land.size || ty >= land.size) return true
    const tile = ty * land.size + tx
    const soft = land.soft?.[tile]
    if (land.solid[tile] && !soft) return true
    if (soft === WATER && depthAt(land, x + dx, y + dy) > DEEP) return true
  }
  return false
}

/** Which row or column of tiles is seen past the edge of the map, where it's the map again as in a mirror. */
export const foldedTile = (n: number, size: number) =>
  n < 0 ? -1 - n : n >= size ? 2 * size - 1 - n : n

/** The same for the corners of tiles */
export const foldedCorner = (n: number, size: number) => (n < 0 ? -n : n > size ? 2 * size - n : n)

/** How wet a corner is, even past the edge. Sea goes on out from the edge, or there'd be a far shore. */
export function wetPast({ size, wet }: Pick<Land, 'size' | 'wet'>, x: number, y: number): number {
  const corner = (x: number, y: number) => wet[y * (size + 1) + x] as number
  const keep = (n: number) => Math.max(0, Math.min(size, n))
  const mirrored = corner(foldedCorner(x, size), foldedCorner(y, size))
  return Math.max(mirrored, corner(keep(x), keep(y)))
}

/** 1 for each tile of water that joins the edge of the map. */
export function seaTiles({ size, wet }: Pick<Land, 'size' | 'wet'>): Uint8Array {
  const sea = new Uint8Array(size * size)
  const queue: number[] = []
  const add = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= size || y >= size) return
    const tile = y * size + x
    if (sea[tile] || (wet[y * (size + 1) + x] ?? 0) <= 0) return
    sea[tile] = 1
    queue.push(tile)
  }
  for (let i = 0; i < size; i++) {
    add(i, 0)
    add(i, size - 1)
    add(0, i)
    add(size - 1, i)
  }
  for (const tile of queue) {
    const [x, y] = [tile % size, Math.floor(tile / size)]
    add(x + 1, y)
    add(x - 1, y)
    add(x, y + 1)
    add(x, y - 1)
  }
  return sea
}
