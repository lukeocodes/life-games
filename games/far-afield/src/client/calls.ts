import type { Season } from '../art/palette.ts'
import { livesAt, type When } from '../play/meet.ts'
import type { SpotKind } from '../play/spots.ts'
import type { AnimalSeed, MapSeed } from '../seeds/types.ts'

/**
 * Animals calling a long way off, for company. Nobody can walk to one of these, so they mustn't be
 * mistaken for a bird that's really there. That one's clear, and from one side. These are faint and
 * echoing, from nowhere in particular, and never the same kind as a bird singing close by.
 */

type Habit = {
  /** Next to the others, how often it's picked */
  often?: number
  /** Seconds before the same one calls again */
  rest?: number
  when?: When[]
  seasons?: Season[]
  /** Heard from a boat near the shore as well */
  boat?: boolean
}
export type Caller = { animal: AnimalSeed; often: number; rest: number }

const DAY: When[] = ['day', 'dusk']
const LATE: When[] = ['dusk', 'night']
const BREEDING: Season[] = ['spring', 'summer']

/** The ones that people know a place by, and any that only call at some times. By the animal's id. */
export const HABITS: Record<string, Habit> = {
  // The UK
  'common-wood-pigeon': { often: 4, rest: 50 },
  'eurasian-collared-dove': { often: 2 },
  'common-cuckoo': { often: 3, rest: 120, when: DAY, seasons: BREEDING },
  'tawny-owl': { often: 4, rest: 55, when: ['night'] },
  'long-eared-owl': { often: 2, rest: 70, when: ['night'] },
  'red-fox': { often: 2, rest: 60, when: ['night'] },
  'eurasian-bittern': { often: 2, rest: 120, when: ['dusk'], seasons: BREEDING },
  'red-deer': { often: 5, rest: 80, when: ['dusk'], seasons: ['autumn'] },
  'carrion-crow': { often: 2, rest: 60 },
  'hooded-crow': { often: 2, rest: 60 },
  rook: { often: 3, rest: 60 },
  'common-raven': { often: 2, rest: 60 },
  'european-herring-gull': { often: 4, rest: 40, when: DAY, boat: true },
  'grey-seal': { often: 2, rest: 120, boat: true },
  // Kenya
  lion: { often: 4, rest: 170, when: LATE },
  'spotted-hyena': { often: 4, rest: 90, when: LATE },
  'verreaux-s-eagle-owl': { often: 2, rest: 80, when: ['night'] },
  'african-wood-owl': { often: 4, rest: 45, when: ['night'] },
  hippopotamus: { often: 2, rest: 130, when: LATE },
  'ring-necked-dove': { often: 5, rest: 35 },
  'laughing-dove': { often: 3, rest: 40 },
  'emerald-spotted-wood-dove': { often: 3, rest: 70, when: ['day'] },
  'red-chested-cuckoo': { often: 5, rest: 80, when: DAY, seasons: ['rains'] },
  'hadada-ibis': { often: 2, rest: 100, when: ['dusk'] },
  'southern-ground-hornbill': { often: 3, rest: 110, when: ['dusk'] },
  'guereza-colobus': { often: 2, rest: 110, when: DAY },
  'angolan-colobus': { often: 2, rest: 110, when: DAY },
  'african-fish-eagle': { often: 3, rest: 100, when: DAY },
}

const SPOTS: SpotKind[] = [
  'grass',
  'open',
  'tree',
  'song',
  'water',
  'shore',
  'town',
  'pet',
  'pen',
  'flowers',
]

/** In metres. Anything quieter is never heard from far off, unless it has a habit above */
const CARRIES = 500
const carries = ({ id, sound }: AnimalSeed): boolean =>
  !!sound && (!!HABITS[id] || (sound.far ?? 0) >= CARRIES)

/** Birds roost at night, even ones that can be found then, unless they're known for it */
const birdHours = ({ group, active }: AnimalSeed) =>
  group === 'Bird' && !active.includes('night') ? DAY : undefined

/** What could be calling from far off here, now. Birds shelter from heavy rain. */
export function callers(
  animals: AnimalSeed[],
  map: MapSeed,
  {
    when,
    day,
    season,
    near,
  }: {
    when: When
    day: number
    season: Season
    /** The bird that's singing close by, which would be too easy to mix up with another */
    near?: string | undefined
  },
): Caller[] {
  // Out at sea there's nobody near enough
  if (map.biome === 'offshore') return []
  const here = new Map(
    SPOTS.flatMap((kind) => livesAt(animals, map, kind, when, day).map((each) => [each.id, each])),
  )
  return [...here.values()].flatMap((animal) => {
    const {
      often = 1,
      rest = 90,
      seasons,
      boat,
      when: hours = birdHours(animal),
    } = HABITS[animal.id] ?? {}
    const about =
      animal.id !== near &&
      (map.biome !== 'inshore' || boat) &&
      (!hours || hours.includes(when)) &&
      (!seasons || seasons.includes(season))
    return about && carries(animal) ? [{ animal, often, rest }] : []
  })
}

/** Pick who's next, leaving out anyone who has called too lately. */
export function nextCaller(
  who: Caller[],
  now: number,
  last: Map<string, number>,
  chance: () => number,
): Caller | undefined {
  const ready = who.filter(({ animal, rest }) => now - (last.get(animal.id) ?? -Infinity) >= rest)
  let n = chance() * ready.reduce((sum, { often }) => sum + often, 0)
  return ready.find(({ often }) => {
    n -= often
    return n < 0
  })
}
