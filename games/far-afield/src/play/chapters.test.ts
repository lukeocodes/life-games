import { describe, expect, it } from 'vitest'
import { gameData, readSeeds } from '../seeds/read'
import { chaptersOf, pageFor } from './chapters'
import { guideTo } from './data'

const guide = guideTo(gameData(readSeeds()))

it.each(['GB', 'KE'])('has a chapter in %s for every animal and every habitat', (country) => {
  const animals = guide.animalsIn(country)
  const chapters = chaptersOf(guide, country, animals)
  const covered = new Set(chapters.flatMap((chapter) => chapter.animals.map(({ id }) => id)))
  expect(animals.filter(({ id }) => !covered.has(id)).map(({ id }) => id)).toEqual([])
  expect(new Set(chapters.map(({ id }) => id)).size).toBe(chapters.length)
  for (const { places, animals } of chapters) {
    expect(places.length).toBeGreaterThan(0)
    expect(new Set(animals).size).toBe(animals.length)
  }
})

it('puts an animal in each habitat it lives in', () => {
  const chapters = chaptersOf(guide, 'GB', guide.animalsIn('GB'))
  const of = (id: string) =>
    chapters.filter(({ animals }) => animals.some((each) => each.id === id)).map(({ id }) => id)
  expect(of('red-fox')).toEqual(expect.arrayContaining(['broadleaf', 'conifer', 'town']))
  expect(of('common-dormouse')).toEqual(['broadleaf', 'temperate-rainforest'])
  expect(of('common-bottlenose-dolphin')).toEqual(['inshore'])
})

describe('whose page a photo is on', () => {
  const chapters = chaptersOf(guide, 'GB', guide.animalsIn('GB'))
  const inOrder = [...new Set(chapters.flatMap(({ animals }) => animals.map(({ id }) => id)))]
  const [first = '', second = '', third = ''] = inOrder
  // Written backwards, because the order they're in the photo doesn't matter
  const photo = {
    n: 7,
    seen: [third, second, first].map((id) => ({
      id,
      many: 1,
      stars: 2 as const,
      points: 1,
      seed: 1,
      spot: ['grass', 0, 0] as [string, number, number],
    })),
  }
  const best = (n: number) => ({ points: 1, stars: 2, times: 1, n })

  it('is the first in the book that has it', () => {
    expect(pageFor(chapters, photo, { [third]: best(7), [second]: best(7) })).toBe(second)
  })
  it('is the first animal in it when it’s nobody’s best', () => {
    expect(pageFor(chapters, photo, { [first]: best(3) })).toBe(first)
  })
  it('is nobody’s when nothing in it is in the book', () => {
    expect(pageFor(chapters, { n: 1, seen: [] }, {})).toBeUndefined()
  })
})
