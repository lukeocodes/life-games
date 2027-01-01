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
export type TownSeed = {
  id: string
  map: string
  name: string
  nation: string
  /** What to call it. A camp is somewhere nobody lives */
  kind: 'city' | 'town' | 'village' | 'camp'
  at: LonLat
  /** Its streets and its looks, from `src/world/plans.ts`. Without one it's as every town was at first */
  plan?: string
  /** What it's famous for, which its plan has a drawing of */
  landmark?: string
  /** Its own sea and landscape, if they aren't its map's */
  sea?: string
  grows?: string
}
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
  /** Which edition of the map it is, if it's been redrawn. Photos keep the one they were taken on */
  edition?: number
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
  /** What it sounds like, unless it's silent */
  sound?: SoundSeed
}
/** One animal's call, as `src/client/voices` plays it */
export type SoundSeed = {
  /** Each syllable's pitches, length, rest, repeats, loudness and flutter, such as `300-340:400+100x2*.5~25` */
  notes: string
  /** The space between its harmonics in hertz, or 0 if it's only a noise */
  base: number
  /** How often it all comes round, and the milliseconds between */
  times: number
  rest: number
  /** From 0, a hiss, to 1, a clean whistle */
  pure: number
  /** From 0, smooth, to 1, a growl */
  rough: number
  /** It mixes up its notes as it goes */
  varies?: true
  /** How many metres away it can be heard. It's only known for low ones, which carry */
  far?: number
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
  /** For clothes: what someone looks like in them, as in `CHOICES`. An outfit has several pieces */
  wear: Record<string, string>
}
export type JobSeed = { id: string; text: string; rule: string; pay: number }
export type AchievementSeed = {
  id: string
  name: string
  about: string
  rule: string
  /** Clothes that come with it, and can't be bought */
  gift: string
}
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
  /** Maps as they were before they were redrawn, for the photos that were taken on them */
  before?: MapSeed[]
  animals: AnimalSeed[]
  plants: PlantSeed[]
}
export type PlaceFile = OpenPlace | { open: false; outline: Topology }
