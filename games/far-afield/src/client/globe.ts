import type { Drawn } from '../play/trips.ts'
import type { LonLat, PlaceSeed, WorldFile } from '../seeds/types.ts'
import type { Surface } from './canvas.ts'
import { between, Globe, type Point, wrap } from './projection.ts'
import { towards, type Way } from './reach.ts'
import { contains, type Shape } from './shapes.ts'

/** Close enough to pick out a small country. Going closer is what opening a place is for. */
const CLOSEST = 7
const AREA = 'area:'

export type Travels = Drawn & { here: string }
export type Found = { place: PlaceSeed } | { area: { id: string; label: string } }

/** The whole world, turned by dragging. Open places are coloured and the rest are grey. */
export class GlobeView {
  readonly globe = new Globe()
  zoom = 1
  chosen: string | undefined
  /** Where they've been, once they're playing */
  travels: Travels | undefined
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
      context.fillStyle = colours[place?.open ? 'open' : chosen ? 'chosen' : 'locked']
      context.fill('evenodd')
      // A border nobody has settled is dotted
      context.setLineDash(place ? [] : [2, 3])
      const outlined = !place || chosen
      context.lineWidth = outlined ? (place ? 1.8 : 1.1) : 0.6
      context.strokeStyle = colours[outlined ? 'ink' : 'locked-line']
      context.stroke()
      context.setLineDash([])
    }
    this.drawSmall()
    this.drawTravels()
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

  /** Each line of their travels once, and a dot at each end */
  private drawTravels() {
    const { surface, globe, travels } = this
    for (const town of this.world.towns) {
      const [x, y, z] = globe.project(...town.at)
      if (z > 0) surface.dot(x, y, 2, surface.colours['locked-line'])
    }
    if (!travels) return
    const lines = travels.lines.map(({ from, to, by, dotted }) => {
      const path = new Path2D()
      let drawing = false
      for (const at of between(from.at, to.at)) {
        const [x, y, z] = globe.project(...at)
        if (z > 0 && drawing) path.lineTo(x, y)
        else if (z > 0) path.moveTo(x, y)
        drawing = z > 0
      }
      return { path, by, dotted }
    })
    surface.lines(lines)
    for (const { id, at, stopped } of travels.dots) {
      const [x, y, z] = globe.project(...at)
      if (z > 0) surface.stop(x, y, id === travels.here ? 5 : 3.2, stopped)
    }
  }

  private drawLabels() {
    for (const place of this.world.places) {
      if (!place.open && place.id !== this.chosen) continue
      const [x, y, z] = this.globe.project(...place.at)
      if (z > 0.15) this.surface.label(place.name, x, y - 12)
    }
    if (this.zoom < 3) return
    this.drawStops()
    for (const area of this.world.areas) {
      const at = this.middleOf(AREA + area.id)
      const [x, y, z] = at ? this.globe.project(...at) : [0, 0, 0]
      if (area.label && z > 0.3) this.surface.label(area.label, x, y + 4, 11, 500)
    }
  }

  /** The names of where they've been, as far as there's room for them */
  private drawStops() {
    const { travels, globe, surface } = this
    const taken: [number, number][] = []
    const last = (id: string) => Number(id === travels?.here)
    for (const { name, at } of travels?.dots.toSorted((a, b) => last(b.id) - last(a.id)) ?? []) {
      const [x, y, z] = globe.project(...at)
      if (z < 0.15 || taken.some(([a, b]) => Math.abs(a - x) < 76 && Math.abs(b - y) < 16)) continue
      taken.push([x, y])
      surface.label(name, x, y + 17, 12)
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

  /** The next place that way from the one they've chosen, or the one nearest the middle */
  next(way: Way): PlaceSeed | undefined {
    const from = this.places.get(this.chosen ?? '')
    const [lon, lat] = from?.at ?? this.globe.centre
    const spots = this.world.places.flatMap((it) => {
      const narrow = Math.cos((((lat + it.at[1]) / 2) * Math.PI) / 180)
      return it === from ? [] : [{ it, x: wrap(it.at[0] - lon) * narrow, y: lat - it.at[1] }]
    })
    return towards(spots, from && way)
  }

  turn(dx: number, dy: number) {
    cancelAnimationFrame(this.turning)
    const degrees = 180 / Math.PI / this.globe.radius
    const [lon, lat] = this.globe.centre
    // Near the poles it has to turn further to move as far
    const across = degrees / Math.max(0.25, Math.cos((lat * Math.PI) / 180))
    this.globe.centre = [wrap(lon - dx * across), Math.max(-90, Math.min(90, lat + dy * degrees))]
    this.surface.redraw()
  }

  /** Closer or further, keeping what's at a point on the screen where it is. */
  zoomBy(times: number, at?: Point) {
    const { globe, surface } = this
    const before = this.zoom
    this.zoom = Math.max(1, Math.min(CLOSEST, before * times))
    surface.redraw()
    if (!at || this.zoom === before) return
    const [x, y] = [at[0] - globe.middle[0], at[1] - globe.middle[1]]
    const far = Math.hypot(x, y)
    const old = globe.radius
    globe.radius *= this.zoom / before
    if (!far) return
    const angle = (radius: number) => Math.asin(Math.min(1, far / radius))
    const back = ((angle(globe.radius) - angle(old)) * globe.radius) / far
    this.turn(x * back, y * back)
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
