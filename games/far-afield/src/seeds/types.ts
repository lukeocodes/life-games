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
export type TownSeed = { id: string; map: string; name: string; at: LonLat }
export type RouteSeed = { from: string; to: string; kind: 'flight' | 'train' }
export type BiomeSeed = { id: string; name: string; colour: string }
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

export type WorldFile = {
  places: PlaceSeed[]
  /** Areas whose status isn't settled. They belong to no place. */
  areas: { id: string; label: string }[]
  biomes: BiomeSeed[]
  towns: TownSeed[]
  routes: RouteSeed[]
  outline: Topology
  /** Real minutes for each day in the game */
  minutesPerGameDay: number
}

export type OpenPlace = {
  open: true
  outline: Topology
  nations: { id: string; name: string }[]
  maps: MapSeed[]
}
export type PlaceFile = OpenPlace | { open: false; outline: Topology }
