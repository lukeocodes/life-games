import type { MapSeed, PlantSeed } from '../seeds/types.ts'
import { hashOf, roll } from './random.ts'

/** What can grow somewhere, as trees and bushes, by the water and away from it */
export type Growing = (bush: boolean, wet: boolean, x: number, y: number) => PlantSeed | undefined

/** Whether a map's one of these, or with a `!`, isn't. None at all means anywhere. */
const isOn = (maps: string[], id: string) => {
  const not = maps.filter((each) => each.startsWith('!'))
  return not.length ? !not.includes(`!${id}`) : !maps.length || maps.includes(id)
}

/**
 * Chooses what grows on each tile, from the plants that really grow on that map. The same tile
 * always gets the same one. A town picks from its own, and its landscape's map says where it is.
 */
export function growingOn(
  plants: PlantSeed[],
  map: Pick<MapSeed, 'id' | 'biome'>,
  town?: string,
): Growing {
  const seed = hashOf(`plants:${town ?? map.id}`)
  const here = plants.filter(
    ({ where, biomes, maps }) => biomes.includes(map.biome) && isOn(maps, map.id) && where.length,
  )
  const listed = (bush: boolean, wheres: string) =>
    here
      .filter((each) => each.look.startsWith('bush') === bush && each.where.includes(wheres))
      .flatMap((each) => Array.from({ length: each.many }, () => each))
  const lists = [false, true].map((bush) => ({
    usual: listed(bush, town ? 'town' : 'wild'),
    wet: town ? [] : listed(bush, 'water'),
  }))
  return (bush, wet, x, y) => {
    const { usual = [], wet: byWater = [] } = lists[Number(bush)] ?? {}
    const list = wet && byWater.length && roll(seed + 1, x, y, 100) < 65 ? byWater : usual
    // Some grow among their own kind, and the rest are mixed in
    const together = roll(seed + 2, x, y, 100) < 45
    const [a, b] = together ? [Math.trunc(x / 9), Math.trunc(y / 9)] : [x, y]
    return list[roll(seed + (together ? 3 : 4), a, b, Math.max(1, list.length))]
  }
}
