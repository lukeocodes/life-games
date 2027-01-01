import { expect, it } from 'vitest'
import { cellsFor, ROOM } from './area-scene'

/** A page on a computer, on a short laptop and on a phone */
const PAGES = [
  [540, 640],
  [520, 480],
  [336, 486],
] as const

it.each(PAGES)('has room for every animal on two pages of %i by %i', (width, height) => {
  for (const many of [0, 1, 13, 50, 167, 261, 400]) {
    const { cells, each, tall } = cellsFor(many, width, height)
    expect(cells.length).toBeGreaterThanOrEqual(many)
    // A thumb can press any of them
    expect(each).toBeGreaterThanOrEqual(ROOM[0])
    expect(tall).toBeGreaterThanOrEqual(height)
    for (const side of [0, 1]) {
      const own = cells.filter((cell) => cell.side === side)
      expect(new Set(own.map(({ x, y }) => `${x},${y}`)).size).toBe(own.length)
      for (const { x, y } of own) {
        expect(x > 0 && x < width && y > 0 && y < tall).toBe(true)
        // Nothing's under the name of the place
        if (!side) expect(x > 290 || y > 130).toBe(true)
      }
    }
  }
})

it('shows all of them at once on a computer', () => {
  expect(cellsFor(261, 540, 640).tall).toBe(640)
})
