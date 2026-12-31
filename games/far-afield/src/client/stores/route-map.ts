import type { Mode } from '../../play/trips.ts'
import type { LonLat, Topology } from '../../seeds/types.ts'
import { type Colours, wayColour } from '../canvas.ts'
import type { Context } from '../context.ts'
import { el } from '../dom.ts'
import { between, Globe, type Point } from '../projection.ts'
import { type Shape, shapesOf } from '../shapes.ts'

type Place = { name: string; at: LonLat }
export type Way = Place & { chosen: boolean }

const shapes = new WeakMap<Topology, Shape[]>()
function shapesIn(outline: Topology): Shape[] {
  const found = shapes.get(outline) ?? shapesOf(outline)
  shapes.set(outline, found)
  return found
}

/** A piece of the world map, zoomed to fit the way somewhere. Other ways from here are fainter. */
export function routeMap(
  context: Context,
  {
    from,
    to,
    by,
    words,
    all = false,
  }: { from: Place; to: Way[]; by: Mode; words: string; all?: boolean },
): HTMLElement {
  const canvas = el('canvas')
  canvas.setAttribute('role', 'img')
  canvas.setAttribute('aria-label', words)
  const draw = () => {
    const [w, h, dots] = [canvas.clientWidth, canvas.clientHeight, devicePixelRatio || 1]
    if (!w || !h) return
    canvas.width = Math.round(w * dots)
    canvas.height = Math.round(h * dots)
    const brush = canvas.getContext('2d') as CanvasRenderingContext2D
    brush.scale(dots, dots)
    const globe = fitted([from, ...to.filter(({ chosen }) => all || chosen)], w, h)
    const style = getComputedStyle(canvas)
    const colour = (name: keyof Colours) => style.getPropertyValue(`--${name}`).trim()
    drawLand(brush, globe, context, colour)
    drawWays(brush, globe, from, to, colour(wayColour(by)), colour('halo'))
    drawNames(brush, globe, [{ ...from, chosen: true }, ...to], { w, h }, colour)
  }
  new ResizeObserver(draw).observe(canvas)
  return el('div', { className: 'chart' }, canvas)
}

/** A globe turned and zoomed so that some places are all in view, with room for their names. */
function fitted(places: Place[], w: number, h: number): Globe {
  const globe = new Globe()
  const lons = places.map(({ at }) => at[0])
  const lats = places.map(({ at }) => at[1])
  const middle = (all: number[]) => (Math.min(...all) + Math.max(...all)) / 2
  globe.centre = [middle(lons), middle(lats)]
  globe.radius = 1000
  const points = places.map(({ at }) => globe.project(...at))
  const [xs, ys] = [points.map(([x]) => x), points.map(([, y]) => y)]
  const across = Math.max(1, Math.max(...xs) - Math.min(...xs))
  const down = Math.max(1, Math.max(...ys) - Math.min(...ys))
  const [wide, tall] = [w - 2 * Math.min(90, w * 0.24), h - 2 * Math.min(70, h * 0.24)]
  const k = Math.min(wide / across, tall / down, 8)
  globe.radius = 1000 * k
  globe.middle = [w / 2 - k * middle(xs), h / 2 - k * middle(ys)]
  return globe
}

function drawLand(
  brush: CanvasRenderingContext2D,
  globe: Globe,
  context: Context,
  colour: (name: keyof Colours) => string,
) {
  const [world, ...open] = context.outlines
  const near = new Set(context.guide.world.places.filter((each) => each.open).map(({ id }) => id))
  brush.fillStyle = colour('sea')
  brush.fillRect(0, 0, brush.canvas.width, brush.canvas.height)
  brush.lineWidth = 0.8
  const draw = ({ id, rings }: Shape, fill: string) => {
    brush.beginPath()
    const seen = rings.map((ring) => globe.trace(brush, ring)).some(Boolean)
    if (!seen) return
    brush.fillStyle = fill
    brush.fill('evenodd')
    // Borders nobody's settled are dotted, as they are on the world map
    const area = id.startsWith('area')
    brush.setLineDash(area ? [2, 3] : [])
    brush.strokeStyle = colour(area ? 'ink' : 'line')
    brush.stroke()
  }
  for (const shape of world ? shapesIn(world) : [])
    if (!near.has(shape.id)) draw(shape, colour('locked'))
  for (const outline of open) for (const shape of shapesIn(outline)) draw(shape, colour('open'))
  brush.setLineDash([])
}

function drawWays(
  brush: CanvasRenderingContext2D,
  globe: Globe,
  from: Place,
  to: Way[],
  line: string,
  halo: string,
) {
  const ways = to
    .toSorted((a, b) => Number(a.chosen) - Number(b.chosen))
    .map(({ at, chosen }) => {
      const path = new Path2D()
      let drawing = false
      for (const each of between(from.at, at)) {
        const [x, y, z] = globe.project(...each)
        if (z > 0 && drawing) path.lineTo(x, y)
        else if (z > 0) path.moveTo(x, y)
        drawing = z > 0
      }
      return { path, chosen }
    })
  brush.lineCap = 'round'
  for (const { path, chosen } of ways) {
    brush.globalAlpha = chosen ? 1 : 0.55
    brush.lineWidth = chosen ? 6.4 : 4.6
    brush.strokeStyle = halo
    brush.stroke(path)
    brush.lineWidth = chosen ? 3.4 : 2
    brush.strokeStyle = line
    brush.stroke(path)
  }
  brush.globalAlpha = 1
}

/** Some of the map that's taken. Names matter more than the line under them. */
type Room = { x: number; y: number; w: number; h: number; weight?: number }
const shared = (a: Room, b: Room) =>
  Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) *
  Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y))

/** Dots, and each name wherever it covers the least. The ones that matter most go first. */
function drawNames(
  brush: CanvasRenderingContext2D,
  globe: Globe,
  places: Way[],
  { w, h }: { w: number; h: number },
  colour: (name: keyof Colours) => string,
) {
  const at = places.map((place): Point => {
    const [x, y] = globe.project(...place.at)
    return [x, y]
  })
  const taken: Room[] = at.map(([x, y]) => ({ x: x - 7, y: y - 7, w: 14, h: 14 }))
  const [here] = at
  // The chosen way itself, as a row of small squares
  at.forEach(([x, y], i) => {
    if (!i || !here || !places[i]?.chosen) return
    for (let t = 0.1; t < 1; t += 0.05)
      taken.push({
        x: here[0] + (x - here[0]) * t - 3,
        y: here[1] + (y - here[1]) * t - 3,
        w: 6,
        h: 6,
      })
  })
  brush.strokeStyle = colour('halo')
  brush.lineJoin = 'round'
  places.forEach(({ chosen }, i) => {
    const [x, y] = at[i] as Point
    brush.beginPath()
    brush.arc(x, y, chosen ? 6 : 4.5, 0, 2 * Math.PI)
    brush.fillStyle = colour('ink')
    brush.fill()
    brush.lineWidth = 2
    brush.stroke()
  })
  const order = places
    .map((_, i) => i)
    .sort((a, b) => Number(places[b]?.chosen) - Number(places[a]?.chosen))
  for (const i of order) {
    const { name, chosen } = places[i] as Way
    const [x, y] = at[i] as Point
    if (x < 0 || y < 0 || x > w || y > h) continue
    const size = chosen ? 17 : 15
    brush.font = `${chosen ? 700 : 600} ${size}px system-ui, sans-serif`
    const wide = brush.measureText(name).width + 4
    const under = Math.max(4, Math.min(w - 4 - wide, x - wide / 2))
    const spots: Room[] = [
      { x: x + 11, y: y - size * 0.6 },
      { x: x - 11 - wide, y: y - size * 0.6 },
      { x: under, y: y + 9 },
      { x: under, y: y - 11 - size },
      { x: x + 9, y: y - size * 1.5 },
      { x: x + 9, y: y + 3 },
      { x: x - 9 - wide, y: y - size * 1.5 },
      { x: x - 9 - wide, y: y + 3 },
    ].map((spot) => ({ ...spot, w: wide, h: size * 1.2 }))
    const cost = (spot: Room) => {
      const out = spot.w * spot.h - shared(spot, { x: 4, y: 4, w: w - 8, h: h - 8 })
      return out * 3 + taken.reduce((sum, each) => sum + shared(spot, each) * (each.weight ?? 1), 0)
    }
    const best = spots.toSorted((a, b) => cost(a) - cost(b))[0] as Room
    // Only where they're going has to have its name when there's nowhere for it
    if (cost(best) > (chosen ? wide * 9 : 60) && i && places.length > 2) continue
    taken.push({ ...best, weight: 4 })
    brush.lineWidth = 4.5
    brush.strokeText(name, best.x + 2, best.y + size)
    brush.fillStyle = colour('ink')
    brush.fillText(name, best.x + 2, best.y + size)
  }
}
