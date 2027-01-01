import type { LonLat } from '../seeds/types.ts'
import { type Bounds, boundsOf } from './shapes.ts'

const RAD = Math.PI / 180

export type Point = [number, number]

/** A globe seen from far away, turned so that `centre` faces us. */
export class Globe {
  centre: LonLat = [15, 28]
  radius = 1
  middle: Point = [0, 0]

  /** Where a point lands, and how far towards us it is. Below 0 is the far side. */
  project(lon: number, lat: number): [number, number, number] {
    const turn = (lon - this.centre[0]) * RAD
    const tilt = this.centre[1] * RAD
    const cosLat = Math.cos(lat * RAD)
    const sinLat = Math.sin(lat * RAD)
    const x = cosLat * Math.sin(turn)
    const y = Math.cos(tilt) * sinLat - Math.sin(tilt) * cosLat * Math.cos(turn)
    const z = Math.sin(tilt) * sinLat + Math.cos(tilt) * cosLat * Math.cos(turn)
    return [this.middle[0] + x * this.radius, this.middle[1] - y * this.radius, z]
  }

  /** The place on the globe under a point on the screen, if there is one. */
  invert([px, py]: Point): LonLat | undefined {
    const x = (px - this.middle[0]) / this.radius
    const y = (this.middle[1] - py) / this.radius
    const far = x * x + y * y
    if (far > 1) return
    const z = Math.sqrt(1 - far)
    const tilt = this.centre[1] * RAD
    const lat = Math.asin(y * Math.cos(tilt) + z * Math.sin(tilt)) / RAD
    const lon = this.centre[0] + Math.atan2(x, z * Math.cos(tilt) - y * Math.sin(tilt)) / RAD
    return [wrap(lon), lat]
  }

  /**
   * Add a shape's edge to the path. Points on the far side slide out to the rim, so a country
   * going over the horizon is cut off there. Returns false if none of it faces us.
   */
  trace(context: CanvasRenderingContext2D, ring: Float32Array): boolean {
    const points: Point[] = []
    let seen = false
    for (let i = 0; i < ring.length; i += 2) {
      let [x, y, z] = this.project(ring[i] as number, ring[i + 1] as number)
      if (z < 0) {
        const dx = x - this.middle[0]
        const dy = y - this.middle[1]
        const stretch = this.radius / (Math.hypot(dx, dy) || 1)
        x = this.middle[0] + dx * stretch
        y = this.middle[1] + dy * stretch
      } else seen = true
      points.push([x, y])
    }
    if (!seen) return false
    points.forEach(([x, y], i) => {
      if (i) context.lineTo(x, y)
      else context.moveTo(x, y)
    })
    context.closePath()
    return true
  }
}

export const wrap = (lon: number) => ((((lon + 180) % 360) + 360) % 360) - 180

export type Flat = {
  project: (lon: number, lat: number) => Point
  /** Add a shape's edge to a path */
  trace: (path: Path2D, ring: Float32Array) => void
}

/** One place laid flat to fill a box, with north at the top. */
export function flatten(
  bounds: Bounds,
  box: { width: number; height: number; edge: number; zoom?: number; shift?: Point },
): Flat {
  const [west, south, east, north] = bounds
  // Antarctica is all the way round the pole, so look down on it
  const polar = north < -55 && east - west > 200
  const middle = [(west + east) / 2, (south + north) / 2] as const
  const squash = Math.cos(middle[1] * RAD)
  const place = polar
    ? (lon: number, lat: number): Point => [
        (90 + lat) * Math.sin(lon * RAD),
        (90 + lat) * Math.cos(lon * RAD),
      ]
    : (lon: number, lat: number): Point => [(lon - middle[0]) * squash, lat - middle[1]]
  // Whole turns of the world that bring a point to the side of it we're looking at
  const turns = (lon: number) => (polar ? 0 : 360 * Math.round((middle[0] - lon) / 360))
  const width = polar ? 2 * (90 + north) : (east - west) * squash
  const height = polar ? width : north - south
  const { zoom = 1, shift = [0, 0] } = box
  const scale =
    zoom *
    Math.min((box.width - 2 * box.edge) / (width || 1), (box.height - 2 * box.edge) / (height || 1))
  const onPage = (lon: number, lat: number): Point => {
    const [x, y] = place(lon, lat)
    return [box.width / 2 + shift[0] + x * scale, box.height / 2 + shift[1] - y * scale]
  }
  return {
    project: (lon, lat) => onPage(lon + turns(lon), lat),
    trace: (path, ring) => {
      // Move the whole edge or none of it, or it would be torn across the page
      const [ringWest, , ringEast] = boundsOf([ring])
      const shift = turns((ringWest + ringEast) / 2)
      for (let i = 0; i < ring.length; i += 2) {
        const [x, y] = onPage((ring[i] as number) + shift, ring[i + 1] as number)
        if (i) path.lineTo(x, y)
        else path.moveTo(x, y)
      }
      path.closePath()
    },
  }
}

/** The bounds of a place that crosses the date line, measured the short way round. */
export function shortWay(rings: Float32Array[], bounds: Bounds): Bounds {
  if (bounds[2] - bounds[0] < 300 || bounds[3] < -55) return bounds
  let west = 360
  let east = 0
  for (const ring of rings)
    for (let i = 0; i < ring.length; i += 2) {
      const lon = ((ring[i] as number) + 360) % 360
      west = Math.min(west, lon)
      east = Math.max(east, lon)
    }
  return [west, bounds[1], east, bounds[3]]
}

/** Points along the shortest way round the world between two places. */
export function between(from: LonLat, to: LonLat, steps = 48): LonLat[] {
  const vector = ([lon, lat]: LonLat) => [
    Math.cos(lat * RAD) * Math.cos(lon * RAD),
    Math.cos(lat * RAD) * Math.sin(lon * RAD),
    Math.sin(lat * RAD),
  ]
  const a = vector(from)
  const b = vector(to)
  return Array.from({ length: steps + 1 }, (_, i): LonLat => {
    const t = i / steps
    const [x = 0, y = 0, z = 0] = a.map((v, k) => v * (1 - t) + (b[k] ?? 0) * t)
    return [Math.atan2(y, x) / RAD, Math.atan2(z, Math.hypot(x, y)) / RAD]
  })
}

/** How far it is between two places, in kilometres */
export function kmBetween([lon, lat]: LonLat, [toLon, toLat]: LonLat): number {
  const across = Math.sin(((toLon - lon) * RAD) / 2) ** 2
  const up = Math.sin(((toLat - lat) * RAD) / 2) ** 2
  const h = up + Math.cos(lat * RAD) * Math.cos(toLat * RAD) * across
  return 2 * 6371 * Math.asin(Math.sqrt(h))
}
