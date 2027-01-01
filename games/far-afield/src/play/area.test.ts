import { describe, expect, it } from 'vitest'
import { gameData, readSeeds } from '../seeds/read'
import type { AnimalSeed } from '../seeds/types'
import { IN_VIEW, kindsOf, ON_PAGE, pagesOf, specialsOf, viewOfArea } from './area'
import { livingAt } from './chapters'
import { guideTo } from './data'
import type { Photo } from './save'

const guide = guideTo(gameData(readSeeds()))
const living = (country: string, id: string) => livingAt(guide, id, guide.animalsIn(country))
const names = (animals: AnimalSeed[]) => animals.map(({ id }) => id).sort()
const weald = living('GB', 'GB-ENG-07')

describe('what an area is known for', () => {
  it('is a few of its animals, and not all of one kind', () => {
    const some = specialsOf('weald', weald, () => 0.5)
    expect(new Set(some).size).toBe(IN_VIEW)
    expect(new Set(some.map(({ group }) => group)).size).toBeGreaterThan(3)
  })
  it('has what lives nowhere else before what lives everywhere', () => {
    const [only] = weald.filter(({ rarity }) => rarity === 'Common')
    if (!only) throw new Error('Nothing common lives there')
    expect(specialsOf('weald', weald, ({ length }) => (length ? 1 : 0))).not.toContain(only)
    expect(specialsOf('weald', weald, (id) => (id === only.id ? 0 : 1))).toContain(only)
  })
  it('is not the same everywhere that has the same animals', () => {
    const [one, other] = ['a', 'b'].map((area) => specialsOf(area, weald, () => 0.5))
    const same = one?.filter((animal) => other?.includes(animal)) ?? []
    expect(same.length).toBeLessThan(IN_VIEW * 0.75)
    expect(specialsOf('a', weald, () => 0.5)).toEqual(one)
  })
  it('is all of them when there are only a few', () => {
    const few = weald.slice(0, IN_VIEW)
    expect(specialsOf('weald', few, () => 1)).toEqual(few)
  })
})

describe('the pages of each kind', () => {
  it('have every animal once, and room for them', () => {
    for (const animals of [
      weald,
      weald.slice(0, 20),
      guide.animalsIn('GB'),
      guide.animalsIn('KE'),
    ]) {
      const pages = pagesOf(kindsOf(animals))
      expect(names(pages.flat().flatMap((kind) => kind.animals))).toEqual(names(animals))
      for (const page of pages) {
        const many = page.reduce((sum, kind) => sum + kind.animals.length, 0)
        expect(many).toBeGreaterThan(0)
        expect(many).toBeLessThanOrEqual(ON_PAGE)
      }
    }
  })
  it('are shared by small kinds', () => {
    const pages = pagesOf(kindsOf(weald))
    expect(pages.some((page) => page.length > 1)).toBe(true)
  })
})

describe('the best view of an area', () => {
  const photo = (n: number, w: number, many: number[], more: Partial<Photo> = {}) =>
    ({ n, w, points: 1, seen: many.map((each) => ({ many: each })), ...more }) as Photo
  const best = (...photos: Photo[]) => viewOfArea(photos)?.n

  it('has the most animals in the widest view, whatever it scored', () => {
    expect(best(photo(1, 300, [1], { points: 900 }), photo(2, 300, [1, 3]))).toBe(2)
    expect(best(photo(1, 300, [2], { points: 900 }), photo(2, 800, [2]))).toBe(2)
    expect(best(photo(1, 300, [2]), photo(2, 300, [2], { points: 9 }))).toBe(2)
  })
  it('is only of someone with their catch if there is nothing else', () => {
    const fish = photo(1, 900, [1], { fish: { cm: 40 } as Photo['fish'] & object })
    expect(best(fish, photo(2, 200, [1]))).toBe(2)
    expect(best(fish)).toBe(1)
    expect(best()).toBeUndefined()
  })
})
