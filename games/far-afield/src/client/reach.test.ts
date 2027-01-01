import { expect, it } from 'vitest'
import { codesFor, farTo, towards } from './reach.ts'

const box = (left: number, top: number, wide = 40, tall = 20) => ({
  left,
  top,
  right: left + wide,
  bottom: top + tall,
})

it('moves to what’s that way, and to the nearest first', () => {
  const from = box(100, 100)
  expect(farTo(from, box(100, 60), 'down')).toBeUndefined()
  expect(farTo(from, box(160, 100), 'down')).toBeUndefined()
  const [below, lower, aslant] = [box(100, 130), box(100, 190), box(260, 130)]
  const far = (to: typeof below) => farTo(from, to, 'down') ?? Number.NaN
  expect(far(below)).toBeLessThan(far(lower))
  expect(far(below)).toBeLessThan(far(aslant))
})

it('makes a different code for everything, as short as they can be', () => {
  expect(codesFor(3)).toEqual(['1', '2', '3'])
  expect(codesFor(9)[8]).toBe('21')
  const many = codesFor(70)
  expect(new Set(many).size).toBe(70)
  expect(new Set(many.map((each) => each.length))).toEqual(new Set([3]))
})

it('goes to the nearest thing that way on a map, and to the nearest of all at first', () => {
  const spots = [
    { it: 'near', x: 2, y: -4 },
    { it: 'right', x: 10, y: 1 },
    { it: 'far right', x: 30, y: 0 },
    { it: 'below', x: 1, y: 8 },
  ]
  expect(towards(spots, 'right')).toBe('right')
  expect(towards(spots, 'down')).toBe('below')
  expect(towards(spots, 'left')).toBeUndefined()
  expect(towards(spots, undefined)).toBe('near')
})
