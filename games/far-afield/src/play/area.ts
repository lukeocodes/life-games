import type { AnimalSeed, Rarity } from '../seeds/types.ts'
import { hashOf } from '../world/random.ts'
import type { Photo } from './save.ts'

/** How many animals are in the view of an area. Any more and it's a sheet of stickers */
export const IN_VIEW = 16
/** How many fit on one page of a kind, and how much of that a heading takes */
export const ON_PAGE = 35
const HEADING = 5

/** How much of the choice is luck, next to up to 3 for having few homes */
const LUCK = 1.5
const RARE: Record<Rarity, number> = {
  Common: 0,
  Uncommon: 0.5,
  Rare: 1,
  'Very rare': 1.5,
  'Once in a lifetime': 9,
}

/**
 * What an area's known for: what lives in few other places, then whatever's rare or big, and not
 * too many of one kind. Somewhere with few animals shows all of them. Areas next to each other
 * have most of the same animals, so each has its own luck with the ones that live all over.
 */
export function specialsOf(
  area: string,
  animals: AnimalSeed[],
  /** How much of its country each lives in, from 0 to 1 */
  spread: (id: string) => number,
): AnimalSeed[] {
  if (animals.length <= IN_VIEW) return animals
  const left = animals.map((animal) => ({
    animal,
    worth:
      3 * (1 - spread(animal.id)) ** 2 +
      RARE[animal.rarity] +
      Math.min(1, animal.cm / 200) +
      LUCK * (hashOf(`${area}/${animal.id}`) / 2 ** 32),
  }))
  const shown = new Map<string, number>()
  const chosen: AnimalSeed[] = []
  const now = ({ animal, worth }: (typeof left)[0]) => worth - (shown.get(animal.group) ?? 0) * 0.35
  while (chosen.length < IN_VIEW) {
    const best = left.reduce((a, b) => (now(b) > now(a) ? b : a))
    left.splice(left.indexOf(best), 1)
    shown.set(best.animal.group, (shown.get(best.animal.group) ?? 0) + 1)
    chosen.push(best.animal)
  }
  return chosen
}

/** Some animals of a kind, under a heading */
export type Kind = { name: string; animals: AnimalSeed[] }

const byWater = ({ home }: AnimalSeed) =>
  home.some((each) => ['water', 'shore', 'river', 'inshore', 'offshore'].includes(each))
const group =
  (...groups: string[]) =>
  (animal: AnimalSeed) =>
    groups.includes(animal.group)
const KINDS: [name: string, is: (animal: AnimalSeed) => boolean][] = [
  ['Mammals', group('Mammal')],
  ['Reptiles and amphibians', group('Reptile', 'Amphibian')],
  ['Crabs, snails and jellyfish', group('Crab or snail', 'Jellyfish')],
  ['Insects and spiders', group('Insect', 'Spider or scorpion')],
  ['Birds of water and shore', (animal) => animal.group === 'Bird' && byWater(animal)],
  ['Birds of wood, field and sky', group('Bird')],
  ['Fish', group('Fish')],
]

/** Every animal by its kind, with those that look alike together */
export function kindsOf(animals: AnimalSeed[]): Kind[] {
  const left = new Set(animals)
  const kinds = [...KINDS, ['Legends', () => true] as const].map(([name, is]) => {
    const its = [...left].filter(is)
    for (const each of its) left.delete(each)
    const shape = ({ look }: AnimalSeed) => look.split(' ')[0] ?? ''
    its.sort((a, b) => shape(a).localeCompare(shape(b)) || a.cm - b.cm)
    return { name, animals: its }
  })
  return kinds.filter((kind) => kind.animals.length)
}

/** Share kinds out between pages. Small ones share a page, and big ones are split evenly */
export function pagesOf(kinds: Kind[]): Kind[][] {
  const pages: Kind[][] = []
  let room = 0
  for (const kind of kinds) {
    const { name, animals } = kind
    if (animals.length + HEADING <= room) {
      pages.at(-1)?.push(kind)
      room -= animals.length + HEADING
      continue
    }
    const many = Math.ceil(animals.length / ON_PAGE)
    for (let i = 0; i < many; i++) {
      const at = (page: number) => Math.ceil((animals.length * page) / many)
      pages.push([{ name, animals: animals.slice(at(i), at(i + 1)) }])
    }
    room = many > 1 ? 0 : ON_PAGE - animals.length
  }
  return pages
}

/** The best photo of an area: plenty of animals in a wide view, whatever it scored */
export function viewOfArea(photos: Photo[]): Photo | undefined {
  const view = ({ seen, w }: Photo) => w * seen.reduce((sum, each) => sum + each.many, 0)
  return photos.toSorted(
    (a, b) =>
      // Someone holding a fish up isn't much of a view
      Number(Boolean(a.fish)) - Number(Boolean(b.fish)) || view(b) - view(a) || b.points - a.points,
  )[0]
}
