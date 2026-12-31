import type { PlaceFile, PlaceSeed, WorldFile } from '../seeds/types.ts'
import type { Surface } from './canvas.ts'
import { type Flat, flatten, type Point, shortWay } from './projection.ts'
import { boundsOf, type Shape, shapesOf } from './shapes.ts'

/** One place laid flat and cut into its maps. A locked one is all grey, with nothing to pick. */
export class CountryView {
  chosen: string | undefined
  private readonly surface: Surface
  private readonly world: WorldFile
  private readonly around: Shape[]
  private readonly place: PlaceSeed
  private readonly file: PlaceFile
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
  ) {
    this.surface = surface
    this.world = world
    this.around = around
    this.place = place
    this.file = file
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
    this.flat = flatten(bounds, { width, height, edge: Math.min(width, height) * 0.09 })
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
    context.strokeStyle = colours.ink
    context.lineWidth = 1.5
    for (const { from, to, kind } of this.world.routes) {
      const a = towns.get(from)
      const b = towns.get(to)
      if (!a || !b || !from.startsWith(this.place.id) || !to.startsWith(this.place.id)) continue
      context.setLineDash(kind === 'flight' ? [5, 5] : [])
      context.beginPath()
      context.moveTo(...this.flat.project(...a.at))
      context.lineTo(...this.flat.project(...b.at))
      context.stroke()
    }
    context.setLineDash([])
    for (const town of towns.values()) {
      if (!town.id.startsWith(this.place.id)) continue
      const [x, y] = this.flat.project(...town.at)
      surface.dot(x, y, 5, colours.accent)
      surface.label(town.name, x, y - 11)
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
    const dots = devicePixelRatio || 1
    for (const [id, path] of this.paths)
      if (context.isPointInPath(path, x * dots, y * dots, 'evenodd')) return id
    return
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
