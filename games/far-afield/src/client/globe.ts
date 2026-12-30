import type { LonLat, PlaceSeed, WorldFile } from '../seeds/types.ts'
import type { Surface } from './canvas.ts'
import { between, Globe, type Point, wrap } from './projection.ts'
import { contains, type Shape } from './shapes.ts'

/** Close enough to pick out a small country. Going closer is what opening a place is for. */
const CLOSEST = 7
const AREA = 'area:'

export type Found = { place: PlaceSeed } | { area: { id: string; label: string } }

/** The whole world, turned by dragging. Open places are coloured and the rest are grey. */
export class GlobeView {
  readonly globe = new Globe()
  zoom = 1
  chosen: string | undefined
  private readonly surface: Surface
  private readonly world: WorldFile
  private readonly shapes: Shape[]
  private readonly places: Map<string, PlaceSeed>
  private turning = 0

  constructor(surface: Surface, world: WorldFile, shapes: Shape[]) {
    this.surface = surface
    this.world = world
    this.shapes = shapes
    this.places = new Map(world.places.map((place) => [place.id, place]))
  }

  draw = () => {
    const { surface, globe } = this
    const { context, colours, width, height } = surface
    globe.middle = [width / 2, height / 2]
    globe.radius = (Math.min(width, height) / 2 - 14) * this.zoom
    context.beginPath()
    context.arc(...globe.middle, globe.radius, 0, 2 * Math.PI)
    context.fillStyle = colours.sea
    context.fill()
    context.lineWidth = 1
    context.strokeStyle = colours.rim
    context.stroke()

    for (const shape of this.shapes) {
      const place = this.places.get(shape.id)
      context.beginPath()
      let seen = false
      for (const ring of shape.rings) seen = globe.trace(context, ring) || seen
      if (!seen) continue
      const chosen = shape.id === this.chosen
      context.fillStyle =
        colours[place?.open ? (chosen ? 'accent' : 'open') : chosen ? 'chosen' : 'locked']
      context.fill('evenodd')
      // A border nobody has settled is dotted
      context.setLineDash(place ? [] : [2, 3])
      context.lineWidth = place ? 0.6 : 1.1
      context.strokeStyle = place ? colours['locked-line'] : colours.ink
      context.stroke()
      context.setLineDash([])
    }
    this.drawSmall()
    this.drawRoutes()
    this.drawLabels()
  }

  /** Places too small to see get a dot. */
  private drawSmall() {
    for (const place of this.world.places) {
      const [x, y, z] = this.globe.project(...place.at)
      if (z < 0.05 || this.sizeOf(place.id) > 4) continue
      const { colours } = this.surface
      const chosen = place.id === this.chosen
      this.surface.dot(x, y, chosen ? 4 : 2.2, colours[chosen ? 'chosen' : 'locked-line'])
    }
  }

  private readonly sizes = new Map<string, number>()
  private sizeOf(id: string) {
    if (!this.sizes.size)
      for (const { id, bounds } of this.shapes)
        this.sizes.set(id, Math.max(bounds[2] - bounds[0], bounds[3] - bounds[1]))
    return ((this.sizes.get(id) ?? 0) * Math.PI * this.globe.radius) / 180
  }

  private drawRoutes() {
    const { context, colours } = this.surface
    const towns = new Map(this.world.towns.map((town) => [town.id, town]))
    context.strokeStyle = colours.accent
    context.lineWidth = 1.6
    for (const { from, to, kind } of this.world.routes) {
      const a = towns.get(from)
      const b = towns.get(to)
      if (!a || !b || kind !== 'flight') continue
      context.beginPath()
      let drawing = false
      for (const [lon, lat] of between(a.at, b.at)) {
        const [x, y, z] = this.globe.project(lon, lat)
        if (z > 0 && drawing) context.lineTo(x, y)
        else if (z > 0) context.moveTo(x, y)
        drawing = z > 0
      }
      context.stroke()
    }
    for (const town of towns.values()) {
      const [x, y, z] = this.globe.project(...town.at)
      if (z > 0) this.surface.dot(x, y, 2.6, colours.accent)
    }
  }

  private drawLabels() {
    for (const place of this.world.places) {
      if (!place.open && place.id !== this.chosen) continue
      const [x, y, z] = this.globe.project(...place.at)
      if (z > 0.15) this.surface.label(place.name, x, y - 12)
    }
    if (this.zoom < 3) return
    for (const area of this.world.areas) {
      const at = this.middleOf(AREA + area.id)
      const [x, y, z] = at ? this.globe.project(...at) : [0, 0, 0]
      if (area.label && z > 0.3) this.surface.label(area.label, x, y + 4, 11, 500)
    }
  }

  private middleOf(id: string): LonLat | undefined {
    const bounds = this.shapes.find((shape) => shape.id === id)?.bounds
    return bounds && [(bounds[0] + bounds[2]) / 2, (bounds[1] + bounds[3]) / 2]
  }

  /** What's under a point on the screen. Small islands are easier to hit than they look. */
  find(point: Point): Found | undefined {
    const at = this.globe.invert(point)
    if (!at) return
    const shape = this.shapes.find((shape) => contains(shape, at))
    if (shape?.id.startsWith(AREA)) {
      const area = this.world.areas.find((area) => AREA + area.id === shape.id)
      if (area) return { area }
    }
    const near = this.world.places
      .filter((place) => this.sizeOf(place.id) <= 14)
      .map((place) => {
        const [x, y, z] = this.globe.project(...place.at)
        return { place, far: z > 0 ? Math.hypot(x - point[0], y - point[1]) : Infinity }
      })
      .sort((a, b) => a.far - b.far)[0]
    if (near && near.far < 10) return { place: near.place }
    const place = shape && this.places.get(shape.id)
    return place && { place }
  }

  turn(dx: number, dy: number) {
    cancelAnimationFrame(this.turning)
    const degrees = 180 / Math.PI / this.globe.radius
    const [lon, lat] = this.globe.centre
    this.globe.centre = [wrap(lon - dx * degrees), Math.max(-90, Math.min(90, lat + dy * degrees))]
    this.surface.redraw()
  }

  zoomBy(times: number) {
    this.zoom = Math.max(1, Math.min(CLOSEST, this.zoom * times))
    this.surface.redraw()
  }

  /** Turn to face a place, or jump there if the player's device asks for less movement. */
  face(place: PlaceSeed) {
    cancelAnimationFrame(this.turning)
    const [fromLon, fromLat] = this.globe.centre
    const dLon = wrap(place.at[0] - fromLon)
    const dLat = place.at[1] - fromLat
    const start = performance.now()
    const time = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 600
    const step = (now: number) => {
      const t = time ? Math.min(1, Math.max(0, now - start) / time) : 1
      const eased = 1 - (1 - t) ** 3
      this.globe.centre = [wrap(fromLon + dLon * eased), fromLat + dLat * eased]
      this.surface.redraw()
      if (t < 1) this.turning = requestAnimationFrame(step)
    }
    this.turning = requestAnimationFrame(step)
  }
}
