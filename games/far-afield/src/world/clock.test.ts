import { expect, it } from 'vitest'
import { seasonOf } from '../art/palette'
import { hoursUntil, lightAt, momentAt } from './clock'

const NAIROBI = -1.3
const LONDON = 51.5

it('fits a day into 24 minutes, and starts it earlier in the east', () => {
  const start = Date.UTC(2026, 0, 1)
  expect(momentAt(start, 0, 24, [0, 0])).toEqual({ day: 1, hour: 0 })
  expect(momentAt(start + 60_000, 0, 24, [0, 0]).hour).toBeCloseTo(1)
  expect(momentAt(start, 5, 24, [0, 0]).hour).toBeCloseTo(5)
  expect(momentAt(start, 0, 24, [45, 0]).hour).toBeCloseTo(3)
  expect(momentAt(start + 365 * 24 * 60_000, 0, 24, [0, 0]).day).toBe(1)
})

it('puts the sun high over Kenya and low over London in winter', () => {
  expect(lightAt({ day: 80, hour: 12 }, NAIROBI).height).toBeGreaterThan(85)
  expect(lightAt({ day: 355, hour: 12 }, LONDON).height).toBeLessThan(16)
  expect(lightAt({ day: 355, hour: 12 }, LONDON).height).toBeGreaterThan(14)
})

it('points shadows away from the sun', () => {
  const morning = lightAt({ day: 172, hour: 8 }, LONDON).lean
  const evening = lightAt({ day: 172, hour: 16 }, LONDON).lean
  expect(morning[0]).toBeLessThan(0) // west
  expect(evening[0]).toBeGreaterThan(0) // east
  // North of the sun, noon shadows point north, which is up the screen
  expect(lightAt({ day: 355, hour: 12 }, LONDON).lean[1]).toBeLessThan(0)
})

it('never jumps between the sun’s shadows and the moon’s', () => {
  for (const latitude of [NAIROBI, LONDON, 60])
    for (let hour = 0; hour < 24; hour += 0.02) {
      const a = lightAt({ day: 172, hour }, latitude)
      const b = lightAt({ day: 172, hour: hour + 0.02 }, latitude)
      const turned = Math.hypot(a.lean[0] - b.lean[0], a.lean[1] - b.lean[1])
      if (turned > 0.5) expect(a.dark + b.dark).toBe(0)
      expect(Math.abs(a.dark - b.dark)).toBeLessThan(0.02)
    }
})

it('knows when dawn and dusk are', () => {
  expect(hoursUntil('dawn', { day: 80, hour: 0 }, NAIROBI)).toBeCloseTo(6, 0)
  expect(hoursUntil('dusk', { day: 80, hour: 0 }, NAIROBI)).toBeCloseTo(18, 0)
  expect(hoursUntil('dusk', { day: 172, hour: 12 }, 80)).toBe(24)
})

it('turns the seasons over in the south, and has rains near the equator', () => {
  expect(seasonOf(200, LONDON)).toBe('summer')
  expect(seasonOf(200, -40)).toBe('winter')
  expect(seasonOf(10, 58)).toBe('snow')
  expect(seasonOf(100, NAIROBI)).toBe('rains')
  expect(seasonOf(200, NAIROBI)).toBe('dry')
})
