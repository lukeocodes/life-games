import type { AnimalSeed } from '../seeds/types.ts'
import { at, hashOf } from '../world/random.ts'

/** What a picture desk pays extra for at the moment. Everything else earns its ordinary value. */
export type Wants = {
  /** Which list this is, counting from the first there ever was */
  list: number
  /** When the next one comes out, in real time */
  until: number
  species: string[]
  group: string
}

/** How many times its ordinary value a photo earns when its species is on the list */
export const SPECIES_TIMES = 3
/** The same for the group that's on it, such as birds */
export const GROUP_TIMES = 1.5
const MANY = 3

/**
 * The list for a country. There's a new one every game day by the real clock, and it's the same for
 * everyone, so waiting about in the game doesn't bring the next one any sooner.
 */
export function wantsAt(
  now: number,
  minutesPerGameDay: number,
  place: string,
  animals: AnimalSeed[],
): Wants {
  const long = minutesPerGameDay * 60_000
  const list = Math.floor(now / long)
  const seed = hashOf(`desk:${place}`)
  const shuffled = <T>(all: T[], name: (each: T) => string) =>
    all
      .map((each) => ({ each, by: at(seed, list, hashOf(name(each))) }))
      .sort((a, b) => a.by - b.by)
      .map(({ each }) => each)
  const possible = shuffled(
    animals.filter(({ rarity, group }) => rarity !== 'Once in a lifetime' && group !== 'Legendary'),
    ({ id }) => id,
  )
  // One that anybody could go out and find
  const easy = possible.find(
    ({ seen, rarity }) => seen === 'walk' && (rarity === 'Common' || rarity === 'Uncommon'),
  )
  const others = possible.filter((each) => each !== easy)
  const many = new Map<string, number>()
  for (const { group } of possible) many.set(group, (many.get(group) ?? 0) + 1)
  const groups = shuffled(
    [...many].filter(([, n]) => n >= 8).map(([group]) => group),
    (group) => group,
  )
  return {
    list,
    until: (list + 1) * long,
    species: [...(easy ? [easy] : []), ...others].slice(0, MANY).map(({ id }) => id),
    group: groups[0] ?? '',
  }
}

/** How many times its ordinary value an animal earns */
export const timesFor = (wants: Wants, animal: Pick<AnimalSeed, 'id' | 'group'> | undefined) =>
  !animal
    ? 1
    : wants.species.includes(animal.id)
      ? SPECIES_TIMES
      : animal.group === wants.group
        ? GROUP_TIMES
        : 1
