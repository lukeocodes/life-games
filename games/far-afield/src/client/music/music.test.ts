import { expect, test } from 'vitest'
import { gameData, readSeeds } from '../../seeds/read.ts'
import { pluck } from './band.ts'
import { compose } from './compose.ts'
import { MOODS, moodFor, TRADITIONS, traditionOf } from './traditions.ts'

const data = gameData(readSeeds())
const maps = Object.values(data.places).flatMap((place) => place.maps)

/** Chances that come out the same every time */
const chances = (seed: number) => () => {
  seed = (seed * 16_807) % 2_147_483_647
  return seed / 2_147_483_647
}

test('everywhere open has music, and so does every landscape', () => {
  for (const { id, biome } of [
    ...maps,
    ...data.world.towns.map(({ id }) => ({ id, biome: 'town' })),
  ]) {
    expect(traditionOf(id), id).toBeDefined()
    expect(MOODS[biome], biome).toBeDefined()
  }
  for (const { reach } of data.world.seas) expect(MOODS[reach]).toBeDefined()
})

test('parts of a country have their own, and the longest id wins', () => {
  expect(traditionOf('GB-SCT-T2')).toBe(TRADITIONS['GB-SCT'])
  expect(traditionOf('GB-ENG-04')).toBe(TRADITIONS.GB)
  expect(traditionOf('KE-18')).toBe(TRADITIONS['KE-T2'])
  expect(traditionOf('KE-05')).toBe(TRADITIONS.KE)
})

test('every piece is about a minute, in tune, and never too loud or too busy', () => {
  for (const [name, tradition] of Object.entries(TRADITIONS))
    for (const biome of Object.keys(MOODS))
      for (const night of [false, true])
        for (let seed = 1; seed < 6; seed++) {
          const mood = moodFor(biome, night)
          const { notes, long } = compose(tradition, mood, chances(seed))
          const what = `${name} ${biome} ${seed}`
          expect(long, what).toBeGreaterThan(35)
          expect(long, what).toBeLessThan(130)
          expect(notes.length / long, what).toBeLessThan(12)
          const scale =
            tradition.kind === 'air' ? tradition.mode : [...tradition.low, ...tradition.high]
          const inTune = new Set(
            scale.map((n) => (((n + tradition.root + mood.shift) % 12) + 12) % 12),
          )
          for (const { voice, pitch, at, loud } of notes) {
            expect(at).toBeGreaterThanOrEqual(0)
            expect(loud).toBeLessThan(1.6)
            if (['drum', 'shaker', 'bell', 'drone'].includes(voice)) continue
            expect(inTune.has(pitch % 12), `${what} ${pitch}`).toBe(true)
            // A flute up with the birds could be taken for one
            expect(pitch, what).toBeLessThan(91)
          }
        }
})

test('the same chances write the same piece, and others don’t', () => {
  const write = (seed: number) =>
    compose(TRADITIONS.KE as never, moodFor('savanna', false), chances(seed))
  expect(write(3)).toEqual(write(3))
  expect(write(3)).not.toEqual(write(4))
})

test('a plucked string plays the note it was asked for', () => {
  for (const kind of ['harp', 'lyre', 'oud', 'bars'] as const)
    for (const hz of [110, 220, 440, 660]) {
      const wave = pluck(kind, hz).slice(2400, 14_400)
      const loudAt = (at: number) => {
        let [a, b] = [0, 0]
        wave.forEach((n, i) => {
          a += n * Math.cos((2 * Math.PI * at * i) / 24_000)
          b += n * Math.sin((2 * Math.PI * at * i) / 24_000)
        })
        return Math.hypot(a, b)
      }
      const steps = Array.from({ length: 81 }, (_, i) => (i - 40) * 2)
      const best = steps.reduce((x, y) =>
        loudAt(hz * 2 ** (y / 1200)) > loudAt(hz * 2 ** (x / 1200)) ? y : x,
      )
      // In hundredths of a semitone
      expect(Math.abs(best), `${kind} ${hz}`).toBeLessThanOrEqual(10)
    }
})
