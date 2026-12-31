import { expect, it } from 'vitest'
import { readSeeds, worldFile } from '../seeds/read'
import type { LonLat } from '../seeds/types'
import { between, Globe, kmBetween, shortWay } from './projection'
import { contains, shapesOf } from './shapes'

const shapes = shapesOf(worldFile(readSeeds()).outline)
const placeAt = (at: LonLat) => shapes.find((shape) => contains(shape, at))?.id

it('finds the place under a point, there and back through the globe', () => {
  const globe = new Globe()
  globe.radius = 200
  globe.centre = [20, 20]
  for (const at of [
    [37.5, 0.5],
    [-1.5, 52.5],
    [2.5, 47],
  ] as LonLat[]) {
    const [x, y, z] = globe.project(...at)
    expect(z).toBeGreaterThan(0)
    const back = globe.invert([x, y]) as LonLat
    expect(back[0]).toBeCloseTo(at[0])
    expect(back[1]).toBeCloseTo(at[1])
  }
  expect(globe.invert([201, 0])).toBeUndefined()
})

it('knows whose land is whose, and whose nobody has settled', () => {
  expect(placeAt([37.5, 0.5])).toBe('KE')
  expect(placeAt([-1.5, 52.5])).toBe('GB')
  expect(placeAt([-6.5, 54.6])).toBe('GB')
  expect(placeAt([-8, 53])).toBe('IE')
  expect(placeAt([34.2, 45.2])).toBe('UA') // Crimea
  expect(placeAt([-13, 25])).toBe('EH')
  expect(placeAt([76, 34.5])).toBe('area:kashmir')
  expect(placeAt([20.9, 42.6])).toBe('area:kosovo')
  expect(placeAt([-30, 40])).toBeUndefined()
})

it('measures a place that crosses the date line the short way round', () => {
  const russia = shapes.find((shape) => shape.id === 'RU')
  if (!russia) throw new Error('No Russia')
  const [west, , east] = shortWay(russia.rings, russia.bounds)
  expect(west).toBeGreaterThan(15)
  expect(east).toBeLessThan(195)
})

it('flies the short way between two towns', () => {
  const path = between([-0.1, 51.5], [36.8, -1.3])
  expect(path[0]?.[0]).toBeCloseTo(-0.1)
  expect(path.at(-1)?.[1]).toBeCloseTo(-1.3)
})

it('knows how far it is from London to Nairobi', () => {
  expect(kmBetween([-0.119, 51.502], [36.815, -1.281])).toBeCloseTo(6818, -1)
})
