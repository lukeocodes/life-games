import { expect, test } from 'vitest'
import { isSong } from '../../play/spots.ts'
import { gameData, readSeeds } from '../../seeds/read.ts'
import { longOf, pitchesOf } from './perform.ts'
import { THROAT_RATE, voice } from './throat.ts'
import { TUNED } from './tuned.ts'
import { middleOf, phraseOf, scoreOf } from './voice.ts'

const seeds = readSeeds()
const { places } = gameData(seeds)
const animals = Object.values(places).flatMap(({ animals }) => animals)

test('notes turn into syllables', () => {
  expect(phraseOf('300-340:400+100x2*.5~25 90:50+0')).toEqual([
    ...Array.from({ length: 2 }, () => ({
      pitch: [300, 340],
      beats: 400,
      rest: 100,
      loud: 0.5,
      shape: 'swell',
      flutter: [25, 0.85],
    })),
    { pitch: [90], beats: 50, rest: 0, loud: 1, shape: 'hold' },
  ])
  expect(() => phraseOf('300:400')).toThrow('isn’t a note')
})

test('everything in sounds.csv is a real animal, and can be played', () => {
  const known = new Set(seeds.animals.map(({ id }) => id))
  expect(new Set(seeds.sounds.map(({ id }) => id)).size).toBe(seeds.sounds.length)
  expect(seeds.sounds.length).toBeGreaterThan(1300)
  for (const row of seeds.sounds) {
    const { id = '' } = row
    expect(known.has(id), id).toBe(true)
    const sound = { ...row, notes: row.notes ?? '' }
    for (const each of ['base', 'times', 'rest', 'pure', 'rough'] as const)
      expect(row[each], `${id} ${each}`).toMatch(/^[\d.]+$/)
    for (const each of ['pure', 'rough'] as const) expect(Number(row[each]), id).toBeLessThan(1.01)
    const syllables = phraseOf(sound.notes)
    for (const hz of syllables.flatMap(pitchesOf)) {
      expect(hz, id).toBeGreaterThan(10)
      expect(hz, id).toBeLessThan(14_001)
    }
  }
})

test('every animal’s call is a sensible length, however it mixes its notes', () => {
  for (const animal of animals) {
    const made = scoreOf(animal)
    if (!made) continue
    const long = longOf(made.score)
    expect(long, animal.id).toBeGreaterThan(0.1)
    expect(long, animal.id).toBeLessThan(26)
  }
})

test('every bird that gives itself away by singing has a song, and no two are the same', () => {
  const singers = animals.filter(({ home }) => home.some((kind) => isSong(kind as never)))
  const songs = new Map<string, string>()
  for (const animal of singers) {
    expect(scoreOf(animal), animal.id).toBeDefined()
    const { notes = '' } = animal.sound ?? {}
    expect(songs.get(notes) ?? animal.id, notes).toBe(animal.id)
    songs.set(notes, animal.id)
  }
  expect(songs.size).toBeGreaterThan(150)
})

test('a thrush never sings the same thing twice, and a pigeon always does', () => {
  const song = (id: string) => {
    const animal = animals.find((each) => each.id === id)
    if (!animal) throw new Error(`No ${id}`)
    return JSON.stringify(scoreOf(animal))
  }
  expect(song('song-thrush')).not.toBe(song('song-thrush'))
  expect(song('common-wood-pigeon')).toBe(song('common-wood-pigeon'))
})

test('a lion’s roar is low, and never distorts', () => {
  const { score, throat } = TUNED.lion ?? {}
  if (!score || !throat) throw new Error('No lion')
  expect(middleOf(score)).toBeLessThan(200)
  // One roar is enough to tell
  const sums = voice({ ...score, phrase: score.phrase.slice(1, 2) }, throat, () => 0.5)
  let step = sums.next()
  while (!step.done) step = sums.next()
  const peak = step.value.reduce((most, n) => Math.max(most, Math.abs(n)), 0)
  expect(step.value.length).toBeGreaterThan(THROAT_RATE)
  expect(peak).toBeGreaterThan(0.05)
  expect(peak).toBeLessThan(1)
})
