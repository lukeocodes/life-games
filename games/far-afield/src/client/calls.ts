import type { Season } from '../art/palette.ts'
import { livesAt, type When } from '../play/meet.ts'
import type { SpotKind } from '../play/spots.ts'
import type { AnimalSeed, MapSeed } from '../seeds/types.ts'

/**
 * Animals calling a long way off, for company. Nobody can walk to one of these, so they mustn't be
 * mistaken for a bird that's really there. Those sing above 1,500 Hz, clearly, from one side. These
 * stay below it, faint and echoing, from nowhere in particular.
 */

/** One sound of a call: when it starts and how long it is in seconds, and the pitches it goes through */
type Part = [at: number, long: number, hertz: number[], loud?: number]
export type Call = {
  /** `coo` is a soft whistle, `rough` is a growl or a caw */
  voice: 'coo' | 'rough'
  /** What brings it level with the others, as ears hear it. Low ones need the most */
  loud: number
  parts: Part[]
  /** What it leans towards when it's rough, like the shape of a mouth */
  mouth?: number
  /** Next to the others, how often it's picked */
  often: number
  /** Seconds before the same one calls again */
  rest: number
  when?: When[]
  seasons?: Season[]
  /** Heard from a boat near the shore as well */
  boat?: boolean
}

const times = (n: number, gap: number, parts: Part[]): Part[] =>
  Array.from({ length: n }, (_, i) =>
    parts.map(([at, ...rest]): Part => [at + i * gap, ...rest]),
  ).flat()

/** Moans, then roars, then grunts that tail off */
const ROAR: Part[] = [
  [0, 1.1, [90, 130, 100], 0.3],
  [2, 1.4, [100, 170, 110], 0.55],
  [4.3, 1.9, [110, 205, 185, 105], 1],
  [6.9, 1.8, [110, 200, 180, 100], 1],
  [9.3, 1.5, [105, 180, 100], 0.85],
  ...Array.from(
    { length: 8 },
    (_, i): Part => [11.4 + i * 0.95, 0.42, [100, 140, 85], 0.7 - i * 0.07],
  ),
]
const crow = (hertz: number, n: number, mouth = 1150): Call => ({
  voice: 'rough',
  loud: 2.2,
  mouth,
  parts: times(n, 0.62, [[0, 0.32, [hertz * 0.92, hertz, hertz * 0.85], 0.6]]),
  often: 2,
  rest: 60,
  when: ['day', 'dusk'],
})
const colobus: Call = {
  voice: 'rough',
  loud: 2.3,
  mouth: 480,
  parts: times(3, 1.9, times(9, 0.085, [[0, 0.06, [95, 75], 0.8]])),
  often: 2,
  rest: 110,
  when: ['dusk', 'day'],
}

/** By the animal's id. It's only heard on maps where it lives, when it's about. */
export const CALLS: Record<string, Call> = {
  // The UK
  'common-wood-pigeon': {
    voice: 'coo',
    loud: 1.8,
    parts: times(3, 2.5, [
      [0, 0.24, [430, 450]],
      [0.34, 0.52, [470, 500, 460]],
      [0.98, 0.42, [450, 470, 440]],
      [1.55, 0.2, [440, 450]],
      [1.83, 0.24, [440, 425]],
    ]),
    often: 4,
    rest: 50,
    when: ['day', 'dusk'],
  },
  'eurasian-collared-dove': {
    voice: 'coo',
    loud: 2.1,
    parts: times(4, 1.6, [
      [0, 0.22, [500, 520]],
      [0.3, 0.55, [540, 580, 540]],
      [0.98, 0.22, [510, 490]],
    ]),
    often: 2,
    rest: 80,
    when: ['day', 'dusk'],
  },
  'common-cuckoo': {
    voice: 'coo',
    loud: 1.8,
    parts: times(6, 1.25, [
      [0, 0.15, [680, 660]],
      [0.34, 0.24, [550, 540]],
    ]),
    often: 3,
    rest: 120,
    when: ['day', 'dusk'],
    seasons: ['spring', 'summer'],
  },
  'tawny-owl': {
    voice: 'coo',
    loud: 0.9,
    parts: [
      [0, 0.8, [750, 850, 760]],
      [4, 0.13, [760, 740], 0.5],
      ...Array.from(
        { length: 9 },
        (_, i): Part => [4.55 + i * 0.09, 0.1, [780, 830, 780], 0.4 + i * 0.05],
      ),
      [5.36, 0.7, [830, 850, 740]],
    ],
    often: 4,
    rest: 55,
    when: ['night'],
  },
  'long-eared-owl': {
    voice: 'coo',
    loud: 3,
    parts: times(5, 2.6, [[0, 0.42, [395, 410, 385]]]),
    often: 2,
    rest: 70,
    when: ['night'],
  },
  'red-fox': {
    voice: 'rough',
    loud: 1.5,
    mouth: 950,
    parts: times(3, 0.55, [[0, 0.24, [480, 620, 430], 0.8]]),
    often: 2,
    rest: 60,
    when: ['night'],
  },
  'eurasian-bittern': {
    voice: 'coo',
    loud: 8,
    parts: times(4, 2, [
      [0, 0.12, [150, 160], 0.3],
      [0.4, 0.75, [165, 170, 160]],
    ]),
    often: 2,
    rest: 120,
    when: ['dusk'],
    seasons: ['spring', 'summer'],
  },
  'red-deer': {
    voice: 'rough',
    loud: 1.2,
    mouth: 520,
    parts: [
      [0, 2.3, [120, 190, 210, 130]],
      [3, 1.4, [120, 175, 110], 0.8],
      [4.9, 0.8, [115, 150, 100], 0.6],
    ],
    often: 5,
    rest: 80,
    when: ['dusk'],
    seasons: ['autumn'],
  },
  'carrion-crow': crow(480, 3),
  'hooded-crow': crow(470, 3),
  rook: { ...crow(410, 2, 950), often: 3 },
  'common-raven': crow(260, 2, 820),
  'european-herring-gull': {
    voice: 'rough',
    loud: 1.2,
    mouth: 1250,
    parts: [
      [0, 0.75, [700, 950, 800], 0.5],
      ...times(6, 0.36, [[1.2, 0.26, [760, 1020, 820], 0.6]]),
    ],
    often: 4,
    rest: 40,
    when: ['day', 'dusk'],
    boat: true,
  },
  'grey-seal': {
    voice: 'coo',
    loud: 1.5,
    parts: [
      [0, 1.8, [260, 390, 420, 300]],
      [2.4, 2.2, [280, 430, 350, 260], 0.8],
    ],
    often: 2,
    rest: 120,
    boat: true,
  },
  // Kenya
  lion: {
    voice: 'rough',
    loud: 1.2,
    mouth: 420,
    parts: ROAR,
    often: 4,
    rest: 170,
    when: ['dusk', 'night'],
  },
  'spotted-hyena': {
    voice: 'coo',
    loud: 1.6,
    parts: times(4, 3.1, [[0, 1.7, [240, 270, 330, 760, 420]]]),
    often: 4,
    rest: 90,
    when: ['dusk', 'night'],
  },
  'verreaux-s-eagle-owl': {
    voice: 'rough',
    loud: 2.4,
    mouth: 300,
    parts: [
      [0, 0.3, [125, 115], 0.8],
      [0.55, 0.3, [125, 112], 0.8],
      [1.2, 0.5, [120, 105]],
    ],
    often: 2,
    rest: 80,
    when: ['night'],
  },
  'african-wood-owl': {
    voice: 'coo',
    loud: 2.3,
    parts: [
      [0, 0.14, [410, 400], 0.7],
      [0.3, 0.14, [410, 400], 0.8],
      [0.62, 0.32, [420, 450, 400]],
      [1.05, 0.13, [410, 395], 0.8],
      [1.28, 0.13, [400, 385], 0.7],
      [1.52, 0.2, [395, 370], 0.6],
    ],
    often: 4,
    rest: 45,
    when: ['night'],
  },
  hippopotamus: {
    voice: 'rough',
    loud: 1.9,
    mouth: 330,
    parts: [[0, 1.1, [170, 200, 140], 0.7], ...times(5, 0.48, [[1.4, 0.24, [115, 95], 0.9]])],
    often: 2,
    rest: 130,
    when: ['dusk', 'night'],
  },
  'ring-necked-dove': {
    voice: 'coo',
    loud: 1.7,
    parts: times(6, 1.15, [
      [0, 0.14, [560, 590]],
      [0.22, 0.36, [620, 660, 600]],
      [0.66, 0.2, [590, 560], 0.7],
    ]),
    often: 5,
    rest: 35,
    when: ['day', 'dusk'],
  },
  'laughing-dove': {
    voice: 'coo',
    loud: 1.6,
    parts: [0, 0.2, 0.42, 0.6, 0.82].map(
      (at, i): Part => [at, 0.15, [[600, 680, 700, 640, 600][i] as number, 610]],
    ),
    often: 3,
    rest: 40,
    when: ['day', 'dusk'],
  },
  'emerald-spotted-wood-dove': {
    voice: 'coo',
    loud: 1.3,
    // Slow to start, then faster and lower, like a ball dropped on the ground
    parts: Array.from({ length: 14 }, (_, i): Part => {
      const at = i < 3 ? i * 0.75 : 2 + 3.4 * (1 - 0.86 ** (i - 2))
      return [at, i < 3 ? 0.3 : 0.13, [640 - i * 8, 625 - i * 9], 1 - i * 0.05]
    }),
    often: 3,
    rest: 70,
    when: ['day'],
  },
  'red-chested-cuckoo': {
    voice: 'coo',
    loud: 1.1,
    parts: times(5, 1.7, [
      [0, 0.17, [1230, 1260]],
      [0.27, 0.17, [1110, 1130]],
      [0.54, 0.3, [960, 940]],
    ]),
    often: 5,
    rest: 80,
    when: ['day', 'dusk'],
    seasons: ['rains'],
  },
  'hadada-ibis': {
    voice: 'rough',
    loud: 1.6,
    mouth: 900,
    parts: times(3, 0.95, [
      [0, 0.22, [420, 560], 0.6],
      [0.27, 0.42, [600, 520, 400], 0.7],
    ]),
    often: 2,
    rest: 100,
    when: ['dusk'],
  },
  'southern-ground-hornbill': {
    voice: 'coo',
    loud: 4.8,
    parts: times(3, 1.9, [
      [0, 0.18, [190, 195]],
      [0.3, 0.18, [190, 195]],
      [0.6, 0.5, [205, 215, 180]],
    ]),
    often: 3,
    rest: 110,
    when: ['dusk'],
  },
  'guereza-colobus': colobus,
  'angolan-colobus': colobus,
}

const SPOTS: SpotKind[] = ['grass', 'open', 'tree', 'song', 'water', 'shore', 'town', 'flowers']

/** What could be calling from far off here, now. Birds shelter from heavy rain. */
export function callers(
  animals: AnimalSeed[],
  map: MapSeed,
  { when, day, season }: { when: When; day: number; season: Season },
): string[] {
  const here = new Set(
    SPOTS.flatMap((kind) => livesAt(animals, map, kind, when, day).map(({ id }) => id)),
  )
  // Out at sea there's nobody near enough
  if (map.biome === 'offshore') return []
  return Object.keys(CALLS).filter((id) => {
    const { when: hours, seasons, boat } = CALLS[id] as Call
    return (
      (map.biome !== 'inshore' || boat) &&
      here.has(id) &&
      (!hours || hours.includes(when)) &&
      (!seasons || seasons.includes(season))
    )
  })
}

/** Pick who's next, leaving out anyone who has called too lately. */
export function nextCaller(
  who: string[],
  now: number,
  last: Map<string, number>,
  chance: () => number,
): string | undefined {
  const ready = who.filter((id) => now - (last.get(id) ?? -Infinity) >= (CALLS[id] as Call).rest)
  let n = chance() * ready.reduce((sum, id) => sum + (CALLS[id] as Call).often, 0)
  return ready.find((id) => {
    n -= (CALLS[id] as Call).often
    return n < 0
  })
}

/** How many seconds it goes on */
export const longOf = ({ parts }: Call) => Math.max(...parts.map(([at, long]) => at + long))

/** Play one, into something that makes it sound far away. */
export function call(
  audio: BaseAudioContext,
  { voice, loud: level, parts, mouth = 600 }: Call,
  noise: AudioBuffer,
  into: AudioNode,
  at: number,
) {
  for (const [from, long, hertz, loud = 0.8] of parts) {
    const start = at + from
    const gain = audio.createGain()
    gain.gain.setValueAtTime(0, start)
    gain.gain.linearRampToValueAtTime(loud * level, start + long * 0.28)
    gain.gain.setValueAtTime(loud * level, start + long * 0.55)
    gain.gain.linearRampToValueAtTime(0, start + long)
    const glide = (one: OscillatorNode, by: number) => {
      hertz.forEach((hz, i) => {
        if (i)
          one.frequency.linearRampToValueAtTime(hz * by, start + (long * i) / (hertz.length - 1))
        else one.frequency.setValueAtTime(hz * by, start)
      })
      one.start(start)
      one.stop(start + long + 0.02)
      return one
    }
    const part = (node: AudioNode, amount: number, to: AudioNode) => {
      const some = audio.createGain()
      some.gain.value = amount
      node.connect(some).connect(to)
      return some
    }
    if (voice === 'coo') {
      part(glide(audio.createOscillator(), 1), 0.2, gain)
      part(glide(audio.createOscillator(), 2), 0.018, gain)
      gain.connect(into)
      continue
    }
    // A growl is a buzz that shakes, with breath in it, shaped by a throat
    const throat = audio.createBiquadFilter()
    throat.type = 'bandpass'
    throat.frequency.value = mouth
    throat.Q.value = 0.9
    const shake = audio.createGain()
    shake.gain.value = 0.7
    for (const [by, amount] of [
      [1, 0.42],
      [1.013, 0.3],
      [0.5, 0.2],
    ] as const) {
      const buzz = glide(audio.createOscillator(), by)
      buzz.type = 'sawtooth'
      part(buzz, amount, shake)
    }
    const breath = audio.createBufferSource()
    breath.buffer = noise
    breath.loop = true
    const rasp = audio.createGain()
    rasp.gain.value = 1.1
    breath.connect(rasp).connect(shake.gain)
    part(breath, 0.35, shake)
    breath.start(start, (from * 0.37) % 2)
    breath.stop(start + long + 0.02)
    shake.connect(throat).connect(gain).connect(into)
  }
}
