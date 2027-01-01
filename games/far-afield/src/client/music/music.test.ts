import { expect, test } from 'vitest'
import { gameData, readSeeds } from '../../seeds/read.ts'
import { pluck } from './band.ts'
import { BRIEFS, type Brief } from './briefs.ts'
import { compose } from './compose.ts'
import { MOODS, moodFor, TRADITIONS, type Tradition, traditionOf } from './traditions.ts'

const data = gameData(readSeeds())
const maps = Object.values(data.places).flatMap((place) => place.maps)

/** Lake Victoria's is used for the Mau Forest too */
const briefOf = (id: string) => BRIEFS[id === 'KE-09' ? 'KE-08' : id] as Brief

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
  expect(traditionOf('KE-18')).toBe(TRADITIONS['KE-18'])
  expect(traditionOf('KE-05')).toBe(TRADITIONS.KE)
})

const steps = (pitches: number[], home: number) =>
  new Set(pitches.map((pitch) => (((pitch - home) % 12) + 12) % 12))

test('every place is described, and nothing plays that isn’t in the description', () => {
  for (const [name, tradition] of Object.entries(TRADITIONS)) {
    const brief = briefOf(name)
    expect(tradition.kind === 'air' ? tradition.lead : tradition.plucked, name).toBe(brief.plays[0])
    const bar = tradition.step * (tradition.kind === 'air' ? tradition.bar : 12)
    for (const [biome, mood] of Object.entries(MOODS)) {
      if (['conifer', 'offshore', 'moorland', 'mountain'].includes(biome)) continue
      expect(bar / mood.pace, `${name} ${biome}`).toBeGreaterThanOrEqual(brief.bar[0])
      expect(bar / mood.pace, `${name} ${biome}`).toBeLessThanOrEqual(brief.bar[1])
    }
  }
})

test('every piece keeps to its description, and is never too long, loud or busy', () => {
  for (const [name, tradition] of Object.entries(TRADITIONS)) {
    const { plays, scales } = briefOf(name)
    for (const biome of Object.keys(MOODS))
      for (const night of [false, true])
        for (let seed = 1; seed < 6; seed++) {
          const mood = moodFor(biome, night)
          const { notes, long } = compose(tradition, mood, chances(seed))
          const what = `${name} ${biome} ${seed}`
          expect(long, what).toBeGreaterThan(45)
          expect(long, what).toBeLessThan(140)
          expect(notes.length / long, what).toBeLessThan(5)
          const tuned = notes.filter(({ voice }) => !['drum', 'shaker', 'bell'].includes(voice))
          const used = steps(
            tuned.map(({ pitch }) => pitch),
            tradition.root + mood.shift,
          )
          expect(
            scales.some((scale) => [...used].every((n) => scale.includes(n))),
            `${what} ${[...used]}`,
          ).toBe(true)
          // Asked once for each piece: there are far too many notes to ask about every one
          const voices = new Set(notes.map(({ voice }) => voice))
          voices.delete('drone')
          expect(plays, what).toEqual(expect.arrayContaining([...voices]))
          expect(Math.min(...notes.map(({ at }) => at)), what).toBeGreaterThanOrEqual(0)
          expect(Math.max(...notes.map(({ loud }) => loud)), what).toBeLessThan(1.6)
          // A flute up with the birds could be taken for one
          expect(Math.max(...notes.map(({ pitch }) => pitch)), what).toBeLessThan(91)
        }
  }
})

test('no two places have the same instrument with the same rhythm', () => {
  const styles = [...new Set(Object.values(TRADITIONS))].map((each) =>
    each.kind === 'air'
      ? `${each.lead} ${JSON.stringify(each.rhythms)}`
      : `${each.plucked} ${JSON.stringify(each.lows)}`,
  )
  expect(new Set(styles).size).toBe(styles.length)
})

test('the same chances write the same piece, and others don’t', () => {
  const write = (seed: number) =>
    compose(TRADITIONS.KE as never, moodFor('savanna', false), chances(seed))
  expect(write(3)).toEqual(write(3))
  expect(write(3)).not.toEqual(write(4))
})

test('strings are only for some places', () => {
  const played = Object.values(TRADITIONS).map((each) =>
    each.kind === 'air' ? each.lead : each.plucked,
  )
  expect(new Set(played).size).toBeGreaterThanOrEqual(7)
})

test('a pattern isn’t the same from one time round to the next', () => {
  for (const id of ['KE-08', 'KE-18', 'KE-T2']) {
    const style = TRADITIONS[id] as Tradition
    const mood = moodFor('town', false)
    const cycle = (12 * style.step) / mood.pace
    const { notes } = compose(style, mood, chances(7))
    const again = notes.filter(({ voice, pitch, at }) =>
      notes.some(
        (each) =>
          each.voice === voice && each.pitch === pitch && Math.abs(at - each.at - cycle) < 0.05,
      ),
    )
    expect(again.length / notes.length, id).toBeLessThan(0.35)
  }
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
