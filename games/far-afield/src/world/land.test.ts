import { describe, expect, it } from 'vitest'
import { placeFile, readSeeds } from '../seeds/read'
import type { MapSeed } from '../seeds/types'
import { GROWTH } from './biomes'
import { CLIFF, grow, type Land, seaTiles, wetPast } from './land'
import { hashOf } from './random'

const seeds = readSeeds()
const maps = seeds.places
  .filter((place) => place.released === 'yes')
  .flatMap((place) => {
    const file = placeFile(seeds, place.id ?? '')
    return file.open ? file.maps.map((map) => ({ ...map, plants: file.plants })) : []
  })
/** The maps as they were at the very start, which the first photos were taken on */
const first = seeds.places
  .filter((place) => place.released === 'yes')
  .flatMap((place) => {
    const file = placeFile(seeds, place.id ?? '')
    if (!file.open) return []
    const rows = file.before?.length ? file.before : file.maps
    return rows.map((map) => ({ ...map, plants: file.plants }))
  })
const lands = new Map(maps.map((map) => [map.id, grow(map, map.plants)]))
const landOf = (map: MapSeed) => lands.get(map.id) as Land

/** Every tile someone can walk to from the middle. */
function reached(land: Land): Set<number> {
  const { size, solid, start } = land
  const seen = new Set([Math.trunc(start.y / 32) * size + Math.trunc(start.x / 32)])
  for (const tile of seen) {
    const x = tile % size
    for (const next of [
      tile - size,
      tile + size,
      x > 0 ? tile - 1 : -1,
      x < size - 1 ? tile + 1 : -1,
    ])
      if (next >= 0 && next < size * size && !solid[next]) seen.add(next)
  }
  return seen
}

it('knows how to grow every landscape that’s open', () => {
  expect(maps).toHaveLength(72)
  for (const map of maps) expect(Object.keys(GROWTH), map.id).toContain(map.biome)
})

it('grows the same map every time', () => {
  const print = (land: Land) =>
    hashOf([land.wet, land.path, land.solid, JSON.stringify(land.things)].join())
  const [one] = maps
  if (!one) throw new Error('No maps')
  expect(print(grow(one, one.plants))).toBe(print(landOf(one)))
  // If this changes, everything in old photos would move. Raise VERSION in land.ts, then update it.
  const bare = (land: Land) => ({ ...land, things: land.things.map(({ plant, ...rest }) => rest) })
  expect(
    hashOf(first.map((map) => print(bare(grow(map, map.plants)))).join()),
  ).toMatchInlineSnapshot(`4270227988`)
})

it('puts hedges round fields, with a way into nearly all of them', () => {
  const land = landOf(maps.find(({ id }) => id === 'GB-ENG-23') as MapSeed)
  const { fields, size } = land
  const all = reached(land)
  const sown = [...(fields ?? [])].flatMap((crop, tile) =>
    crop && !land.solid[tile] ? [tile] : [],
  )
  expect(sown.length / size ** 2).toBeGreaterThan(0.3)
  expect(sown.filter((tile) => all.has(tile)).length / sown.length).toBeGreaterThan(0.9)
})

it('stands cliffs over the sea, which nobody walks off, with coves between them', () => {
  for (const id of ['GB-ENG-10', 'GB-ENG-16']) {
    const land = landOf(maps.find((map) => map.id === id) as MapSeed)
    const { cliff, size, solid, path } = land
    const all = reached(land)
    const face = [...(cliff ?? [])].filter((near) => near > CLIFF).length
    expect(face, id).toBeGreaterThan(40)
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        const tile = y * size + x
        if ((cliff?.[tile + y + 1] ?? 0) > CLIFF && !path[tile]) expect(solid[tile]).toBe(1)
      }
    const beach = [...seaTiles(land)].some(
      (wet, tile) => wet && [1, -1, 2, -2, size, -size].some((by) => all.has(tile + by)),
    )
    expect(beach, id).toBe(true)
  }
})

describe('every open map', () => {
  it('can be walked from the middle to every way out', () => {
    for (const map of maps) {
      const land = landOf(map)
      const all = reached(land)
      expect(land.ways, map.id).toHaveLength(map.nextTo.length)
      for (const way of land.ways)
        expect(all.has(way.y * land.size + way.x), `${map.id} to ${way.to}`).toBe(true)
    }
  })

  it('has plenty of room to walk about', () => {
    for (const map of maps) {
      const land = landOf(map)
      expect(reached(land).size / land.size ** 2, map.id).toBeGreaterThan(0.35)
    }
  })

  it('has sea along the right sides, and only there', () => {
    for (const map of maps) {
      const { size, wet } = landOf(map)
      const row = size + 1
      const edges = {
        N: (i: number) => i,
        S: (i: number) => size * row + i,
        W: (i: number) => i * row,
        E: (i: number) => i * row + size,
      }
      for (const [side, corner] of Object.entries(edges)) {
        // Leave out the ends, which belong to the next side round
        const middle = Array.from(
          { length: size >> 1 },
          (_, i) => wet[corner(i + (size >> 2))] ?? 0,
        )
        const wettest = middle.filter((depth) => depth > 0).length / middle.length
        if (map.sea.includes(side)) expect(wettest, `${map.id} ${side}`).toBe(1)
        else expect(wettest, `${map.id} ${side}`).toBe(0)
      }
    }
  })

  it('lets nobody off the edge except at a way out', () => {
    for (const map of maps) {
      const { size, solid, ways } = landOf(map)
      const doors = new Set(ways.map((way) => way.y * size + way.x))
      for (let i = 0; i < size; i++)
        for (const tile of [i, (size - 1) * size + i, i * size, i * size + size - 1])
          if (!doors.has(tile)) expect(solid[tile], `${map.id} ${tile}`).toBe(1)
    }
  })
})

it('past the edge, sea goes on and everything else is the map again', () => {
  const size = 4
  const wet = new Int16Array(25).fill(-50)
  // Sea down the left, and a pond one corner in from the right
  for (let y = 0; y <= size; y++) wet[y * 5] = 80
  wet[2 * 5 + 3] = 20
  const at = (x: number, y: number) => wetPast({ size, wet }, x, y)
  expect([at(-1, 2), at(-3, 2)]).toEqual([80, 80])
  expect([at(5, 2), at(6, 2)]).toEqual([20, -50])
  expect(at(3, 2)).toBe(20)
})
