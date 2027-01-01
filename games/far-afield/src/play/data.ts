import type {
  AnimalSeed,
  MapSeed,
  PlantSeed,
  RouteSeed,
  SeaSeed,
  WorldFile,
} from '../seeds/types.ts'
import { grow, type Land } from '../world/land.ts'
import { growSea } from '../world/sea.ts'
import { growTown } from '../world/town.ts'

/** The seeds that both the page and the server play by. */
export type GameData = {
  world: Omit<WorldFile, 'outline'>
  places: Record<
    string,
    { maps: MapSeed[]; before?: MapSeed[]; animals: AnimalSeed[]; plants: PlantSeed[] }
  >
}

export type Guide = ReturnType<typeof guideTo>

/** The seeds, arranged for looking things up. */
export function guideTo({ world, places }: GameData) {
  const maps = new Map<string, MapSeed>()
  for (const place of Object.values(places)) for (const map of place.maps) maps.set(map.id, map)
  const before = new Map(
    Object.values(places)
      .flatMap((place) => place.before ?? [])
      .map((map) => [`${map.id}@${map.edition ?? 1}`, map]),
  )
  const towns = new Map(world.towns.map((town) => [town.id, town]))
  const seas = new Map(world.seas.map((sea) => [sea.id, sea]))
  for (const sea of world.seas) maps.set(sea.id, seaMap(sea))
  const kit = new Map(world.kit.map((item) => [item.id, item]))
  const animals = new Map<string, AnimalSeed>()
  for (const place of Object.values(places))
    for (const animal of place.animals) if (!animals.has(animal.id)) animals.set(animal.id, animal)
  const over = shores(maps)

  return {
    world,
    maps,
    /** A map as it was in another edition, if it's been redrawn since */
    mapBefore: (id: string, edition: number) =>
      (maps.get(id)?.edition ?? 1) === edition ? undefined : before.get(`${id}@${edition}`),
    towns,
    seas,
    kit,
    /** Every species once, however many places it's in */
    animals,
    animalsIn: (place: string) => places[place]?.animals ?? [],
    plantsIn: (place: string) => places[place]?.plants ?? [],
    /** The place a map or a town is in: `KE` for `KE-05`, and for the sea off Mombasa */
    placeOf: (id: string) => (seas.get(id)?.town ?? id).slice(0, 2),
    /** Whether you can get from one map to another without crossing the sea */
    overland: (a: string, b: string) => over.get(a) === over.get(b),
    townsOn: (map: string) => world.towns.filter((town) => town.map === map),
    seasFrom: (town: string) => world.seas.filter((sea) => sea.town === town),
    /** Flights and trains from a town, and what each costs */
    routesFrom: (town: string) =>
      world.routes.flatMap((route) => {
        const to = route.from === town ? route.to : route.to === town ? route.from : ''
        const there = towns.get(to)
        return there ? [{ to: there, kind: route.kind, price: fare(world, town, route, to) }] : []
      }),
  }
}

function fare(world: GameData['world'], from: string, { kind }: RouteSeed, to: string): number {
  const abroad = from.slice(0, 2) !== to.slice(0, 2)
  return world.prices[kind === 'train' ? 'train' : abroad ? 'flight-abroad' : 'flight'] ?? 0
}

const seaMap = (sea: SeaSeed): MapSeed => ({
  id: sea.id,
  part: '',
  name: sea.name,
  biome: sea.reach,
  size: sea.reach === 'inshore' ? 'small' : 'medium',
  sea: 'NESW',
  at: sea.at,
  nextTo: [],
})

/** Number each stretch of land that you can walk all over. */
function shores(maps: Map<string, MapSeed>) {
  const over = new Map<string, number>()
  let n = 0
  for (const id of maps.keys()) {
    if (over.has(id)) continue
    const reached = new Set([id])
    for (const each of reached) {
      over.set(each, n)
      for (const { to } of maps.get(each)?.nextTo ?? []) if (maps.has(to)) reached.add(to)
    }
    n++
  }
  return over
}

/** A map, a town or a sea: anywhere someone can be */
export type Where = MapSeed & {
  kind: 'map' | 'town' | 'sea'
  /** The landscape its ground and trees come from */
  grows: string
  /** A town's own streets and looks, if it has them */
  plan?: string
}

/** Every town began the same, and the ones with a plan of their own are in their second edition */
const PLANNED = 2

/** Somewhere as it is now, or as it was in an older edition of its map or its streets. */
export function whereIs(guide: Guide, id: string, edition?: number): Where | undefined {
  const map = (edition && guide.mapBefore(id, edition)) || guide.maps.get(id)
  if (map) return { ...map, kind: guide.seas.has(id) ? 'sea' : 'map', grows: map.biome }
  const town = guide.towns.get(id)
  const wild = guide.maps.get(town?.map ?? '')
  if (!town || !wild) return
  const { part } = wild
  const plan = edition && edition < PLANNED ? undefined : town.plan
  return {
    id,
    part,
    name: town.name,
    biome: 'town',
    size: 'small',
    sea: town.sea ?? wild.sea,
    at: town.at,
    nextTo: [{ to: wild.id, side: 'W', along: 57 }],
    kind: 'town',
    grows: town.grows ?? wild.biome,
    ...(plan && { plan, edition: PLANNED }),
  }
}

const ELSEWHERE: Record<string, string> = {
  inshore: 'Inshore sea',
  offshore: 'Open sea',
  town: 'Towns and cities',
}

/** The habitat somewhere is, and what to call it */
export function habitatOf(guide: Guide, id: string): { id: string; name: string } | undefined {
  const biome = whereIs(guide, id)?.biome
  if (!biome) return
  const name = ELSEWHERE[biome] ?? guide.world.biomes.find((each) => each.id === biome)?.name
  return name ? { id: biome, name } : undefined
}

export function landAt(guide: Guide, where: Where): Land {
  if (where.kind === 'sea') return growSea(where)
  const plants = guide.plantsIn(guide.placeOf(where.id))
  if (where.kind === 'map') return grow(where, plants)
  const routes = guide.routesFrom(where.id)
  return growTown(where, {
    sea: where.sea,
    trains: routes.some(({ kind }) => kind === 'train'),
    port: guide.seasFrom(where.id).length > 0,
    wild: where.nextTo[0]?.to ?? '',
    biome: where.grows,
    plants,
    ...(where.plan && { plan: where.plan }),
  })
}
