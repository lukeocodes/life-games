import { expect, it } from 'vitest'
import { guideTo, landAt, whereIs } from '../play/data'
import { livesAt, membersOf } from '../play/meet'
import { spotsOn } from '../play/spots'
import { articlesFile, gameData, readSeeds } from '../seeds/read'
import { TILE } from './land'
import { PLANS } from './plans'
import { hashOf } from './random'
import { BUILDINGS } from './town'

const seeds = readSeeds()
const guide = guideTo(gameData(seeds))
const towns = [...guide.towns.values()].filter(({ id }) => whereIs(guide, id))
const placeOf = (id: string, edition?: number) => {
  const where = whereIs(guide, id, edition)
  if (!where) throw new Error(`No ${id}`)
  const land = landAt(guide, where)
  return { where, land, spots: spotsOn(where, land) }
}

it('keeps every town as it was for photos from before they had plans', () => {
  // If this changes, old photos are drawn in the wrong street
  const before = towns.map(({ id }) => {
    const { land, spots } = placeOf(id, 1)
    const things = land.things.map(({ kind, look, x, y }) => [kind, look, x, y])
    return [id, hashOf(JSON.stringify([things, [...land.solid], land.start, spots]))]
  })
  expect(Object.fromEntries(before)).toMatchInlineSnapshot(`
    {
      "GB-ENG-T1": 3258983842,
      "GB-NIR-T1": 4033420837,
      "GB-SCT-T1": 3248751441,
      "GB-SCT-T2": 4057632603,
      "GB-WLS-T1": 2996329120,
      "KE-T1": 2426057296,
      "KE-T2": 2206585479,
    }
  `)
})

it('gives every open town its own streets, one landmark, and something to read about it', () => {
  const articles = articlesFile(seeds)
  const drawn = towns.map((town) => {
    expect(PLANS[town.plan ?? ''], town.id).toBeDefined()
    expect(town.landmark, town.id).toBeTruthy()
    expect(articles[`landmark/${town.id}`], town.id).toBeDefined()
    const famous = placeOf(town.id).land.things.filter(({ kind }) => BUILDINGS[kind]?.high)
    expect(famous.length, town.id).toBe(1)
    return famous[0]?.kind
  })
  expect(new Set(drawn).size).toBe(towns.length)
  for (const { id } of towns)
    expect(
      placeOf(id).land.things.some(({ kind }) => kind === 'stall'),
      `${id} has a market`,
    ).toBe(true)
})

it('has farm animals in fields, inside the fence, and pets in the streets', () => {
  for (const { id } of towns) {
    const { where, land, spots } = placeOf(id)
    const natives = guide.animalsIn(guide.placeOf(id))
    const fields = spots.filter(({ kind }) => kind === 'pen')
    expect(fields.length, id).toBe(land.pens?.length)
    expect(fields.length, id).toBeGreaterThan(1)
    expect(spots.filter(({ kind }) => kind === 'pet').length, id).toBeGreaterThan(1)
    const farm = livesAt(natives, where, 'pen', 'night', 20)
    // So that no two fields in a town have the same
    expect(farm.length, id).toBeGreaterThanOrEqual(fields.length)
    expect(livesAt(natives, where, 'pet', 'day', 190).length, id).toBeGreaterThan(1)
    expect(livesAt(natives, where, 'town', 'day', 190).map((each) => each.id)).not.toContain(
      'domestic-cattle',
    )
    for (const [i, spot] of fields.entries())
      for (const animal of farm)
        for (const seed of [1, 2, 3, 4]) {
          const [x0, y0, x1, y1] = land.pens?.[i] ?? [0, 0, 0, 0]
          for (const { x, y } of membersOf(animal, spot, seed, land)) {
            expect(x, `${id} ${animal.id}`).toBeGreaterThan(x0 * TILE)
            expect(x, `${id} ${animal.id}`).toBeLessThan((x1 + 1) * TILE)
            expect(y, `${id} ${animal.id}`).toBeGreaterThan(y0 * TILE)
            expect(y, `${id} ${animal.id}`).toBeLessThan((y1 + 1) * TILE)
          }
        }
  }
})
