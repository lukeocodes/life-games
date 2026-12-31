import { expect, test } from 'vitest'
import { gameData, readSeeds } from '../seeds/read.ts'
import { newSave } from './save.ts'
import { drawnFrom, newTrips, travelled } from './trips.ts'

const { world } = gameData(readSeeds())
const [LONDON, EDINBURGH, NAIROBI, MOMBASA] = ['GB-ENG-T1', 'GB-SCT-T1', 'KE-T1', 'KE-T2'] as const

test('a line is kept once, however often anyone goes back and forth', () => {
  const trips = newTrips(LONDON)
  for (let i = 0; i < 200; i++) travelled(trips, i % 2 ? LONDON : NAIROBI, 'flight')
  expect(trips).toEqual({ dots: [LONDON, NAIROBI], lines: [[0, 1, 'a']], last: LONDON })
})

test('a line takes the colour of the way they last went', () => {
  const trips = newTrips(LONDON)
  travelled(trips, EDINBURGH, 'flight')
  travelled(trips, LONDON, 'train')
  expect(trips.lines).toEqual([[0, 1, 'l']])
})

test('coming back to the town they walked out of draws nothing', () => {
  const trips = newTrips(LONDON)
  travelled(trips, LONDON, 'walk')
  expect(trips.lines).toEqual([])
})

test('a trip out to sea is a line there, and coming back adds nothing', () => {
  const trips = newTrips(LONDON)
  travelled(trips, 'SEA-01', 'boat')
  travelled(trips, LONDON, 'port')
  const { lines, dots } = drawnFrom(world, trips, [LONDON])
  expect(lines).toMatchObject([{ by: 's', dotted: false, to: { name: 'Thames Estuary' } }])
  expect(dots).toHaveLength(2)
})

test('a line is dotted until they stop at both ends of it', () => {
  const trips = newTrips(LONDON)
  travelled(trips, NAIROBI, 'flight')
  travelled(trips, MOMBASA, 'flight')
  const dotted = (towns: string[]) => drawnFrom(world, trips, towns).lines.map((l) => l.dotted)
  expect(dotted([LONDON, MOMBASA])).toEqual([true, true])
  expect(dotted([LONDON, MOMBASA, NAIROBI])).toEqual([false, false])
})

test('somewhere that has left the seeds is skipped', () => {
  const trips = newTrips(LONDON)
  travelled(trips, 'ZZ-T9', 'flight')
  travelled(trips, NAIROBI, 'flight')
  expect(drawnFrom(world, trips, [LONDON, NAIROBI]).lines).toEqual([])
})

test('going everywhere takes little room', () => {
  const trips = newTrips(LONDON)
  for (const { from, to, kind } of world.routes) {
    trips.last = from
    travelled(trips, to, kind)
  }
  for (const { id, town } of world.seas) {
    trips.last = town
    travelled(trips, id, 'boat')
  }
  expect(JSON.stringify(trips).length).toBeLessThan(700)
  expect(newSave({}, LONDON, 0).trips).toEqual(newTrips(LONDON))
})
