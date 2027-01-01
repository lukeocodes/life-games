import type { AnimalSeed } from '../seeds/types.ts'
import { type Guide, habitatOf, whereIs } from './data.ts'
import { livesOn } from './meet.ts'
import type { Photo, Save } from './save.ts'
import type { SpotKind } from './spots.ts'

/** One habitat of a country, with everywhere it's found and everything that lives there */
export type Chapter = { id: string; name: string; places: string[]; animals: AnimalSeed[] }

/** Every map, sea and town in a country */
export const placesIn = (guide: Guide, country: string): string[] =>
  [...guide.world.towns.map(({ id }) => id), ...guide.maps.keys()].filter(
    (id) => guide.placeOf(id) === country,
  )

const ON_LAND: SpotKind[] = ['grass', 'open', 'water', 'tree', 'flowers', 'song', 'shore', 'river']
const IN_TOWN: SpotKind[] = ['town', 'pet', 'pen', 'song', 'tree', 'flowers']

/** Which of these animals are ever in one place */
export function livingAt(guide: Guide, id: string, animals: AnimalSeed[]): AnimalSeed[] {
  const where = whereIs(guide, id)
  if (!where) return []
  // Only maps that touch the sea have a beach to fish from
  const land = where.sea ? [...ON_LAND, 'surf' as const] : ON_LAND
  const spots = { map: land, town: IN_TOWN, sea: [where.biome as SpotKind, 'shoal' as const] }
  return livesOn(animals, where, spots[where.kind])
}

/** The habitats of a country, with the one that has most in it first */
export function chaptersOf(guide: Guide, country: string, animals: AnimalSeed[]): Chapter[] {
  const chapters = new Map<string, Chapter>()
  const living = new Map<string, Set<string>>()
  for (const place of placesIn(guide, country)) {
    const habitat = habitatOf(guide, place)
    if (!habitat) continue
    const chapter = chapters.get(habitat.id) ?? { ...habitat, places: [], animals: [] }
    chapter.places.push(place)
    chapters.set(habitat.id, chapter)
    const ids = living.get(habitat.id) ?? new Set()
    for (const { id } of livingAt(guide, place, animals)) ids.add(id)
    living.set(habitat.id, ids)
  }
  const kinds = [...new Set(animals.map(({ group }) => group))]
  const sorted = animals.toSorted(
    (a, b) => kinds.indexOf(a.group) - kinds.indexOf(b.group) || a.name.localeCompare(b.name),
  )
  for (const chapter of chapters.values())
    chapter.animals = sorted.filter(({ id }) => living.get(chapter.id)?.has(id))
  return [...chapters.values()]
    .filter((chapter) => chapter.animals.length)
    .sort((a, b) => b.animals.length - a.animals.length)
}

/**
 * Whose page a photo is on, which is the first if there are several. An animal's page has the best
 * photo of it, so one that isn't anyone's best goes with the first animal in it.
 */
export function pageFor(
  chapters: Chapter[],
  { n, seen }: Pick<Photo, 'n' | 'seen'>,
  best: Save['best'],
): string | undefined {
  const inIt = chapters
    .flatMap(({ animals }) => animals.map(({ id }) => id))
    .filter((id) => seen.some((each) => each.id === id))
  return inIt.find((id) => best[id]?.n === n) ?? inIt[0]
}
