/**
 * How music goes in each part of an open country, and how each landscape changes it. These are
 * ingredients rather than tunes: `compose.ts` writes something new from them every time. Each one
 * starts as a description in `briefs.ts`, and README.md here says how to write one.
 */

export type Pluck = 'harp' | 'lyre' | 'oud' | 'bars'
/** Anything that can hold a note */
export type Held = 'flute' | 'reed' | 'pipes' | 'voices'

type Shared = {
  /** The note everything comes home to, as a MIDI number */
  root: number
  /** Seconds for the shortest step */
  step: number
  /** Turns it up or down, so they all come out about as loud as each other */
  level: number
}
/** A slow air: a melody in phrases, over chords */
export type Air = Shared & {
  kind: 'air'
  /** Each is seven notes, in semitones above the root. A piece picks one and stays in it */
  modes: number[][]
  /** Which of the seven the melody uses */
  pool: number[]
  /** Steps in a bar, and ways to fill one */
  bar: number
  rhythms: number[][]
  /** The chord for each bar of a phrase, as notes of the mode */
  chords: number[][]
  /** What carries the melody */
  lead: Held | Pluck
  /** What plays the chords, if anything does */
  under?: Held | 'harp'
  drone?: boolean
  /** Steps with a soft drum and a shaker, even out in the country */
  beat?: { drum: number[]; shaker: number[] }
  /** Who sings every other bar back to whoever's leading */
  answers?: Held
  /** How often a long note gets a quick one before it, from 0 to 1 */
  graces: number
  /** Its tunes start high and fall, like a call across a valley */
  falls?: boolean
}
/** A pattern that goes round and round, with two hands that fit between each other */
export type Round = Shared & {
  kind: 'round'
  plucked: Pluck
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
  // A country dance slowed down, on a concertina, in the old mode of a lot of English songs
  GB: {
    kind: 'air',
    level: 1.45,
    root: 50,
    modes: [DORIAN, MAJOR],
    graces: 0.15,
    pool: [0, 1, 2, 3, 4, 5, 6],
    bar: 6,
    step: 0.36,
    rhythms: WALTZ,
    chords: [
      [0, 6, 3, 0],
      [0, 3, 6, 4],
      [2, 6, 3, 0],
    ],
    lead: 'reed',
    under: 'reed',
  },
  // Small pipes, on five notes over their drone
  'GB-SCT': {
    kind: 'air',
    level: 1.2,
    root: 52,
    modes: [MIXOLYDIAN],
    graces: 0.55,
    pool: [0, 1, 2, 4, 5],
    bar: 8,
    step: 0.3,
    rhythms: SNAP,
    chords: [
      [0, 0, 6, 0],
      [0, 6, 0, 6],
      [0, 3, 0, 6],
    ],
    lead: 'pipes',
    drone: true,
  },
  // The harp has the tune, over a choir
  'GB-WLS': {
    kind: 'air',
    level: 1.1,
    root: 53,
    modes: [MAJOR],
    graces: 0.1,
    pool: [0, 1, 2, 3, 4, 5, 6],
    bar: 6,
    step: 0.34,
    rhythms: WALTZ,
    chords: [
      [0, 3, 4, 0],
      [0, 5, 3, 4],
      [5, 3, 0, 4],
    ],
    lead: 'harp',
    under: 'voices',
  },
  // A jig at walking pace: a whistle, a concertina and a soft drum
  'GB-NIR': {
    kind: 'air',
    level: 0.6,
    root: 50,
    modes: [MIXOLYDIAN, MAJOR, DORIAN],
    graces: 0.5,
    pool: [0, 1, 2, 3, 4, 5, 6],
    bar: 6,
    step: 0.27,
    rhythms: JIG,
    chords: [
      [0, 0, 6, 0],
      [0, 3, 6, 4],
      [0, 6, 3, 0],
    ],
    lead: 'flute',
    under: 'reed',
    beat: { drum: [0, 3], shaker: [] },
  },
  // A flute calls and a few people sing back, over a drum and a shaker
  KE: {
    kind: 'air',
    level: 0.85,
    root: 48,
    modes: [MAJOR],
    graces: 0.2,
    pool: [0, 1, 2, 4, 5],
    bar: 12,
    step: 0.2,
    rhythms: [[3, 3, 6], [2, 1, 3, 6], [5, 1, 6], [3, 2, 1, 6], [4, 2, 3, 3], [12]],
    chords: [
      [0, 0, 4, 0],
      [0, 4, 0, 0],
      [0, 1, 4, 0],
    ],
    lead: 'flute',
    answers: 'voices',
    // Two against three, which is at the heart of a lot of East African drumming
    beat: { drum: [0, 6], shaker: [0, 4, 8] },
    falls: true,
  },
  // Round Lake Victoria it's the Luo nyatiti, in its usual tuning of eight strings: A, B, D, E,
  // E, G sharp, A and B. An ankle bell keeps three beats against the drum's two
  'KE-08': {
    kind: 'round',
    level: 1.1,
    root: 57,
    step: 0.24,
    low: [-12, -10, -7, -5],
    high: [7, 11, 12, 14],
    lows: [
      [0, 2, 4, 6, 9, 10],
      [0, 3, 4, 6, 8, 10],
      [0, 2, 6, 8],
      [0, 4, 6, 9],
    ],
    highs: [
      [1, 5, 7, 11],
      [2, 5, 8, 11],
    ],
    drum: [0, 6],
    bell: [0, 4, 8],
    plucked: 'lyre',
  },
  // The coast forests are Mijikenda country, with wooden bars, a flute and shakers
  'KE-18': {
    kind: 'round',
    level: 1,
    root: 55,
    step: 0.25,
    low: [-5, 0, 2, 4],
    high: [7, 9, 12, 14],
    lows: [
      [0, 3, 6, 8, 10],
      [0, 2, 5, 7, 9],
      [0, 3, 5, 8],
      [0, 4, 7, 9],
    ],
    highs: [
      [1, 4, 7, 11],
      [4, 6, 11],
      [1, 6, 10],
    ],
    drum: [0, 6],
    bell: [0, 4, 8],
    plucked: 'bars',
  },
  // Mombasa shares its taarab, and its oud, with Arabia
  'KE-T2': {
    kind: 'round',
    level: 1.1,
    root: 50,
    step: 0.26,
    low: [0, 1, 4, 5, 7],
    high: [8, 10, 12, 13],
    lows: [
      [0, 3, 4, 6, 9, 10],
      [0, 2, 3, 6, 8, 9],
      [0, 3, 6, 8],
      [0, 4, 6, 7, 9],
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
  night?: boolean
}

/** By landscape. Only ones in open places, and the tests say if one is missing. */
export const MOODS: Record<string, Mood> = {
  savanna: { full: 0.62, pace: 0.9, shift: 0, echo: 0.42 },
  rainforest: { full: 0.85, pace: 1, shift: 0, echo: 0.3 },
  broadleaf: { full: 0.75, pace: 1, shift: 0, echo: 0.28 },
  conifer: { full: 0.55, pace: 0.85, shift: -5, echo: 0.45, drone: true },
  farmland: { full: 0.75, pace: 1.02, shift: 0, echo: 0.24 },
  grassland: { full: 0.7, pace: 0.98, shift: 0, echo: 0.3 },
  downland: { full: 0.65, pace: 0.95, shift: 0, echo: 0.34 },
  heath: { full: 0.62, pace: 0.94, shift: 0, echo: 0.34 },
  moorland: { full: 0.5, pace: 0.85, shift: -5, echo: 0.48, drone: true },
  mountain: { full: 0.48, pace: 0.82, shift: -5, echo: 0.55, drone: true },
  fen: { full: 0.6, pace: 0.9, shift: 0, echo: 0.36 },
  'sea-cliff': { full: 0.58, pace: 0.92, shift: 0, echo: 0.42, drone: true },
  'temperate-rainforest': { full: 0.7, pace: 0.92, shift: 0, echo: 0.36 },
  town: { full: 0.8, pace: 1.05, shift: 0, echo: 0.16, drums: true },
  inshore: { full: 0.6, pace: 0.9, shift: 0, echo: 0.38, drone: true },
  offshore: { full: 0.45, pace: 0.8, shift: -5, echo: 0.5, drone: true },
}

/** At night there's less of it, slower, and nobody drums. */
export function moodFor(biome: string, night: boolean): Mood {
  const mood = MOODS[biome] ?? { full: 0.7, pace: 1, shift: 0, echo: 0.3 }
  if (!night) return mood
  return { ...mood, full: mood.full * 0.7, pace: mood.pace * 0.86, drums: false, night: true }
}
