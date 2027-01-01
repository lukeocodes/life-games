// @vitest-environment node
import { expect, it } from 'vitest'
import type { Photo } from '../play/save.ts'
import { pack, unpack } from './pack.ts'

const lion: Photo = {
  n: 7,
  at: 1_798_806_767_000,
  map: 'KE-06',
  day: 36,
  hour: 15.06,
  x: 2105.9,
  y: 1668.3,
  w: 101.9,
  from: [2036, 1746],
  camera: 'expedition-camera',
  film: false,
  seen: [
    { id: 'lion', many: 2, points: 10, stars: 3, seed: 2_147_483_647, spot: ['song', 2096, 1746] },
    { id: 'zebra', many: 1, points: 5, stars: 1, seed: 0, spot: ['open', 2000, 1778] },
  ],
  points: 19,
}
const { from: _, ...old } = lion
const fish = { cm: 41, looks: { hat: 'cap', feet: '' }, at: [300, 200] as [number, number] }
const photos: Photo[] = [
  lion,
  // Before a photo said where they stood
  { ...old, n: 8 },
  { ...lion, n: 12, day: 365, hour: 23.99, film: true, portrait: true, x: -20.5, y: -0.1 },
  { ...lion, n: 13, day: 1, hour: 0, at: lion.at - 5000 },
  // On a map that had been redrawn since the first photos
  { ...lion, n: 14, map: 'GB-ENG-07', land: 2 },
  {
    ...lion,
    n: 40,
    fish,
    seen: [{ ...(lion.seen[0] as Photo['seen'][0]), spot: ['held', 300, 200] }],
  },
  { ...lion, n: 41, fish: { cm: 9, looks: {} } },
]

it('gives back every kind of photo as it was, in far less room', () => {
  const done = pack(photos)
  expect(done?.packed).toEqual(photos)
  expect(unpack(done?.pack ?? '')).toEqual(photos)
  const many = Array.from({ length: 128 }, (_, i) => ({ ...lion, n: i + 1 }))
  expect(pack(many)?.pack.length).toBeLessThan(1000)
})

it('only lets go of which animals they were, and of parts of a second', () => {
  const done = pack([{ ...lion, who: 'KE-06:1.2.0', at: lion.at + 321 }])
  expect(unpack(done?.pack ?? '')).toEqual([lion])
})

it('leaves out anything that it would change', () => {
  const odd = [
    { ...lion, n: 1, x: 1.234 },
    { ...lion, n: 2, hour: Number.NaN },
    { ...lion, n: 3, more: true } as Photo,
    { n: 4 } as Photo,
  ]
  expect(pack(odd)).toBeUndefined()
  expect(pack([...odd, lion])?.packed).toEqual([lion])
  expect(() => unpack('9:abc')).toThrow('newer')
})
