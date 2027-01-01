import { describe, expect, it, vi } from 'vitest'
import type { PlaceFile, PlaceSeed, WorldFile } from '../seeds/types.ts'
import type { Surface } from './canvas.ts'
import { CountryView } from './country.ts'
import { GlobeView } from './globe.ts'
import { flatten } from './projection.ts'

const surface = { width: 400, height: 300, redraw: () => {} } as unknown as Surface
const outline = {
  transform: { scale: [1, 1], translate: [0, 0] },
  arcs: [],
  objects: { shapes: { geometries: [] } },
}
const world = { places: [], biomes: [] } as unknown as WorldFile

vi.stubGlobal('cancelAnimationFrame', () => {})

describe('pinching a map', () => {
  it('keeps what’s under the fingers there on the globe', () => {
    const view = new GlobeView(surface, world, [])
    view.globe.radius = 140
    view.globe.middle = [200, 150]
    view.globe.centre = [20, 10]
    const under = view.globe.invert([240, 120])
    view.zoomBy(1.5, [240, 120])
    expect(view.zoom).toBe(1.5)
    const now = view.globe.invert([240, 120])
    expect(now?.[0]).toBeCloseTo(under?.[0] ?? 0, -0.5)
    expect(now?.[1]).toBeCloseTo(under?.[1] ?? 0, -0.5)
  })

  it('keeps it there on a country, and never drags the country off the screen', () => {
    const file = { open: false, outline } as unknown as PlaceFile
    const view = new CountryView(surface, world, [], {} as PlaceSeed, file)
    const where = () => {
      const { zoom, shift } = view as unknown as { zoom: number; shift: [number, number] }
      return flatten([0, 0, 4, 3], { width: 400, height: 300, edge: 0, zoom, shift }).project(3, 2)
    }
    const before = where()
    view.zoomBy(3, before)
    expect(where()[0]).toBeCloseTo(before[0])
    expect(where()[1]).toBeCloseTo(before[1])
    view.turn(9999, 9999)
    const [left, top] = where()
    view.zoomBy(0.01)
    expect(left).toBeGreaterThan(before[0])
    expect(top).toBeGreaterThan(before[1])
    expect(where()).toEqual(before)
  })
})
