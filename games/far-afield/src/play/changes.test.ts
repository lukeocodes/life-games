import { expect, it } from 'vitest'
import { changesTo, withChanges } from './changes.ts'

const before = {
  coins: 5,
  best: { fox: { n: 1 }, owl: { n: 2 } },
  met: ['fox', 'owl'],
  unsold: [1, 2, 3],
  quest: { done: 0, now: { id: 'a' } },
  lead: 'x',
}

it('sends only what changed, and puts it back together', () => {
  const after = {
    coins: 7,
    best: { fox: { n: 1 }, owl: { n: 9 }, hare: { n: 3 } },
    met: ['owl'],
    unsold: [2, 3, 4],
    quest: { done: 1 },
    fresh: [],
  }
  const changes = changesTo(before, after)
  expect(changes).toEqual({
    coins: { is: 7 },
    best: { in: { owl: { n: 9 }, hare: { n: 3 } } },
    met: { add: [], drop: 1 },
    unsold: { add: [4], drop: 1 },
    quest: { in: { done: 1 }, out: ['now'] },
    fresh: { is: [] },
    lead: { gone: true },
  })
  const was = structuredClone(before)
  expect(withChanges(before, JSON.parse(JSON.stringify(changes)))).toEqual(after)
  expect(before).toEqual(was)
})

it('copes with lists that empty, start or are put in another order', () => {
  for (const [a, b] of [
    [[1, 2], []],
    [[], [1]],
    [
      [1, 2],
      [2, 1],
    ],
    [[1, 1], [1]],
    [
      ['', 'a'],
      ['a', ''],
    ],
  ])
    expect(withChanges({ list: a }, changesTo({ list: a as unknown }, { list: b }))).toEqual({
      list: b,
    })
  expect(changesTo(before, structuredClone(before))).toEqual({})
})
