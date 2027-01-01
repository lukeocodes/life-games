import { expect, it } from 'vitest'
import { follow, NEAREST } from './follow.ts'

const [seen, long] = [600, 2000]
/** Where on the screen they are, from 0 to 1 */
const on = (at: number) => (at - follow(at, seen, long)) / seen

it('keeps them in the middle, away from the edge of the map', () => {
  for (const at of [300, 1000, 1700]) expect(on(at)).toBe(0.5)
})

it('stops at the edge of the map, until they’re nearer the edge of the screen', () => {
  expect(follow(250, seen, long)).toBe(0)
  expect(follow(1750, seen, long)).toBe(long - seen)
})

it('goes past the edge of the map, to keep them out of the corners', () => {
  expect(on(10)).toBeCloseTo(NEAREST)
  expect(on(long - 10)).toBeCloseTo(1 - NEAREST)
})
