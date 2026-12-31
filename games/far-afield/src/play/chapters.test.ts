import { expect, it } from 'vitest'
import { gameData, readSeeds } from '../seeds/read'
import { chaptersOf } from './chapters'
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
  expect(of('common-dormouse')).toEqual(['broadleaf'])
  expect(of('common-bottlenose-dolphin')).toEqual(['inshore'])
})
