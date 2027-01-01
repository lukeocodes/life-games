import { expect, test } from 'vitest'
import { gameData, readSeeds } from '../seeds/read.ts'
import type { MapSeed } from '../seeds/types.ts'
import { CALLS, callers, nextCaller } from './calls.ts'

const { places } = gameData(readSeeds())
const heard = (map: string, when: 'day' | 'night' | 'dusk', day: number, season: string) => {
  const { maps, animals } = places[map.slice(0, 2)] as (typeof places)[string]
  const where = maps.find(({ id }) => id === map) as MapSeed
  return callers(animals, where, { when, day, season: season as never })
}

test('every caller is an animal in the game', () => {
  const known = new Set(Object.values(places).flatMap(({ animals }) => animals.map(({ id }) => id)))
  for (const id of Object.keys(CALLS)) expect(known.has(id), id).toBe(true)
})

test('nothing far away sounds like a bird that’s really there', () => {
  // The lowest note that `around` can give a bird that's near is 1,520
  for (const [id, { parts }] of Object.entries(CALLS))
    expect(Math.max(...parts.flatMap(([, , hertz]) => hertz)), id).toBeLessThan(1300)
})

test('animals only call where they live, when they’re about', () => {
  expect(heard('KE-15', 'night', 200, 'dry')).toContain('lion')
  expect(heard('KE-15', 'day', 200, 'dry')).not.toContain('lion')
  expect(heard('KE-09', 'night', 200, 'dry')).not.toContain('lion')
  expect(heard('GB-ENG-04', 'night', 200, 'summer')).toEqual([
    'tawny-owl',
    'long-eared-owl',
    'red-fox',
  ])
  // Even the quietest night has somebody
  expect(heard('GB-NIR-02', 'night', 200, 'summer')).toContain('red-fox')
  // There are no tawny owls in Northern Ireland, and cuckoos have gone by winter
  expect(heard('GB-NIR-01', 'night', 200, 'summer')).not.toContain('tawny-owl')
  expect(heard('GB-ENG-04', 'day', 130, 'spring')).toContain('common-cuckoo')
  expect(heard('GB-ENG-04', 'day', 20, 'winter')).not.toContain('common-cuckoo')
})

test('from a boat near the shore there are gulls and seals, and further out nobody', () => {
  const { animals } = places.GB as (typeof places)[string]
  const sea = (biome: string) =>
    callers(animals, { id: 'SEA-01', biome, sea: 'NESW', at: [0, 52], nextTo: [] } as never, {
      when: 'day',
      day: 130,
      season: 'spring',
    })
  expect(sea('inshore')).toEqual(['european-herring-gull', 'grey-seal'])
  expect(sea('offshore')).toEqual([])
})

test('one that’s just called has a rest', () => {
  const last = new Map([['lion', 100]])
  expect(nextCaller(['lion'], 150, last, () => 0.5)).toBeUndefined()
  expect(nextCaller(['lion', 'spotted-hyena'], 150, last, () => 0.01)).toBe('spotted-hyena')
  expect(nextCaller(['lion'], 400, last, () => 0.99)).toBe('lion')
})
