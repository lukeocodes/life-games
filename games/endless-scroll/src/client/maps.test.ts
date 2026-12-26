import { describe, expect, it } from 'vitest'
import { CHESTS, FIGHTS } from '../game/data'
import { type GameMap, isOpen, MAPS, route, type Thing } from './maps'

const FLOORS = ['home', 'comments', 'late', 'end'] as const
const entrance = (map: GameMap) => ({
  x: map.start.x,
  y: map.start.y - (map.depth === undefined ? 0 : 1),
})
const canReach = (map: GameMap, won: number, thing: Thing) =>
  route(map, won, entrance(map), thing) !== undefined

describe('the town', () => {
  it('lets Dot walk to everyone and everything', () => {
    const { town } = MAPS
    expect(isOpen(town, town.start.x, town.start.y)).toBe(true)
    for (const thing of town.things) expect(canReach(town, 0, thing), thing.kind).toBe(true)
  })
})

describe('the dungeon', () => {
  it('holds every fight, in order, and every chest', () => {
    const things = FLOORS.flatMap((id) => MAPS[id].things)
    const fights = things.flatMap((thing) => (thing.kind === 'enemy' ? [thing.fight] : []))
    expect(fights.sort()).toEqual(FIGHTS.map((_, i) => i))
    const chests = things.flatMap((thing) => (thing.kind === 'chest' ? [thing.id] : []))
    expect(chests.sort()).toEqual(Object.keys(CHESTS))
  })

  it('has no way round a fight', () => {
    for (const id of FLOORS) {
      const map = MAPS[id]
      const fights = map.things
        .flatMap((thing) => (thing.kind === 'enemy' ? [thing] : []))
        .sort((a, b) => a.fight - b.fight)
      const [first] = fights
      const on = map.things.find((thing) => thing.kind === 'way' && thing.on)
      for (const fight of fights) {
        expect(canReach(map, fight.fight, fight)).toBe(true)
        if (on) expect(canReach(map, fight.fight, on)).toBe(false)
        for (const later of fights.filter((other) => other.fight > fight.fight))
          expect(canReach(map, fight.fight, later)).toBe(false)
      }
      if (on) expect(canReach(map, (first?.fight ?? 0) + fights.length, on)).toBe(true)
    }
  })

  it('lets each chest be reached exactly when the rules let it be opened', () => {
    for (const id of FLOORS)
      for (const thing of MAPS[id].things)
        if (thing.kind === 'chest')
          for (let won = 0; won <= FIGHTS.length; won++) {
            const floorStart = Math.min(
              ...MAPS[id].things.flatMap((t) => (t.kind === 'enemy' ? [t.fight] : [])),
            )
            if (won < floorStart) continue
            expect(canReach(MAPS[id], won, thing), `${thing.id} after ${won}`).toBe(
              won >= CHESTS[thing.id].after,
            )
          }
  })
})
