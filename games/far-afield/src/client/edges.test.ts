import { expect, it } from 'vitest'
import { endsOf } from './edges.ts'

const screen = { width: 440, height: 956 }

it('reaches both ends of the screen, however the notch and the toolbar share what’s left', () => {
  const { above, below } = endsOf(screen, { width: 440, height: 796 })
  for (const notch of [20, 47, 62]) {
    expect(above).toBeGreaterThanOrEqual(notch)
    expect(below).toBeGreaterThanOrEqual(956 - 796 - notch)
  }
  // And hardly goes past them
  expect(above + 796 + below).toBeLessThan(956 * 1.07)
})

it('knows when the phone is on its side', () => {
  expect(endsOf(screen, { width: 956, height: 380 })).toEqual({ above: 60, below: 40 })
})

it('has nothing to fill when the page has the whole screen', () => {
  expect(endsOf(screen, { width: 440, height: 956 })).toEqual({ above: 0, below: 0 })
  expect(endsOf(screen, { width: 440, height: 1000 })).toEqual({ above: 0, below: 0 })
})
