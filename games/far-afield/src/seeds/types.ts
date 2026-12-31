/** The files the page asks for. `read.ts` makes them from the seeds. */

/** Longitude, then latitude. */
export type LonLat = [number, number]

/** Shapes that share their borders. See https://github.com/topojson/topojson-specification */
export type Topology = {
  transform: { scale: [number, number]; translate: [number, number] }
  arcs: number[][][]
  objects: {
    shapes: {
      geometries: (
        | { type: 'Polygon'; id: string; arcs: number[][] }
        | { type: 'MultiPolygon'; id: string; arcs: number[][][] }
      )[]
    }
  }
}

export type PlaceSeed = { id: string; name: string; at: LonLat; maps: number; open: boolean }
/** `nation` is the name of the part of its country it's in, such as Wales, if it has one */
export type TownSeed = { id: string; map: string; name: string; nation: string; at: LonLat }
export type RouteSeed = { from: string; to: string; kind: 'flight' | 'train' }
export type BiomeSeed = { id: string; name: string; colour: string }
/** Where to read about something: a Wikipedia title, and for a wild animal its scientific name */
export type Article = { title: string; wild?: string }
export type Side = 'N' | 'E' | 'S' | 'W'
export type MapSeed = {
  id: string
  size: 'small' | 'medium' | 'large'
  /** Its middle, which sets where the sun is */
  at: LonLat
  /** The nation or region it's in, if it has one */
  part: string
  name: string
  biome: string
  /** The sides that are sea, such as `NE` for north and east */
  sea: string
  /** Maps you can walk to, the side they're on, and how far along it out of 100 */
  nextTo: { to: string; side: Side; along: number }[]
}

/** An animal in one place: what it is, and how to find it there */
export type AnimalSeed = {
  id: string
  place: string
  name: string
  scientific: string
  group: string
  rarity: Rarity
  points: number
  /** `walk`, `binoculars`, `rod` or `boat` */
  seen: string
  /** Landscapes, and `coast` or `town` */
  land: string[]
  /** The kinds of spot it's found in */
  home: string[]
  /** `any`, `day`, `night` or `dusk`, which is dawn as well */
  active: string[]
  season: string[]
  /** How many keep together */
  herd: number
  /** How strong a rod it takes to land it */
  fight: number
  /** How easily it's frightened. 1 is ordinary */
  shy: number
  /** Its length or its height, whichever is more */
  cm: number
  look: string
  colours: string[]
  /** The starts of ids of maps it's on, or with a `-`, that it isn't */
  maps: string[]
}
/** A tree or a bush, and where in a place it really grows */
export type PlantSeed = {
  id: string
  name: string
  scientific: string
  /** Read by `src/art/living.ts`, with colours for bark, leaves, blossom, fruit and autumn */
  look: string
  colours: string[]
  biomes: string[]
  /** The maps it's on, or with a `!`, that it isn't. None means all of them */
  maps: string[]
  /** `wild`, `water` for beside it, and `town` */
  where: string[]
  /** How many there are, next to the others */
  many: number
}
export type Rarity = 'Common' | 'Uncommon' | 'Rare' | 'Very rare' | 'Once in a lifetime'

export type KitSeed = {
  id: string
  shop: string
  kind: string
  name: string
  price: number
  about: string
  /** A camera's or a lens's shortest and longest zoom */
  mm: [number, number]
  /** A rod's or a boat's strength, or the photos on a roll */
  strength: number
}
export type JobSeed = { id: string; text: string; rule: string; pay: number }
export type AchievementSeed = { id: string; name: string; about: string; rule: string }
/** A sea you can reach from a town, and the size of boat it needs */
export type SeaSeed = {
  id: string
  town: string
  name: string
  reach: 'inshore' | 'offshore'
  sea: string
  at: LonLat
  boat: number
}

/** A picture of a town's countryside or of a sea, for anywhere that sells the way there */
export type ViewSeed = {
  id: string
  map: string
  day: number
  hour: number
  /** The least it has to show of the map */
  wide: number
  tall: number
  /** What's in it, and how far from its middle. They face right unless they're turned round */
  animals: { id: string; x: number; y: number; flip: boolean }[]
  /** A line about a town */
  about: string
}

export type WorldFile = {
  places: PlaceSeed[]
  /** Areas whose status isn't settled. They belong to no place. */
  areas: { id: string; label: string }[]
  biomes: BiomeSeed[]
  towns: TownSeed[]
  routes: RouteSeed[]
  seas: SeaSeed[]
  views: ViewSeed[]
  kit: KitSeed[]
  prices: Record<string, number>
  jobs: JobSeed[]
  achievements: AchievementSeed[]
  outline: Topology
  /** Real minutes for each day in the game */
  minutesPerGameDay: number
}

export type OpenPlace = {
  open: true
  outline: Topology
  nations: { id: string; name: string }[]
  maps: MapSeed[]
  animals: AnimalSeed[]
  plants: PlantSeed[]
}
export type PlaceFile = OpenPlace | { open: false; outline: Topology }
