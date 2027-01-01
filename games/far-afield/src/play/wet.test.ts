import { describe, expect, it } from 'vitest'
import { DRIES, keepsOff, levelOf, paceOf, type Underfoot, wetAfter, wetWords } from './wet'

const bare = keepsOff({})
const jacket = keepsOff({ coat: 'rain-jacket' })
const waders = keepsOff({ feet: 'waders' })
const after = (seconds: number, rain: number, dry = bare, under?: Underfoot, wet = 0) => {
  for (let t = 0; t < seconds; t += 1 / 60) wet = wetAfter(wet, 1 / 60, { under, rain, dry })
  return wet
}

describe('getting wet', () => {
  it('takes a while in the rain, and longer in a drizzle', () => {
    expect(after(5, 1)).toBeLessThan(0.1)
    expect(after(40, 1)).toBeGreaterThan(0.45)
    expect(after(85, 1)).toBe(1)
    expect(after(85, 0.1)).toBeLessThan(0.5)
  })

  it('is quick in the water', () => {
    expect(after(4, 0, bare, 'water')).toBeGreaterThan(0.3)
    expect(after(13, 0, bare, 'water')).toBe(1)
  })

  it('takes the right clothes for each', () => {
    expect(after(200, 1, jacket)).toBe(0)
    expect(after(200, 0, waders, 'water')).toBe(0)
    expect(after(200, 1, waders)).toBe(1)
    expect(after(200, 0, jacket, 'water')).toBe(1)
  })

  it('wears off on dry land, and in the rain under a jacket', () => {
    expect(after(DRIES + 1, 0, bare, undefined, 1)).toBe(0)
    expect(after(DRIES + 1, 1, jacket, undefined, 1)).toBe(0)
  })
})

it('slows people down for shrubs, water and being wet', () => {
  expect(paceOf(undefined, 0, bare)).toBe(1)
  expect(paceOf(undefined, 1, bare)).toBeCloseTo(0.6)
  expect(paceOf('shrub', 0, bare)).toBe(0.5)
  // Wading is slowest, and waders help without making it as quick as land
  expect(paceOf('water', 0, bare)).toBeLessThan(paceOf('shrub', 1, bare) + 0.1)
  expect(paceOf('water', 0, waders)).toBeGreaterThan(paceOf('water', 0, bare))
  expect(paceOf('water', 0, waders)).toBeLessThan(1)
  expect(paceOf('water', 0, jacket)).toBe(paceOf('water', 0, bare))
})

it('says each step once on the way up and on the way down', () => {
  const said: string[] = []
  let level = 0
  const at = (wet: number) => {
    const next = levelOf(wet, level)
    if (next !== level) said.push(wetWords(next, level))
    level = next
  }
  for (let i = 0; i <= 100; i++) at(i / 100)
  // Hovering about a step says nothing more
  for (let i = 0; i < 20; i++) at(i % 2 ? 0.88 : 0.91)
  for (let i = 100; i >= 0; i--) at(i / 100)
  expect(said).toHaveLength(6)
  expect(new Set(said).size).toBe(6)
  expect(said.at(-1)).toBe('You’re dry again')
})
