import type { Instrument, Score, Syllable } from './perform.ts'
import type { Throat } from './throat.ts'

/** Animals tuned by hand against recordings of real ones. All the others are in `sounds.csv`. */
export type Tuned = { score: Score; throat?: Throat }

const again = (n: number, one: (i: number) => Syllable) =>
  Array.from({ length: n }, (_, i) => one(i))

const OCARINA: Instrument = {
  tone: [1, 0.09, 0.05, 0.01],
  breath: 0.11,
  around: 2.5,
  tongue: [0.05, 0.09],
}
const CUPPED_HANDS: Instrument = {
  tone: [1, 0.012, 0.006],
  breath: 0.07,
  around: 4,
  tongue: [0.06, 0.12],
}
const CUCKOO_PIPE: Instrument = {
  tone: [1, 0.03, 0.01],
  breath: 0.035,
  around: 5,
  tongue: [0.02, 0.05],
}
const HIGH_OBOE: Instrument = {
  tone: [1, 0.24, 0.1, 0.02],
  breath: 0.06,
  around: 4,
  rough: [0.16, 60],
  push: 1.3,
  tongue: [0.012, 0.05],
}
const RECORDER: Instrument = {
  tone: [1, 0.09, 0.02],
  breath: 0.05,
  around: 6,
  rough: [0.08, 70],
  tongue: [0.025, 0.06],
}
const CUICA: Instrument = {
  tone: [1, 0.15, 0.06, 0.02],
  breath: 0.08,
  around: 4,
  rough: [0.16, 41],
  tongue: [0.12, 0.05],
}
const TIN_WHISTLE: Instrument = {
  tone: [1, 0.06, 0.02],
  breath: 0.08,
  around: 6,
  tongue: [0.008, 0.02],
}

export const TUNED: Record<string, Tuned> = {
  'rock-pigeon': {
    score: {
      plays: OCARINA,
      tempo: 126,
      times: 3,
      gap: 1.2,
      phrase: [
        { pitch: 'D4', beats: 0.5, rest: 0.1, loud: 0.5 },
        { pitch: 'D4 F4 F4 E4', beats: 1.5, rest: 0.08, loud: 1, flutter: [24, 0.25] },
        { pitch: 'D4', beats: 0.25, rest: 0.03, loud: 0.65, flutter: [26, 0.8] },
        { pitch: 'D4 Eb4 D4', beats: 0.45, rest: 0.08, loud: 0.7, flutter: [26, 0.75] },
        { pitch: 'D4 D4 C4', beats: 1, loud: 0.6, shape: 'fade' },
      ],
    },
  },
  'tawny-owl': {
    score: {
      plays: CUPPED_HANDS,
      tempo: 60,
      phrase: [
        { pitch: 'G5 A5 A5 G#5 F5', beats: 0.9, rest: 3.3 },
        { pitch: 'F#5 F#5', beats: 0.11, rest: 0.55, loud: 0.4 },
        {
          pitch: 'F#5 G5 G#5',
          beats: 0.55,
          loud: 0.65,
          shape: 'rise',
          flutter: [11, 0.8],
          vibrato: [11, 0.3],
        },
        { pitch: 'G#5 A5 A5 G#5 F5', beats: 1.05, loud: 1 },
      ],
    },
  },
  'common-cuckoo': {
    score: {
      plays: CUCKOO_PIPE,
      tempo: 60,
      times: 6,
      gap: 0.82,
      phrase: [
        { pitch: 'C#5 D5 D5 C#5', beats: 0.13, rest: 0.15, loud: 1 },
        { pitch: 'B4 B4 B4 Bb4', beats: 0.23, loud: 0.95, shape: 'hold' },
      ],
    },
  },
  'european-herring-gull': {
    score: {
      plays: HIGH_OBOE,
      tempo: 60,
      phrase: [
        ...again(3, () => ({
          pitch: 'D#6 E6 E6 D6 C#6',
          beats: 0.17,
          rest: 0.2,
          loud: 0.6,
          shape: 'hold',
        })),
        { pitch: 'D6 F#6 F#6 G6 F6', beats: 0.3, rest: 0.26, loud: 0.8, shape: 'hold' },
        { pitch: 'D6 G6 G6 G6 F6 D6', beats: 0.27, rest: 0.18, loud: 1, shape: 'hold' },
        ...again(8, (i) => ({
          pitch: i < 5 ? 'D#6 E6 F6 F#6 C#6' : 'D#6 E6 E6 C#6',
          beats: 0.15,
          rest: 0.18 + i * 0.006,
          loud: 0.85 - i * 0.07,
          shape: 'hold',
        })),
      ],
    },
  },
  yellowhammer: {
    score: {
      plays: TIN_WHISTLE,
      tempo: 60,
      phrase: [
        ...again(8, (i) => ({
          pitch: 'D8 D8 F8 F8',
          beats: 0.115,
          rest: 0.05,
          loud: 0.25 + i * 0.07,
          shape: 'hold',
        })),
        { pitch: 'D8 D8', beats: 0.5, rest: 0.12, loud: 0.6, shape: 'hold' },
        { pitch: 'G#8 G#8 A8 A#8', beats: 0.55, loud: 0.85, shape: 'swell' },
      ],
    },
  },
  'african-fish-eagle': {
    score: {
      plays: RECORDER,
      tempo: 60,
      phrase: [
        { pitch: 'D#6 E6 E6 D6', beats: 0.24, rest: 0.36, loud: 0.75 },
        { pitch: 'E6 G6 G6 G6 F6 D6', beats: 0.5, rest: 0.34, loud: 1, shape: 'hold' },
        { pitch: 'E6 F#6 F#6 D#6', beats: 0.3, rest: 0.1, loud: 0.95, shape: 'hold' },
        { pitch: 'D#6 E6 E6 D6', beats: 0.26, rest: 0.34, loud: 0.75, shape: 'hold' },
        { pitch: 'F6 G6 F#6 E6', beats: 0.24, rest: 0.4, loud: 0.65, shape: 'hold' },
        { pitch: 'E6 F6 E6', beats: 0.18, loud: 0.4, shape: 'hold' },
      ],
    },
  },
  'spotted-hyena': {
    score: {
      plays: CUICA,
      tempo: 60,
      times: 4,
      gap: 3,
      phrase: [{ pitch: 'F4 F#4 G4 G4 G#4 B4 E5', beats: 1.55, shape: 'rise' }],
    },
  },
  lion: {
    score: {
      plays: CUICA,
      tempo: 60,
      phrase: [
        { pitch: 'C3 D3 C3 G2', beats: 0.8, rest: 1.5, loud: 0.4 },
        { pitch: 'C3 E3 D#3 D3 C3 C2', beats: 1.15, rest: 1.7, loud: 0.85 },
        { pitch: 'C3 F3 F3 E3 D3 C2', beats: 1.4, rest: 1.6, loud: 1 },
        { pitch: 'C3 F3 E3 D3 C#3 C2', beats: 1.25, rest: 1.35, loud: 1 },
        { pitch: 'C3 E3 D#3 D3 C2', beats: 1.05, rest: 1.05, loud: 0.95 },
        { pitch: 'C3 D#3 D3 C#3 D2', beats: 0.8, rest: 1, loud: 0.85 },
        ...again(7, (i) => ({
          pitch: 'B2 D3 C3 E2',
          beats: 0.58 - i * 0.025,
          rest: 0.9,
          loud: 0.8 - i * 0.075,
        })),
      ],
    },
    throat: {
      long: 50,
      breath: 0.45,
      rough: 0.6,
      double: 0.45,
      tear: [0.15, 0.1, 0.25, 0.6, 1, 1],
      dull: 0.6,
      push: 0.4,
      mouths: [
        [0, 0.07, 0],
        [0.035, 0.24, 0.35, 0.32, 0.07],
        [0.035, 0.32, 0.42, 0.35, 0.07],
        [0.035, 0.32, 0.42, 0.35, 0.07],
        [0.035, 0.28, 0.35, 0.07],
        [0.035, 0.24, 0.28, 0.07],
        [0.035, 0.21, 0.07],
      ],
    },
  },
}
