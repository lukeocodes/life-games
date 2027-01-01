import type { PlantSeed, TownSeed } from '../seeds/types.ts'
import { type Land, SHRUB, type Thing, TILE } from './land.ts'
import { growingOn, lowOn } from './plants.ts'
import { hashOf, noise, roll } from './random.ts'

/** Tiles along each side of a town */
export const TOWN_SIZE = 48
/** Buildings are drawn bigger than they stand */
export const BUILT = 0.8

/** How wide each building is drawn, and how far along its door is */
export const BUILDINGS: Record<string, { wide: number; door: number }> = {
  picture: { wide: 310, door: 233 },
  camera: { wide: 350, door: 259 },
  outdoor: { wide: 310, door: 76 },
  passport: { wide: 330, door: 165 },
  clothes: { wide: 270, door: 196 },
  home: { wide: 230, door: 145 },
  station: { wide: 330, door: 165 },
  airport: { wide: 360, door: 180 },
  harbour: { wide: 270, door: 196 },
  house: { wide: 200, door: 60 },
}

type Around = {
  sea: string
  trains: boolean
  port: boolean
  /** The map it's on, that map's landscape, and what could grow there */
  wild: string
  biome: string
  plants: PlantSeed[]
}

/** Lay out a town: three streets of buildings round a square, and a harbour if it's a port. */
export function growTown(
  town: Pick<TownSeed, 'id'>,
  { sea, trains, port, wild, biome, plants }: Around,
): Land {
  const size = TOWN_SIZE
  const seed = hashOf(`town:${town.id}`)
  const corners = size + 1
  const wet = new Int16Array(corners * corners).fill(-100)
  const patches: Land['patches'] = [
    new Uint8Array(corners * corners),
    new Uint8Array(corners * corners),
  ]
  const east = port && sea.includes('E')
  for (let y = 0; y < corners; y++)
    for (let x = 0; x < corners; x++) {
      const i = y * corners + x
      patches[0][i] = noise(seed + 40, x, y, 4)
      patches[1][i] = noise(seed + 50, x, y, 3)
      if (port) wet[i] = (east ? x - 41 : y - 43) * 12
    }

  const solid = new Uint8Array(size * size)
  const soft = new Uint8Array(size * size)
  const paved = new Uint8Array(size * size)
  const things: Thing[] = []
  const doors: NonNullable<Land['doors']> = []
  const pave = (x0: number, y0: number, x1: number, y1: number) => {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) paved[y * size + x] = 1
  }
  const growing = growingOn(plants, { id: wild, biome }, town.id)
  const stand = (kind: string, x: number, y: number, scale = 100, look = 0) => {
    const grows = kind === 'tree' || kind === 'bush'
    const plant = grows ? growing(kind === 'bush', false, x, y) : undefined
    things.push({
      kind,
      look,
      x: x * TILE + 16,
      y: y * TILE + 20,
      scale,
      ...(plant ? { plant } : {}),
    })
    solid[y * size + x] = 1
  }

  // The streets, then a way between them, and a square
  pave(2, 13, 38, 16)
  pave(0, 26, 38, 29)
  pave(2, 39, 38, 41)
  pave(2, 13, 4, 41)
  pave(22, 13, 24, 41)
  pave(36, 13, 38, 41)
  pave(25, 19, 36, 25)
  if (port && east) pave(38, 13, 41, 41)
  else if (port) pave(2, 41, 38, 43)

  const build = (id: string, tile: number, row: number) => {
    const { wide, door } = BUILDINGS[id] as { wide: number; door: number }
    const left = tile * TILE
    const foot = (row + 1) * TILE - 4
    things.push({
      kind: id,
      look: roll(seed + 5, tile, row, 4),
      x: left + (wide * BUILT) / 2,
      y: foot,
      scale: BUILT * 100,
    })
    for (let y = row - 3; y <= row; y++)
      for (let x = tile; x * TILE < left + wide * BUILT; x++) solid[y * size + x] = 1
    if (id !== 'house') doors.push({ id, x: left + door * BUILT, y: foot + 14 })
  }
  build('picture', 5, 12)
  build('camera', 13, 12)
  build('outdoor', 25, 12)
  build('home', 33, 12)
  build('passport', 5, 25)
  build(trains ? 'station' : 'house', 14, 25)
  build('airport', 5, 38)
  build('clothes', 15, 38)
  if (port) build('harbour', 27, 38)
  else build('house', 26, 38)

  stand('board', 27, 21)
  stand('stall', 33, 21)
  for (const [x, y] of [
    [29, 24],
    [34, 24],
    [30, 20],
  ] as const)
    stand('planter', x, y, 90, x % 3)
  for (const x of [31, 9, 18]) stand('bench', x, x === 31 ? 24 : 30, 80)
  stand('busstop', 8, 30, 80)
  solid[30 * size + 9] = solid[30 * size + 7] = 1
  for (const [x, y] of [
    [5, 17],
    [13, 17],
    [21, 17],
    [30, 17],
    [6, 30],
    [15, 30],
    [26, 30],
    [34, 30],
    [6, 42],
    [14, 42],
    [21, 42],
    [33, 42],
    [25, 22],
    [36, 22],
  ] as const)
    if (!port || east || y < 42) stand('lamp', x, y, 85)

  // Trees wherever there's grass to spare
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const tile = y * size + x
      const edge = Math.min(x, y, size - 1 - x, size - 1 - y)
      const dry = (wet[y * corners + x + 1] ?? 0) < -10 && (wet[(y + 1) * corners + x] ?? 0) < -10
      if (!dry) {
        solid[tile] = 1
        continue
      }
      const wayOut = x < 4 && y > 24 && y < 32
      if (edge < 2 && !wayOut) {
        solid[tile] = 1
        if ((x + 2 * y) % 5 === 0) stand('tree', x, y, 75 + roll(seed + 63, x, y, 25), x % 4)
        else stand('bush', x, y, 90 + roll(seed + 63, x, y, 40), y % 4)
        continue
      }
      if (paved[tile] || solid[tile] || wayOut) continue
      const byDoor = paved[tile + 1] || paved[tile - 1] || paved[tile + size] || paved[tile - size]
      const behind = [1, 2, 3, 4, 5].some((down) => solid[(y + down) * size + x])
      if (byDoor || (behind && y > 4)) continue
      const luck = roll(seed + 70, x, y, 100)
      if (luck < 9) stand('tree', x, y, 70 + roll(seed + 63, x, y, 30), luck % 4)
      else if (luck < 14) {
        stand('bush', x, y, 80, luck % 4)
        soft[tile] = SHRUB
      }
    }
  // Nobody walks off the edge but by the road out
  for (let y = 26; y <= 29; y++) if (y !== 27) solid[y * size] = 1
  things.push({ kind: 'sign', look: 1, x: 3 * TILE + 16, y: 25 * TILE + 8, scale: 100 })
  solid[24 * size + 3] = 1
  things.sort((a, b) => a.y - b.y || a.x - b.x)

  return {
    low: lowOn(plants, { id: wild, biome }, town.id),
    size,
    wet,
    patches,
    path: paved,
    trails: [],
    paved,
    doors,
    solid,
    soft,
    things,
    ways: [{ to: wild, side: 'W', x: 0, y: 27 }],
    start: { x: 28 * TILE, y: 27 * TILE + 16 },
  }
}
