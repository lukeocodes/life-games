import { readdirSync, readFileSync } from 'node:fs'
import type { MapSeed, PlaceFile, RouteSeed, Side, Topology, TownSeed, WorldFile } from './types.ts'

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
  const csv = (name: string) => parseCsv(readFileSync(`${folder}/${name}.csv`, 'utf8'))
  const json = (name: string) => JSON.parse(readFileSync(`${folder}/${name}.json`, 'utf8'))
  return {
    places: csv('places'),
    nations: csv('nations'),
    regions: csv('regions'),
    decisions: csv('decisions'),
    biomes: csv('biomes'),
    maps: csv('maps'),
    towns: csv('towns'),
    routes: csv('routes'),
    animals: csv('animals'),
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
    towns: seeds.towns.filter((town) => open.has(placeOf(town.id))).map(townOf),
    routes: seeds.routes
      .filter((route) => open.has(placeOf(route.from)) && open.has(placeOf(route.to)))
      .map(({ from = '', to = '', kind }) => ({ from, to, kind: kind as RouteSeed['kind'] })),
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
    maps: seeds.maps.filter((map) => map.place === id).map(mapOf),
  }
}

const townOf = (row: Record<string, string>): TownSeed => ({
  id: row.id ?? '',
  map: row.map ?? '',
  name: row.name ?? '',
  at: [Number(row.lon), Number(row.lat)],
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

const mapOf = (row: Record<string, string>): MapSeed => ({
  id: row.id ?? '',
  part: row.part ?? '',
  name: row.name ?? '',
  biome: row.biome ?? '',
  sea: row.sea ?? '',
  size: row.size as MapSeed['size'],
  at: [Number(row.lon), Number(row.lat)],
  nextTo: nextTo(row.next_to),
})
