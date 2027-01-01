import type { PlantSeed, TownSeed } from '../seeds/types.ts'
import { type Land, SHRUB, type Thing, TILE } from './land.ts'
import { firstPlan, PLANS, type Plan } from './plans.ts'
import { growingOn, lowOn } from './plants.ts'
import { hashOf, noise, roll } from './random.ts'

/** Buildings are drawn bigger than they stand */
export const BUILT = 0.8

type Building = {
  /** How wide it's drawn, and how far along its door is. Landmarks have no door */
  wide: number
  door?: number
  /** How high it's drawn, roof and all, if it isn't an ordinary building */
  high?: number
  /** People walk under it, and only its feet stand in the way */
  arch?: true
}
export const BUILDINGS: Record<string, Building> = {
  picture: { wide: 310, door: 233 },
  camera: { wide: 350, door: 259 },
  outdoor: { wide: 310, door: 76 },
  passport: { wide: 330, door: 165 },
  clothes: { wide: 270, door: 196 },
  home: { wide: 230, door: 145 },
  station: { wide: 330, door: 165 },
  airport: { wide: 360, door: 180 },
  harbour: { wide: 270, door: 196 },
  house: { wide: 200 },
  // Landmarks
  'clock-tower': { wide: 440, high: 600 },
  'castle-rock': { wide: 600, high: 430 },
  broch: { wide: 360, high: 230 },
  'castle-keep': { wide: 600, high: 420 },
  cranes: { wide: 560, high: 440 },
  'round-tower': { wide: 480, high: 600 },
  tusks: { wide: 430, high: 360, arch: true },
}

/** How high a landmark is as it's drawn, and half how wide. Nothing else counts as one */
export function landmarkSize(thing?: Pick<Thing, 'kind' | 'scale'>): [high: number, half: number] {
  const { high = 0, wide = 0 } = BUILDINGS[thing?.kind ?? ''] ?? {}
  return high && thing ? [(high * thing.scale) / 100, (wide * thing.scale) / 200] : [270, 0]
}

type Around = {
  sea: string
  trains: boolean
  port: boolean
  /** The map it's on, that map's landscape, and what could grow there */
  wild: string
  biome: string
  plants: PlantSeed[]
  /** The name of its own plan. Without one it's as every town was at first */
  plan?: string
}

/** Lay out a town from its plan, and let things grow in what's left. */
export function growTown(
  town: Pick<TownSeed, 'id'>,
  { sea, trains, port, wild, biome, plants, plan: own }: Around,
): Land {
  const plan = (own && PLANS[own]) || firstPlan(sea, port, trains)
  const { size } = plan
  const seed = hashOf(`town:${town.id}`)
  const corners = size + 1
  const wet = new Int16Array(corners * corners).fill(-100)
  const patches: Land['patches'] = [
    new Uint8Array(corners * corners),
    new Uint8Array(corners * corners),
  ]
  const shore = port ? plan.sea : undefined
  for (let y = 0; y < corners; y++)
    for (let x = 0; x < corners; x++) {
      const i = y * corners + x
      patches[0][i] = noise(seed + 40, x, y, 4)
      patches[1][i] = noise(seed + 50, x, y, 3)
      if (shore) {
        const { side, at } = shore
        wet[i] = (side === 'E' ? x - at : side === 'S' ? y - at : at - y) * 12
      }
      if (plan.loch) {
        const [cx, cy, rx, ry] = plan.loch
        const deep = Math.round((1 - Math.hypot((x - cx) / rx, (y - cy) / ry)) * 60)
        wet[i] = Math.max(wet[i] ?? 0, deep, -100)
      }
    }

  const solid = new Uint8Array(size * size)
  const soft = new Uint8Array(size * size)
  const paved = new Uint8Array(size * size)
  const penned = new Uint8Array(size * size)
  /** Where a tree would hide something worth seeing */
  const seen = new Uint8Array(size * size)
  const showOff = (x0: number, x1: number, y: number) => {
    for (let down = y + 1; down <= Math.min(size - 1, y + TREE); down++)
      for (let x = Math.max(0, x0 - 3); x <= Math.min(size - 1, x1 + 3); x++)
        seen[down * size + x] = 1
  }
  const things: Thing[] = []
  const doors: NonNullable<Land['doors']> = []
  for (const [x0, y0, x1, y1] of plan.streets)
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) paved[y * size + x] = 1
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

  const build = (id: string, tile: number, row: number) => {
    const building = BUILDINGS[id]
    // There's a place kept for a shop that hasn't been built yet
    if (!building) return
    const { wide, door, arch } = building
    const left = tile * TILE
    const foot = (row + 1) * TILE - 4
    things.push({
      kind: id,
      look: roll(seed + 5, tile, row, 4),
      x: left + (wide * BUILT) / 2,
      y: foot,
      scale: BUILT * 100,
    })
    const last = Math.ceil((left + wide * BUILT) / TILE) - 1
    if (arch) solid[row * size + tile] = solid[row * size + last] = 1
    else
      for (let y = row - 3; y <= row; y++)
        for (let x = tile; x <= last; x++) solid[y * size + x] = 1
    if (!door && id !== 'house') showOff(tile, last, row)
    // Nobody can go into a house but their own
    if (door) doors.push({ id, x: left + door * BUILT, y: foot + 14 })
  }
  for (const each of plan.buildings) build(...each)

  for (const [kind, x, y, scale, look] of plan.street) {
    stand(kind, x, y, scale, look)
    const sides = WIDE[kind] ?? 0
    if (own && !SMALL.has(kind)) showOff(x - 2, x + 2, y)
    for (let i = -sides; i <= sides; i++) solid[y * size + x + i] = 1
  }
  for (const pen of plan.pens) {
    const [x0, y0, x1, y1] = pen
    for (let y = y0 - 1; y <= y1 + 1; y++)
      for (let x = x0 - 1; x <= x1 + 1; x++) penned[y * size + x] = 1
    showOff(x0, x1, y1)
    showOff(x0, x1, y0)
    for (const each of fenceRound(pen)) {
      const { x, y, tiles } = each
      things.push({ kind: each.kind, look: each.look, x, y, scale: 100 })
      for (const [tx, ty] of tiles) solid[ty * size + tx] = 1
    }
    stand('trough', x1, y0, 100)
  }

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
      const wayOut = x < 4 && y > plan.out - 3 && y < plan.out + 5
      if (edge < 2 && !wayOut) {
        solid[tile] = 1
        if ((x + 2 * y) % 5 === 0 && !seen[tile] && !plan.bare)
          stand('tree', x, y, 75 + roll(seed + 63, x, y, 25), x % 4)
        else stand('bush', x, y, 90 + roll(seed + 63, x, y, 40), y % 4)
        continue
      }
      if (paved[tile] || solid[tile] || penned[tile] || wayOut) continue
      const byDoor = paved[tile + 1] || paved[tile - 1] || paved[tile + size] || paved[tile - size]
      const behind = [1, 2, 3, 4, 5].some((down) => solid[(y + down) * size + x])
      if (byDoor || (behind && y > 4)) continue
      const luck = roll(seed + 70, x, y, 100)
      if (luck < (plan.bare ? 2 : 9) && !seen[tile])
        stand('tree', x, y, 70 + roll(seed + 63, x, y, 30), luck % 4)
      else if (luck < 14) {
        stand('bush', x, y, 80, luck % 4)
        soft[tile] = SHRUB
      }
    }
  // Nobody walks off the edge but by the road out
  const { out, start } = plan
  for (let y = out - 1; y <= out + 2; y++) if (y !== out) solid[y * size] = 1
  things.push({ kind: 'sign', look: 1, x: 3 * TILE + 16, y: (out - 2) * TILE + 8, scale: 100 })
  solid[(out - 3) * size + 3] = 1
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
    ...(plan.pens.length && { pens: plan.pens.map(([x0, y0, x1, y1]) => [x0, y0, x1, y1]) }),
    solid,
    soft,
    things,
    ways: [{ to: wild, side: 'W', x: 0, y: out }],
    start: { x: start[0] * TILE, y: start[1] * TILE + 16 },
  }
}

/** How many rows a tree can hide behind it */
const TREE = 7
/** What nobody minds being behind a tree */
const SMALL = new Set(['lamp', 'bench', 'planter'])
/** How many tiles each side of its middle something in the street stands on */
const WIDE: Record<string, number> = { busstop: 1, minibus: 2, boat: 1 }

/** How many tiles a length of fence is, and a gate */
const LENGTH = 4
const GATE = 2
/** The looks of a fence: from 1, a length along that many tiles. From 11, one going away. Then a gate */
export const GOING_AWAY = 10
export const GATE_LOOK = 30

/** The fence round a field, in lengths, with a gap for its gate */
function fenceRound([x0, y0, x1, y1, side]: Plan['pens'][0]) {
  type Piece = { kind: string; look: number; x: number; y: number; tiles: [number, number][] }
  const pieces: Piece[] = []
  const across = (from: number, to: number, y: number) => {
    for (let x = from; x <= to; x += LENGTH) {
      const long = Math.min(LENGTH, to - x + 1)
      pieces.push({
        kind: 'fence',
        look: long,
        x: (x + long / 2) * TILE,
        y: y * TILE + 20,
        tiles: Array.from({ length: long }, (_, i) => [x + i, y]),
      })
    }
  }
  const away = (x: number, from: number, to: number) => {
    for (let y = from; y <= to; y += LENGTH) {
      const long = Math.min(LENGTH, to - y + 1)
      pieces.push({
        kind: 'fence',
        look: GOING_AWAY + long,
        x: x * TILE + 16,
        y: (y + long - 1) * TILE + 20,
        tiles: Array.from({ length: long }, (_, i) => [x, y + i]),
      })
    }
  }
  const [gated, whole] = side === 'N' ? [y0 - 1, y1 + 1] : [y1 + 1, y0 - 1]
  const gate = x0 + Math.floor((x1 - x0 + 1 - GATE) / 2)
  across(x0 - 1, x1 + 1, whole)
  across(x0 - 1, gate - 1, gated)
  across(gate + GATE, x1 + 1, gated)
  // It's open, so nothing's in the way
  pieces.push({ kind: 'fence', look: GATE_LOOK, x: gate * TILE, y: gated * TILE + 20, tiles: [] })
  away(x0 - 1, y0, y1)
  away(x1 + 1, y0, y1)
  return pieces
}
