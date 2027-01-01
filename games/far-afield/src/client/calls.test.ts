import { expect, test } from 'vitest'
import { gameData, readSeeds } from '../seeds/read.ts'
import type { MapSeed } from '../seeds/types.ts'
import { type Caller, callers, HABITS, nextCaller } from './calls.ts'
import { middleOf, scoreOf } from './voices/voice.ts'

const { places } = gameData(readSeeds())
const ids = (who: Caller[]) => who.map(({ animal }) => animal.id)
const heard = (map: string, when: 'day' | 'night' | 'dusk', day: number, season: string) => {
  const { maps, animals } = places[map.slice(0, 2)] as (typeof places)[string]
  const where = maps.find(({ id }) => id === map) as MapSeed
  return ids(callers(animals, where, { when, day, season: season as never }))
}

const everyone = Object.values(places).flatMap(({ animals }) => animals)

test('every habit is of an animal in the game that makes a sound', () => {
  const loud = new Set(everyone.filter(({ sound }) => sound).map(({ id }) => id))
  for (const id of Object.keys(HABITS)) expect(loud.has(id), id).toBe(true)
})

test('only low calls come from far away, as they do outside', () => {
  let many = 0
  for (const { maps, animals } of Object.values(places))
    for (const map of maps)
      for (const when of ['day', 'night', 'dusk'] as const)
        for (const { animal } of callers(animals, map, { when, day: 130, season: 'spring' })) {
          const { score } = scoreOf(animal) ?? {}
          expect(score && middleOf(score), animal.id).toBeLessThan(2000)
          many++
        }
  expect(many).toBeGreaterThan(1000)
})

test('a bird singing close by isn’t also far away', () => {
  const { maps, animals } = places.GB as (typeof places)[string]
  const map = maps.find(({ id }) => id === 'GB-ENG-04') as MapSeed
  const from = (near?: string) =>
    ids(callers(animals, map, { when: 'day', day: 130, season: 'spring', near }))
  expect(from()).toContain('common-wood-pigeon')
  expect(from('common-wood-pigeon')).not.toContain('common-wood-pigeon')
})

test('animals only call where they live, when they’re about', () => {
  expect(heard('KE-15', 'night', 200, 'dry')).toContain('lion')
  expect(heard('KE-15', 'day', 200, 'dry')).not.toContain('lion')
  expect(heard('KE-09', 'night', 200, 'dry')).not.toContain('lion')
  const night = heard('GB-ENG-04', 'night', 200, 'summer')
  expect(night).toEqual(expect.arrayContaining(['tawny-owl', 'long-eared-owl', 'red-fox']))
  for (const roosting of ['common-wood-pigeon', 'rook', 'canada-goose'])
    expect(night).not.toContain(roosting)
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
    ids(
      callers(animals, { id: 'SEA-01', biome, sea: 'NESW', at: [0, 52], nextTo: [] } as never, {
        when: 'day',
        day: 130,
        season: 'spring',
      }),
    )
  expect(sea('inshore').sort()).toEqual(['european-herring-gull', 'grey-seal'])
  expect(sea('offshore')).toEqual([])
})

test('one that’s just called has a rest', () => {
  const caller = (id: string): Caller => ({
    animal: everyone.find((each) => each.id === id) as Caller['animal'],
    often: 1,
    rest: 170,
  })
  const [lion, hyena] = [caller('lion'), caller('spotted-hyena')]
  const last = new Map([['lion', 100]])
  expect(nextCaller([lion], 150, last, () => 0.5)).toBeUndefined()
  expect(nextCaller([lion, hyena], 150, last, () => 0.01)).toBe(hyena)
  expect(nextCaller([lion], 400, last, () => 0.99)).toBe(lion)
})
