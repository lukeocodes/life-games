import type { Seeds } from '../../games/far-afield/src/seeds/read.ts'

/** Something alive in the game, and the recipe that draws it */
export type Alive = {
  id: string
  name: string
  /** Its scientific name, if it has one */
  scientific: string
  /** The folder its picture goes in */
  kind: 'animals' | 'plants' | 'people'
  group: string
  recipe: string
}

/** Someone different in each outfit */
const PEOPLE = [
  'skin=tone-1 hair=short',
  'skin=tone-7 hair=ponytail hairColour=ginger shape=athletic face=freckles',
  'skin=tone-5 hair=short hairColour=grey shape=round height=short face=moustache',
  'skin=tone-8 hair=long hairColour=blond shape=slim face=rosy-cheeks',
  'skin=tone-2 hair=locs shape=curvy height=tall face=lipstick',
  'skin=tone-4 hair=wavy hairColour=dark-brown shape=pear aid=walking-stick',
  'skin=tone-6 hair=bob shape=stocky height=shorter face=laughter-lines',
  'skin=tone-3 hair=afro shape=big aid=hearing-aid',
]

/** Every animal, plant and person in the open places, once each. */
export function everythingAlive(seeds: Seeds): Alive[] {
  const all = new Map(seeds.animals.map((animal) => [animal.id, animal]))
  const animals = new Map<string, Alive>()
  for (const { id = '', look = '', colours = '' } of seeds.wild) {
    const animal = all.get(id)
    if (animals.has(id) || !animal) continue
    animals.set(id, {
      id,
      name: animal.name ?? '',
      scientific: animal.scientific_name ?? '',
      kind: 'animals',
      group: animal.group ?? '',
      recipe: `${look} ${colours}`.trim(),
    })
  }
  const plants = seeds.plants.map(
    ({ id = '', name = '', scientific = '', look = '', colours = '' }): Alive => ({
      id,
      name,
      scientific,
      kind: 'plants',
      group: 'Plant',
      recipe: `${look} ${colours}`.trim(),
    }),
  )
  const outfits = seeds.kit.filter(({ wear = '' }) => /\btop=.*\blegs=/.test(wear))
  const people = outfits.map(({ name = '', wear = '' }, i): Alive => {
    // Someone with no hat in their outfit has none on
    const worn = [...(wear.includes('hat=') ? [] : ['hat=none']), wear]
    return {
      id: `person-${name.toLowerCase().replaceAll(' ', '-')}`,
      name: `Person: ${name}`,
      scientific: '',
      kind: 'people',
      group: 'Person',
      recipe: ['person', PEOPLE[i % PEOPLE.length], ...worn].join(' '),
    }
  })
  return [...animals.values(), ...plants, ...people]
}
