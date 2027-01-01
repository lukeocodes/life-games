import type { AnimalSeed, TownSeed } from '../seeds/types.ts'

/** Where to look for each kind of animal */
export const HOMES: Record<string, string> = {
  grass: 'in long grass',
  open: 'on open ground',
  water: 'at the water’s edge',
  tree: 'in trees',
  flowers: 'among flowers',
  song: 'in treetops, with binoculars',
  shore: 'on the shore, with binoculars',
  river: 'in rivers and lakes, with a rod',
  surf: 'off the beach, with a rod',
  inshore: 'at sea near port',
  offshore: 'in the open sea',
  town: 'in the streets',
  pen: 'in fields at the edge of towns',
  pet: 'in the streets',
}
export const TIMES: Record<string, string> = {
  day: 'by day',
  night: 'at night',
  dusk: 'at dawn or dusk',
}

const SORTS: [TownSeed['kind'], string][] = [
  ['city', 'cities'],
  ['town', 'towns'],
  ['village', 'villages'],
  ['camp', 'camps'],
]
/** What some places are, for a heading: `City`, `Towns`, or `Cities and towns` */
export function sortsOf(towns: Pick<TownSeed, 'kind'>[]): string {
  const names = SORTS.flatMap(([kind, several]) => {
    const many = towns.filter((town) => town.kind === kind).length
    return many ? [many > 1 || towns.length > many ? several : kind] : []
  })
  const all = new Intl.ListFormat('en-GB').format(names)
  return all.charAt(0).toUpperCase() + all.slice(1)
}

const or = (words: string[]) =>
  new Intl.ListFormat('en-GB', { type: 'disjunction' }).format([...new Set(words)])

/** `in long grass or in trees, at night` */
export function whereWords({ home, active }: AnimalSeed): string {
  const always = active.includes('any') || active.length > 2
  const times = always ? [] : active.map((each) => TIMES[each] ?? each)
  if (times.length > 1 && active.includes('dusk'))
    return `${or(home.map((each) => HOMES[each] ?? each))}, ${active.includes('night') ? 'at night, dawn or dusk' : 'by day, from dawn to dusk'}`
  return [or(home.map((each) => HOMES[each] ?? each)), or(times)].filter(Boolean).join(', ')
}

/** First words of species' names that are names themselves, so they keep their capital */
const NAMES =
  /^(\S*’s?|Abyssinian|African|Alpine|Angolan|Arctic|Atlantic|Baltic|Bohemian|Canada|Cape|Egyptian|Eurasian|European|Gaboon|Goliath|Highland|Indo-Pacific|Magadi|Manx|Masai|Moorish|Mwanza|Namaqua|New|Nile|North|Nubian|Old|Picasso|Roman|Scottish|Senegal|Shetland|Sokoke|Sudan|Victoria|Von|Welsh|Zanj)$/

/** A species' name inside a sentence: `red fox`, but `European hedgehog` */
export const plain = (name: string) =>
  NAMES.test(name.split(' ')[0] ?? '') ? name : name.charAt(0).toLowerCase() + name.slice(1)

/** `a red fox`, `an otter`, `a European hedgehog` */
export const aNamed = (name: string) =>
  `${/^[aeio]|^u(?!ni)/i.test(name) && !/^eu/i.test(name) ? 'an' : 'a'} ${plain(name)}`

/** Animals that are called the same however many there are */
const SAME =
  /(deer|sheep|fish|cattle|wildebeest|hartebeest|impala|eland|kudu|oryx|topi|hirola|wild boar|grouse|snipe|(guinea|spur)fowl|teal|wigeon|dunlin|quail|(water|bush)buck)$/i

/** `foxes`, `geese`, `deer`, `Canada geese` */
export function many(kind: string): string {
  if (SAME.test(kind)) return kind
  if (/(^| )goose$/.test(kind)) return kind.replace(/goose$/, 'geese')
  if (/mouse$/.test(kind)) return kind.replace(/mouse$/, 'mice')
  if (/[^aeiou]y$/.test(kind)) return kind.replace(/y$/, 'ies')
  return `${kind}${/(s|x|sh|ch)$/.test(kind) ? 'es' : 's'}`
}

/** A place's name inside a sentence: `the Weald` */
export const placeName = (name: string) =>
  /Pennines|District|Cotswolds|New Forest|Coast|Mournes|Lakes|Hebrides|Caledonian|Highlands|North East|Cairngorms|Mountains|Mau Forest|Mara$|Estuary|Firth|Sea$|Bristol Channel|Sounds|Frontier|Reefs|Bank$|Ocean$|Uplands|Lowlands|Downs$|Dales$|Moors$|Broads$|Levels$|Heaths$|Sperrins|Flow Country|^(Vale|Forest|Isle) of/.test(
    name,
  )
    ? `the ${name}`
    : name.replace(/^The /, 'the ')

/** What kind of thing it is, for a hint that gives nothing away */
export function sizeWords({ cm, group }: AnimalSeed): string {
  const size = cm < 8 ? 'tiny' : cm < 40 ? 'small' : cm < 130 ? 'good-sized' : 'big'
  const kind =
    { Mammal: 'furry', Bird: 'feathered', Reptile: 'scaly', Amphibian: 'damp', Fish: 'silvery' }[
      group
    ] ?? 'many-legged'
  return `${size} and ${kind}`
}
