import { expect, it } from 'vitest'
import { hueOf } from './hue'

it('gives a username one of five hues, the same whatever its capitals', () => {
  const hues = Array.from({ length: 100 }, (_, i) => hueOf(`person${i}`))
  expect(new Set(hues)).toEqual(new Set([0, 1, 2, 3, 4]))
  expect(hueOf('Kofi')).toBe(hueOf('kofi'))
})
