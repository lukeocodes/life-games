import type { LonLat, Topology } from '../seeds/types.ts'

/** A shape's edges as flat lists: lon, lat, lon, lat… Holes come after the edge they're in. */
export type Shape = { id: string; rings: Float32Array[]; bounds: Bounds }
/** West, south, east, north */
export type Bounds = [number, number, number, number]

export function shapesOf(topology: Topology): Shape[] {
  const { scale, translate } = topology.transform
  const arcs = topology.arcs.map((arc) => {
    let x = 0
    let y = 0
    return arc.map(([dx = 0, dy = 0]): LonLat => {
      x += dx
      y += dy
      return [x * scale[0] + translate[0], y * scale[1] + translate[1]]
    })
  })
  const ringOf = (indexes: number[]) => {
    const points: LonLat[] = []
    for (const index of indexes) {
      // A negative number means the same border, walked the other way
      const arc = index < 0 ? arcs[~index]?.toReversed() : arcs[index]
      points.push(...(arc ?? []).slice(points.length ? 1 : 0))
    }
    return Float32Array.from(points.flat())
  }
  return topology.objects.shapes.geometries.map((shape) => {
    const polygons = shape.type === 'Polygon' ? [shape.arcs] : shape.arcs
    const rings = polygons.flat().map(ringOf)
    return { id: shape.id, rings, bounds: boundsOf(rings) }
  })
}

export function boundsOf(rings: Float32Array[]): Bounds {
  const bounds: Bounds = [Infinity, Infinity, -Infinity, -Infinity]
  for (const ring of rings)
    for (let i = 0; i < ring.length; i += 2) {
      const x = ring[i] as number
      const y = ring[i + 1] as number
      bounds[0] = Math.min(bounds[0], x)
      bounds[1] = Math.min(bounds[1], y)
      bounds[2] = Math.max(bounds[2], x)
      bounds[3] = Math.max(bounds[3], y)
    }
  return bounds
}

/** Whether a point is in a shape: a line from it to the edge crosses an odd number of borders. */
export function contains({ rings, bounds }: Shape, [x, y]: LonLat): boolean {
  if (x < bounds[0] || x > bounds[2] || y < bounds[1] || y > bounds[3]) return false
  let inside = false
  for (const ring of rings)
    for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
      const [ax, ay, bx, by] = [ring[i], ring[i + 1], ring[j], ring[j + 1]] as [
        number,
        number,
        number,
        number,
      ]
      if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside
    }
  return inside
}
