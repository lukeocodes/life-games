import type { MapSeed } from '../seeds/types.ts'
import { ACROSS, type Land, type Thing, TILE } from './land.ts'
import { hashOf, noise, roll } from './random.ts'

/** Open water, with shallows and a few rocks near the shore. */
export function growSea(map: Pick<MapSeed, 'id' | 'biome' | 'size'>): Land {
  const size = ACROSS[map.size]
  const seed = hashOf(`sea:${map.id}`)
  const corners = size + 1
  const wet = new Int16Array(corners * corners)
  const patches: Land['patches'] = [
    new Uint8Array(corners * corners),
    new Uint8Array(corners * corners),
  ]
  for (let y = 0; y < corners; y++)
    for (let x = 0; x < corners; x++) {
      const i = y * corners + x
      wet[i] = 12 + (noise(seed + 10, x, y, 5) >> 2)
      patches[0][i] = 0
    }
  const solid = new Uint8Array(size * size)
  const things: Thing[] = []
  const half = size >> 1
  const inshore = map.biome === 'inshore'
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      if (Math.min(x, y, size - 1 - x, size - 1 - y) < 1) solid[y * size + x] = 1
      else if (inshore && Math.hypot(x - half, y - half) > 7 && roll(seed + 20, x, y, 1000) < 9) {
        solid[y * size + x] = 1
        things.push({
          kind: 'rock',
          look: roll(seed + 21, x, y, 4),
          x: x * TILE + 16,
          y: y * TILE + 22,
          scale: 90 + roll(seed + 22, x, y, 60),
        })
      }
    }
  return {
    size,
    wet,
    patches,
    path: new Uint8Array(size * size),
    trails: [],
    solid,
    things,
    ways: [],
    start: { x: half * TILE + 16, y: half * TILE + 16 },
  }
}
