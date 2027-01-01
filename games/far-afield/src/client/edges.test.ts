import { expect, it } from 'vitest'
import { overBy } from './edges.ts'

const screen = { width: 440, height: 956 }

it('measures what the notch and the bars take, whichever way up the phone is', () => {
  expect(overBy(screen, { width: 440, height: 796 })).toBe(160)
  expect(overBy(screen, { width: 956, height: 380 })).toBe(60)
})

it('has nothing to fill when the page has the whole screen', () => {
  expect(overBy(screen, { width: 440, height: 956 })).toBe(0)
  expect(overBy(screen, { width: 440, height: 1000 })).toBe(0)
})
