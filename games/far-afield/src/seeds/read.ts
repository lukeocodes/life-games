import { readdirSync, readFileSync } from 'node:fs'
import type { GameData } from '../play/data.ts'
import type {
  AnimalSeed,
  Article,
  MapSeed,
  PlaceFile,
  PlantSeed,
  Rarity,
  RouteSeed,
  SeaSeed,
  Side,
  SoundSeed,
  Topology,
  TownSeed,
  ViewSeed,
  WorldFile,
} from './types.ts'

/** The seeds as written, one list of rows for each file. */
export type Seeds = ReturnType<typeof readSeeds>

const BASE = `${import.meta.dirname}/../../seeds/base`

/** Plain CSV: quotes around anything with a comma, a quote or a line break in it. */
export function parseCsv(text: string): Record<string, string>[] {
  const rows: string[][] = [[]]
  for (const [, quoted, plain, end] of text.matchAll(/(?:"((?:[^"]|"")*)"|([^",\n]*))(,|\n|$)/g)) {
    rows.at(-1)?.push(quoted?.replaceAll('""', '"') ?? plain ?? '')
    if (end !== ',') rows.push([])
  }
  const [header = [], ...lines] = rows.filter((row) => row.length > 1)
  return lines.map((line) => Object.fromEntries(header.map((name, i) => [name, line[i] ?? ''])))
}

export function readSeeds(folder = BASE) {
  // Files keep plain apostrophes, and people see curly ones
  const csv = (name: string) =>
    parseCsv(readFileSync(`${folder}/${name}.csv`, 'utf8').replaceAll("'", '’'))
  const json = (name: string) => JSON.parse(readFileSync(`${folder}/${name}.json`, 'utf8'))
  return {
    places: csv('places'),
    nations: csv('nations'),
    regions: csv('regions'),
    decisions: csv('decisions'),
    biomes: csv('biomes'),
    maps: csv('maps'),
    before: csv('maps-before'),
    towns: csv('towns'),
    routes: csv('routes'),
    animals: csv('animals'),
    wild: csv('wild'),
    sounds: csv('sounds'),
    plants: csv('plants'),
    kit: csv('kit'),
    prices: csv('prices'),
    jobs: csv('jobs'),
    achievements: csv('achievements'),
    sea: csv('sea'),
    views: csv('views'),
    articles: csv('articles'),
    settings: json('settings') as { minutesPerGameDay: number },
    world: json('world') as Topology,
    outlines: Object.fromEntries(
      readdirSync(`${folder}/outlines`).map((file) => {
        const id = file.replace('.json', '')
        return [id, json(`outlines/${id}`) as Topology]
      }),
    ),
  }
}

const released = (seeds: Seeds) =>
  new Set(seeds.places.filter((place) => place.released === 'yes').map((place) => place.id))

/** A map's place is the start of its id: `KE-05` and `GB-SCT-02`. */
const placeOf = (id = '') => id.slice(0, 2)

/** What the globe needs. It names every place, but says nothing about the maps of locked ones. */
export function worldFile(seeds: Seeds): WorldFile {
  const open = released(seeds)
  const maps = new Map<string | undefined, number>()
  for (const { place } of seeds.maps) maps.set(place, (maps.get(place) ?? 0) + 1)
  return {
    places: seeds.places.map((place) => ({
      id: place.id ?? '',
      name: place.name ?? '',
      at: [Number(place.lon), Number(place.lat)],
      maps: maps.get(place.id) ?? 0,
      open: open.has(place.id),
    })),
    areas: seeds.decisions
      .filter((row) => row.kind === 'area' && !row.shown_in)
      .map((row) => ({ id: row.id ?? '', label: row.label ?? '' })),
    biomes: seeds.biomes.map(({ id = '', name = '', colour = '' }) => ({ id, name, colour })),
    towns: seeds.towns
      .filter((town) => open.has(placeOf(town.id)))
      .map((town) => townOf(seeds, town)),
    routes: seeds.routes
      .filter((route) => open.has(placeOf(route.from)) && open.has(placeOf(route.to)))
      .map(({ from = '', to = '', kind }) => ({ from, to, kind: kind as RouteSeed['kind'] })),
    seas: seeds.sea
      .filter((sea) => open.has(placeOf(sea.town)))
      .map((sea) => ({
        id: sea.id ?? '',
        town: sea.town ?? '',
        name: sea.name ?? '',
        reach: sea.reach as SeaSeed['reach'],
        sea: sea.sea ?? '',
        at: [Number(sea.lon), Number(sea.lat)],
        boat: Number(sea.boat),
      })),
    views: seeds.views
      .filter(({ id, map }) =>
        open.has(placeOf(seeds.sea.find((sea) => sea.id === id)?.town ?? map)),
      )
      .map(viewOf),
    kit: seeds.kit.map((row) => ({
      id: row.id ?? '',
      shop: row.shop ?? '',
      kind: row.kind ?? '',
      name: row.name ?? '',
      price: Number(row.price),
      about: row.about ?? '',
      mm: [Number(row.from_mm), Number(row.to_mm)],
      strength: Number(row.strength),
      wear: Object.fromEntries(words(row.wear).map((each) => each.split('='))),
    })),
    prices: Object.fromEntries(seeds.prices.map((row) => [row.id, Number(row.coins)])),
    jobs: seeds.jobs.map(({ id = '', text = '', rule = '', pay }) => ({
      id,
      text,
      rule,
      pay: Number(pay),
    })),
    achievements: seeds.achievements.map(
      ({ id = '', name = '', about = '', rule = '', gift = '' }) => ({
        id,
        name,
        about,
        rule,
        gift,
      }),
    ),
    outline: seeds.world,
    minutesPerGameDay: seeds.settings.minutesPerGameDay,
  }
}

/**
 * One place's maps. A locked place only gets its outline, so there's nothing in the page or on
 * the server for anyone to open early.
 */
export function placeFile(seeds: Seeds, id: string): PlaceFile {
  const outline = seeds.outlines[id]
  if (!outline) throw new Error(`No outline for ${id}`)
  if (!released(seeds).has(id)) return { open: false, outline }
  return {
    open: true,
    outline,
    nations: seeds.nations
      .filter((nation) => nation.place === id)
      .map(({ id = '', name = '' }) => ({ id, name })),
    maps: seeds.maps
      .filter((map) => map.place === id)
      .map((row) => mapOf(row, editionOf(seeds, row))),
    before: seeds.before
      .filter((map) => map.place === id)
      .map((row) => mapOf(row, Number(row.edition))),
    animals: animalsOf(seeds, id),
    plants: plantsOf(seeds, id),
  }
}

/** Everything the rules need, without the outlines. */
export function gameData(seeds: Seeds): GameData {
  const { outline: _, ...world } = worldFile(seeds)
  const places: GameData['places'] = {}
  for (const id of released(seeds)) {
    const file = placeFile(seeds, id ?? '')
    if (file.open)
      places[id ?? ''] = {
        maps: file.maps,
        before: file.before ?? [],
        animals: file.animals,
        plants: file.plants,
      }
  }
  return { world, places }
}

const words = (text = '') => text.split(' ').filter(Boolean)

/** The trees and bushes of one place */
const plantsOf = (seeds: Seeds, place: string): PlantSeed[] =>
  seeds.plants
    .filter((row) => words(row.places).includes(place))
    .map((row) => ({
      id: row.id ?? '',
      name: row.name ?? '',
      scientific: row.scientific ?? '',
      look: row.look ?? '',
      colours: words(row.colours),
      biomes: words(row.biomes),
      maps: words(row.maps),
      where: words(row.where),
      many: Number(row.many),
    }))

/**
 * What to read about each habitat, each area, and each animal in an open place. Animals are looked up by
 * scientific name, unless `articles.csv` knows a better title.
 */
export function articlesFile(seeds: Seeds): Record<string, Article> {
  const { places } = gameData(seeds)
  const chosen = new Map(seeds.articles.map((row) => [`${row.kind}/${row.id}`, row.title ?? '']))
  const wild = new Set(seeds.animals.filter(({ kind }) => kind === 'Wild').map(({ id }) => id))
  const articles: Record<string, Article> = {}
  for (const [key, title] of chosen)
    if (/^(habitat|area|landmark)\//.test(key)) articles[key] = { title }
  for (const { id, scientific } of Object.values(places).flatMap(({ animals }) => animals)) {
    const key = `animal/${id}`
    articles[key] = {
      title: chosen.get(key) || scientific,
      ...(wild.has(id) ? { wild: scientific } : {}),
    }
  }
  return articles
}

/** The wild animals of one place, with what the big list says about each. */
function animalsOf(seeds: Seeds, place: string): AnimalSeed[] {
  const all = new Map(seeds.animals.map((animal) => [animal.id, animal]))
  const sounds = new Map(seeds.sounds.map((row) => [row.id, soundOf(row)]))
  return seeds.wild
    .filter((row) => row.place === place)
    .map((row) => {
      const animal = all.get(row.id)
      if (!animal) throw new Error(`${row.id} isn't in animals.csv`)
      const sound = sounds.get(row.id)
      return {
        id: row.id ?? '',
        place,
        name: animal.name ?? '',
        scientific: animal.scientific_name ?? '',
        group: animal.group ?? '',
        rarity: animal.rarity as Rarity,
        points: Number(animal.points),
        seen: row.seen ?? '',
        land: words(row.land),
        home: words(row.home),
        active: words(row.active),
        season: words(row.season),
        herd: Number(row.herd) || 1,
        fight: Number(row.fight),
        shy: Number(row.shy),
        cm: Number(row.cm),
        look: row.look ?? '',
        colours: words(row.colours),
        maps: words(row.maps),
        ...(sound && { sound }),
      }
    })
}

const soundOf = (row: Record<string, string>): SoundSeed => ({
  notes: row.notes ?? '',
  base: Number(row.base),
  times: Number(row.times),
  rest: Number(row.rest),
  pure: Number(row.pure),
  rough: Number(row.rough),
  ...(row.varies && { varies: true }),
  ...(row.far && { far: Number(row.far) }),
})

/** `red-deer@60:-24:W` is a red deer to the right of the middle and a little up, facing west. */
const viewOf = (row: Record<string, string>): ViewSeed => ({
  id: row.id ?? '',
  map: row.map ?? '',
  day: Number(row.day),
  hour: Number(row.hour),
  wide: Number(row.wide),
  tall: Number(row.tall),
  animals: words(row.animals).map((each) => {
    const [id = '', where = ''] = each.split('@')
    const [x, y, facing] = where.split(':')
    return { id, x: Number(x), y: Number(y), flip: facing === 'W' }
  }),
  about: row.about ?? '',
})

const townOf = (seeds: Seeds, row: Record<string, string>): TownSeed => ({
  id: row.id ?? '',
  map: row.map ?? '',
  name: row.name ?? '',
  nation: seeds.nations.find(({ id }) => row.id?.startsWith(`${id}-`))?.name ?? '',
  kind: row.kind as TownSeed['kind'],
  at: [Number(row.lon), Number(row.lat)],
  ...(row.plan && { plan: row.plan }),
  ...(row.landmark && { landmark: row.landmark }),
  ...(row.sea && { sea: row.sea }),
  ...(row.grows && { grows: row.grows }),
})

/** `KE-05@E38` is Samburu, on the east side, 38% of the way down it. */
export const nextTo = (text = ''): MapSeed['nextTo'] =>
  text
    .split(' ')
    .filter(Boolean)
    .map((way) => {
      const [to = '', where = ''] = way.split('@')
      return { to, side: where[0] as Side, along: Number(where.slice(1)) }
    })

/** A map's edition is one more than the last one that was put away. */
const editionOf = ({ before }: Seeds, { id }: Record<string, string>) =>
  1 + Math.max(0, ...before.filter((row) => row.id === id).map((row) => Number(row.edition)))

const mapOf = (row: Record<string, string>, edition: number): MapSeed => ({
  id: row.id ?? '',
  part: row.part ?? '',
  name: row.name ?? '',
  biome: row.biome ?? '',
  sea: row.sea ?? '',
  size: row.size as MapSeed['size'],
  at: [Number(row.lon), Number(row.lat)],
  nextTo: nextTo(row.next_to),
  ...(edition > 1 && { edition }),
})
