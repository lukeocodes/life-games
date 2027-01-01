import { expect, it } from 'vitest'
import { sortsOf } from './words'

it('calls places what they are', () => {
  const of = (...kinds: ('city' | 'town' | 'village')[]) => sortsOf(kinds.map((kind) => ({ kind })))
  expect(of('city')).toBe('City')
  expect(of('town')).toBe('Town')
  expect(of('village', 'village')).toBe('Villages')
  expect(of('town', 'city', 'city')).toBe('Cities and towns')
  expect(of()).toBe('')
})
