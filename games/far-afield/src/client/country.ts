import type { LonLat, PlaceFile, PlaceSeed, WorldFile } from '../seeds/types.ts'
import type { Surface } from './canvas.ts'
import type { Travels } from './globe.ts'
import { type Flat, flatten, type Point, shortWay } from './projection.ts'
import { towards, type Way } from './reach.ts'
import { boundsOf, type Shape, shapesOf } from './shapes.ts'

/** Close enough to press the smallest map with a thumb */
const CLOSEST = 8

/** One place laid flat and cut into its maps. A locked one is all grey, with nothing to pick. */
export class CountryView {
  chosen: string | undefined
  zoom = 1
  /** How far it's been dragged from the middle, in pixels */
  private shift: Point = [0, 0]
  private readonly surface: Surface
  private readonly world: WorldFile
  private readonly around: Shape[]
  readonly place: PlaceSeed
  private readonly file: PlaceFile
  private readonly travels: Travels | undefined
  private readonly shapes: Shape[]
  private readonly biomes: Map<string, string>
  private readonly paths = new Map<string, Path2D>()
  private flat: Flat = { project: () => [0, 0], trace: () => {} }

  constructor(
    surface: Surface,
    world: WorldFile,
    around: Shape[],
    place: PlaceSeed,
    file: PlaceFile,
    travels?: Travels,
  ) {
    this.surface = surface
    this.world = world
    this.around = around
    this.place = place
    this.file = file
    this.travels = travels
    this.shapes = shapesOf(file.outline)
    const colours = new Map(world.biomes.map((biome) => [biome.id, biome.colour]))
    this.biomes = new Map(
      file.open ? file.maps.map((map) => [map.id, colours.get(map.biome) ?? '']) : [],
    )
  }

  draw = () => {
    const { surface, file } = this
    const { context, colours, width, height } = surface
    const rings = mainland(this.shapes.flatMap((shape) => shape.rings))
    const bounds = shortWay(rings, boundsOf(rings))
    const edge = Math.min(width, height) * 0.09
    this.flat = flatten(bounds, { width, height, edge, zoom: this.zoom, shift: this.shift })
    context.fillStyle = colours.sea
    context.fillRect(0, 0, surface.canvas.width, surface.canvas.height)

    // The neighbours, so nobody thinks Northern Ireland is an island
    if (bounds[3] - bounds[1] < 60)
      for (const shape of this.around) {
        if (shape.id === this.place.id || !near(shape.bounds, bounds)) continue
        const path = this.pathOf(shape)
        context.fillStyle = colours.locked
        context.fill(path, 'evenodd')
        const settled = !shape.id.startsWith('area:')
        context.setLineDash(settled ? [] : [3, 4])
        context.lineWidth = 1
        context.strokeStyle = settled ? colours['locked-line'] : colours.ink
        context.stroke(path)
        context.setLineDash([])
      }

    for (const shape of this.shapes) {
      const path = this.pathOf(shape)
      this.paths.set(shape.id, path)
      context.fillStyle = this.biomes.get(shape.id) || colours.chosen
      context.fill(path, 'evenodd')
      context.lineWidth = 1
      context.strokeStyle = colours.line
      context.stroke(path)
    }
    const chosen = this.chosen && this.paths.get(this.chosen)
    if (chosen) {
      context.lineWidth = 3.5
      context.strokeStyle = colours.ink
      context.stroke(chosen)
    }
    if (!file.open) return

    const towns = new Map(this.world.towns.map((town) => [town.id, town]))
    const join = (a: LonLat, b: LonLat) => {
      const path = new Path2D()
      path.moveTo(...this.flat.project(...a))
      path.lineTo(...this.flat.project(...b))
      return path
    }
    // Thin lines for the ways there are, and thick ones on top for those they've taken
    context.lineWidth = 1.2
    for (const { from, to, kind } of this.world.routes) {
      const a = towns.get(from)
      const b = towns.get(to)
      if (!a || !b || !from.startsWith(this.place.id) || !to.startsWith(this.place.id)) continue
      context.strokeStyle = colours[kind === 'flight' ? 'by-air' : 'by-land']
      context.stroke(join(a.at, b.at))
    }
    const seas = new Map(this.world.seas.map((sea) => [sea.id, sea.town]))
    const isHere = ({ id }: { id: string }) => (seas.get(id) ?? id).startsWith(this.place.id)
    const lines = this.travels?.lines.filter(({ from, to }) => isHere(from) && isHere(to)) ?? []
    surface.lines(
      lines.map(({ from, to, by, dotted }) => ({ path: join(from.at, to.at), by, dotted })),
      3,
    )
    const dots = new Map(this.travels?.dots.filter(isHere).map((dot) => [dot.id, dot]))
    for (const town of towns.values())
      if (town.id.startsWith(this.place.id) && !dots.has(town.id)) {
        const [x, y] = this.flat.project(...town.at)
        surface.dot(x, y, 4, colours.soft)
        surface.label(town.name, x, y - 11)
      }
    for (const { id, name, at, stopped } of dots.values()) {
      const [x, y] = this.flat.project(...at)
      surface.stop(x, y, id === this.travels?.here ? 6.5 : 4.5, stopped)
      surface.label(name, x, y - 11)
    }
  }

  private pathOf(shape: Shape) {
    const path = new Path2D()
    for (const ring of shape.rings) this.flat.trace(path, ring)
    return path
  }

  /** The map under a point on the screen. */
  find([x, y]: Point): string | undefined {
    if (!this.file.open) return
    const { context } = this.surface
    // How many dots there are to a pixel, which the graphics quality can lower
    const dots = context.getTransform().a
    for (const [id, path] of this.paths)
      if (context.isPointInPath(path, x * dots, y * dots, 'evenodd')) return id
    return
  }

  private middleOf({ bounds }: Shape): Point {
    return this.flat.project((bounds[0] + bounds[2]) / 2, (bounds[1] + bounds[3]) / 2)
  }

  /** The next map that way from the one they've chosen, or the one nearest the middle */
  next(way: Way): string | undefined {
    const { width, height } = this.surface
    const maps = this.shapes.filter(({ id }) => this.paths.has(id))
    const from = maps.find(({ id }) => id === this.chosen)
    const [fx, fy] = from ? this.middleOf(from) : [width / 2, height / 2]
    const spots = maps.flatMap((shape) => {
      const [x, y] = this.middleOf(shape)
      return shape === from ? [] : [{ it: shape, x: x - fx, y: y - fy }]
    })
    return towards(spots, from && way)?.id
  }

  /** Bring a map to the middle, as far as it can go */
  face(id: string) {
    const shape = this.shapes.find((each) => each.id === id)
    if (!shape) return
    const [x, y] = this.middleOf(shape)
    this.turn(this.surface.width / 2 - x, this.surface.height / 2 - y)
  }

  turn(dx: number, dy: number) {
    const { width, height } = this.surface
    const keep = (at: number, size: number) => {
      const most = (size * (this.zoom - 1)) / 2
      return Math.max(-most, Math.min(most, at))
    }
    this.shift = [keep(this.shift[0] + dx, width), keep(this.shift[1] + dy, height)]
    this.surface.redraw()
  }

  /** Closer or further, keeping what's at a point on the screen where it is. */
  zoomBy(times: number, at?: Point) {
    const { width, height } = this.surface
    const before = this.zoom
    this.zoom = Math.max(1, Math.min(CLOSEST, before * times))
    const more = this.zoom / before - 1
    const [x, y] = at ? [at[0] - width / 2, at[1] - height / 2] : [0, 0]
    this.turn((this.shift[0] - x) * more, (this.shift[1] - y) * more)
  }

  choose(id: string | undefined) {
    this.chosen = id
    this.surface.redraw()
  }
}

/** Leave out specks far from anywhere, such as France's Clipperton Island in the Pacific. */
function mainland(rings: Float32Array[]) {
  const size = (ring: Float32Array) => {
    const [west, south, east, north] = boundsOf([ring])
    return (east - west) * (north - south)
  }
  const biggest = Math.max(...rings.map(size))
  return rings.filter((ring) => size(ring) > biggest / 5000)
}

/** Whether a shape is close enough to show beside a place. */
function near(shape: Shape['bounds'], place: Shape['bounds']) {
  const edge = Math.max(place[2] - place[0], place[3] - place[1])
  const turn = 360 * Math.round((place[0] + place[2] - shape[0] - shape[2]) / 720)
  return (
    shape[0] + turn < place[2] + edge &&
    shape[2] + turn > place[0] - edge &&
    shape[1] < place[3] + edge &&
    shape[3] > place[1] - edge
  )
}
