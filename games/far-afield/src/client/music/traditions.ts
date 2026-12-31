/**
 * How music goes in each part of an open country, and how each landscape changes it. These are
 * ingredients rather than tunes: `compose.ts` writes something new from them every time.
 */

export type Pluck = 'harp' | 'lyre' | 'oud' | 'bars'

type Shared = {
  /** The note everything comes home to, as a MIDI number */
  root: number
  plucked: Pluck
  /** Seconds for the shortest step */
  step: number
  /** Turns it up or down, so they all come out about as loud as each other */
  level: number
}
/** A slow air: a melody in phrases, over broken chords */
export type Air = Shared & {
  kind: 'air'
  /** Seven notes, in semitones above the root */
  mode: number[]
  /** Which of the seven the melody uses */
  pool: number[]
  /** Steps in a bar, and ways to fill one */
  bar: number
  rhythms: number[][]
  /** The chord for each bar of a phrase, as notes of the mode */
  chords: number[][]
  /** What carries the melody */
  lead: 'flute' | Pluck
  drone: boolean
}
/** A pattern that goes round and round, with two hands that fit between each other */
export type Round = Shared & {
  kind: 'round'
  /** Semitones above the root. The tune's in the lower ones and the decoration's in the higher */
  low: number[]
  high: number[]
  /** Which of the 12 steps each hand can play on */
  lows: number[][]
  highs: number[][]
  drum: number[]
  bell: number[]
}
export type Tradition = Air | Round

const WALTZ = [[2, 2, 2], [4, 2], [3, 1, 2], [2, 1, 1, 2], [2, 4], [6]]
const JIG = [[3, 3], [2, 1, 3], [1, 1, 1, 3], [2, 1, 2, 1], [3, 2, 1], [6]]
// The short note comes first, which is what makes a strathspey sound Scottish
const SNAP = [[0.5, 1.5, 2, 4], [1.5, 0.5, 2, 2, 2], [4, 0.5, 1.5, 2], [2, 2, 4], [4, 4], [8]]

const DORIAN = [0, 2, 3, 5, 7, 9, 10]
const MIXOLYDIAN = [0, 2, 4, 5, 7, 9, 10]
const MAJOR = [0, 2, 4, 5, 7, 9, 11]

/** By the start of a map's or a town's id. The longest one that fits wins. */
export const TRADITIONS: Record<string, Tradition> = {
  // A country dance slowed down, in the old mode of a lot of English songs
  GB: {
    kind: 'air',
    level: 1.1,
    root: 50,
    mode: DORIAN,
    pool: [0, 1, 2, 3, 4, 5, 6],
    bar: 6,
    step: 0.36,
    rhythms: WALTZ,
    chords: [
      [0, 6, 3, 0],
      [0, 3, 6, 4],
      [2, 6, 3, 0],
    ],
    plucked: 'harp',
    lead: 'flute',
    drone: false,
  },
  // Five notes, a drone like the pipes, and chords that step between home and the one below
  'GB-SCT': {
    kind: 'air',
    level: 1,
    root: 52,
    mode: MIXOLYDIAN,
    pool: [0, 1, 2, 4, 5],
    bar: 8,
    step: 0.3,
    rhythms: SNAP,
    chords: [
      [0, 0, 6, 0],
      [0, 6, 0, 6],
      [0, 3, 0, 6],
    ],
    plucked: 'harp',
    lead: 'flute',
    drone: true,
  },
  // The harp has the tune as well
  'GB-WLS': {
    kind: 'air',
    level: 1.8,
    root: 53,
    mode: MAJOR,
    pool: [0, 1, 2, 3, 4, 5, 6],
    bar: 6,
    step: 0.34,
    rhythms: WALTZ,
    chords: [
      [0, 3, 4, 0],
      [0, 5, 3, 4],
      [5, 3, 0, 4],
    ],
    plucked: 'harp',
    lead: 'harp',
    drone: false,
  },
  // A jig at walking pace, on a whistle
  'GB-NIR': {
    kind: 'air',
    level: 1,
    root: 50,
    mode: MIXOLYDIAN,
    pool: [0, 1, 2, 3, 4, 5, 6],
    bar: 6,
    step: 0.27,
    rhythms: JIG,
    chords: [
      [0, 0, 6, 0],
      [0, 3, 6, 4],
      [0, 6, 3, 0],
    ],
    plucked: 'harp',
    lead: 'flute',
    drone: true,
  },
  // Lyres are played across much of Kenya, and flutes and shakers with them
  KE: {
    kind: 'round',
    level: 0.85,
    root: 55,
    step: 0.19,
    low: [-5, 0, 2, 4],
    high: [7, 9, 12, 14],
    lows: [
      [0, 3, 6, 8, 10],
      [0, 2, 5, 7, 9],
      [0, 3, 5, 8, 10],
    ],
    highs: [
      [1, 4, 7, 11],
      [4, 6, 11],
      [1, 6, 10],
    ],
    drum: [0, 6],
    bell: [0, 4, 8],
    plucked: 'lyre',
  },
  // Round Lake Victoria it's the Luo nyatiti, in its usual tuning of eight strings: A, B, D, E,
  // E, G sharp, A and B. An ankle bell keeps three beats against the drum's two
  'KE-08': {
    kind: 'round',
    level: 0.62,
    root: 57,
    step: 0.17,
    low: [-12, -10, -7, -5],
    high: [7, 11, 12, 14],
    lows: [
      [0, 2, 4, 6, 9, 10],
      [0, 3, 4, 6, 8, 10],
    ],
    highs: [
      [1, 5, 7, 11],
      [2, 5, 8, 11],
    ],
    drum: [0, 6],
    bell: [0, 4, 8],
    plucked: 'lyre',
  },
  // The Swahili coast shares its taarab, and its oud, with Arabia
  'KE-18': {
    kind: 'round',
    level: 0.78,
    root: 50,
    step: 0.2,
    low: [0, 1, 4, 5, 7],
    high: [8, 10, 12, 13],
    lows: [
      [0, 3, 4, 6, 9, 10],
      [0, 2, 3, 6, 8, 9],
    ],
    highs: [
      [5, 11],
      [1, 7, 11],
    ],
    drum: [0, 4, 6, 10],
    bell: [],
    plucked: 'oud',
  },
}
TRADITIONS['KE-09'] = TRADITIONS['KE-08'] as Tradition
TRADITIONS['KE-T2'] = TRADITIONS['KE-18'] as Tradition

export function traditionOf(id: string): Tradition | undefined {
  const [best] = Object.keys(TRADITIONS)
    .filter((each) => id.startsWith(each))
    .sort((a, b) => b.length - a.length)
  return best ? TRADITIONS[best] : undefined
}

export type Mood = {
  /** How many of the notes are played, from 0 to 1 */
  full: number
  /** How fast. 1 is as written */
  pace: number
  /** Semitones up or down */
  shift: number
  /** How far away the walls are, from 0 to 1 */
  echo: number
  drone?: boolean
  drums?: boolean
  /** Swaps in for the usual strings */
  plucked?: Partial<Record<Tradition['kind'], Pluck>>
}

/** By landscape. Only ones in open places, and the tests say if one is missing. */
export const MOODS: Record<string, Mood> = {
  savanna: { full: 0.62, pace: 0.9, shift: 0, echo: 0.42 },
  rainforest: { full: 0.85, pace: 1, shift: 0, echo: 0.3, plucked: { round: 'bars' } },
  broadleaf: { full: 0.75, pace: 1, shift: 0, echo: 0.28 },
  conifer: { full: 0.55, pace: 0.85, shift: -5, echo: 0.45, drone: true },
  town: { full: 0.95, pace: 1.14, shift: 0, echo: 0.16, drums: true },
  inshore: { full: 0.6, pace: 0.9, shift: 0, echo: 0.38, drone: true },
  offshore: { full: 0.45, pace: 0.8, shift: -5, echo: 0.5, drone: true },
}

/** At night there's less of it, slower, and nobody drums. */
export function moodFor(biome: string, night: boolean): Mood {
  const mood = MOODS[biome] ?? { full: 0.7, pace: 1, shift: 0, echo: 0.3 }
  if (!night) return mood
  return { ...mood, full: mood.full * 0.7, pace: mood.pace * 0.86, drums: false }
}
