import { expect, it } from 'vitest'
import { isSong, isWater, type SpotKind } from '../play/spots'
import { Field } from './field'
import { closeTo, NEAR, NEEDS, rustle } from './signs'

const at = (i: number, kind: SpotKind, x: number) => ({ i, kind, x, y: 0 })
const spots = [at(1, 'song', 200), at(2, 'river', -100), at(3, 'grass', 900)]
const fieldWith = (kit: string[], live = spots) =>
  Object.assign(Object.create(Field.prototype), {
    spots: live,
    signs: new Map(live.map((spot) => [spot.i, { spot }])),
    groups: [],
    context: { me: { kit } },
  }) as Field
const me = { x: 0, y: 0 }
const view = { x: -50, y: -400, wide: 100, tall: 800 }

it('asks for binoculars for every singing bird, and a rod for all water with fish', () => {
  for (const kind of ['grass', 'tree', 'song', 'shore', 'river', 'surf', 'shoal', 'town'] as const)
    expect(NEEDS[kind]?.kit).toBe(isSong(kind) ? 'binoculars' : isWater(kind) ? 'rod' : undefined)
})

it('says what they need for the nearest thing they can’t follow, once its badge shows', () => {
  expect(fieldWith([]).lacking(me)).toBe('You need a rod to fish here')
  expect(fieldWith(['first-rod']).lacking(me)).toBe('You need binoculars to spot this bird')
  expect(fieldWith(['first-rod', 'binoculars']).lacking(me)).toBe('')
  expect(fieldWith([]).lacking({ x: 200 + NEAR, y: 0 })).toBe('')
})

it('points the arrow only at what they have the kit for', () => {
  expect(fieldWith([]).hint(me, view)?.x).toBe(900)
  expect(fieldWith(['binoculars']).hint(me, view)?.x).toBe(200)
  expect(fieldWith(['binoculars', 'first-rod']).hint(me, view)?.x).toBe(-100)
  expect(fieldWith([], spots.slice(0, 2)).hint(me, view)).toBeUndefined()
})

it('fades a badge in as they come near, and rustles in bursts', () => {
  expect([closeTo(NEAR), closeTo(NEAR - 20), closeTo(0)]).toEqual([0, 0.5, 1])
  const all = Array.from({ length: 400 }, (_, i) => rustle(i * 20, 3))
  expect(Math.max(...all.map(Math.abs))).toBeLessThanOrEqual(1)
  expect(Math.max(...all)).toBeGreaterThan(0.8)
  expect(all.filter((each) => each === 0).length).toBeGreaterThan(100)
})
