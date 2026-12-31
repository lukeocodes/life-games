// @vitest-environment node
import { readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest'
import { newSave, type Photo } from '../play/save.ts'
import { createMovingStore } from './moving.ts'
import { createPostgresStore } from './postgres.ts'
import { createMemoryStore } from './store.ts'

const db = new PGlite()
const store = createPostgresStore(async (text, values) => {
  const { rows } = await db.query<Record<string, unknown>>(text, values)
  return rows
})
const save = newSave({}, 'GB-ENG-T1', 0)
const photo = (n: number) => ({ n, map: 'KE-15' }) as Photo

beforeAll(async () => {
  const schema = readFileSync(`${import.meta.dirname}/../../schema.sql`, 'utf8')
  await db.exec(schema)
  await db.exec(schema)
})
beforeEach(() => db.exec('delete from saves'))
afterAll(() => db.close())

it('keeps a save only if nothing changed it first, and forgets it all when asked', async () => {
  expect(await store.load('sam')).toBeUndefined()
  expect(await store.keep('sam', save)).toBeTruthy()
  expect(await store.keep('sam', save)).toBeUndefined()

  const first = await store.load('sam')
  expect(first?.save).toEqual(save)
  expect(await store.keep('sam', { ...save, coins: 7 }, first?.version)).toBeTruthy()
  expect(await store.keep('sam', { ...save, coins: 9 }, first?.version)).toBeUndefined()
  expect((await store.load('sam'))?.save.coins).toBe(7)

  await store.addPhotos('sam', [photo(1), photo(2), photo(3)])
  expect(await store.photos('sam', [3, 1, 9])).toEqual([photo(3), photo(1)])
  expect(await store.photos('alex', [1])).toEqual([])
  await store.remove('sam')
  expect(await store.load('sam')).toBeUndefined()
  expect(await store.photos('sam', [1])).toEqual([])
  await store.addPhotos('sam', [photo(1)])
  expect(await store.photos('sam', [1])).toEqual([])
})

it('only asks for a save again once it has changed', async () => {
  const sent: unknown[] = []
  const one = createPostgresStore(async (text, values) => {
    const { rows } = await db.query<Record<string, unknown>>(text, values)
    sent.push(rows[0]?.save ?? null)
    return rows
  })
  const version = await one.keep('sam', save)
  const kept = await one.load('sam')
  expect(kept).toEqual({ save, version })
  // Changing what it gave out doesn't change what it remembers
  if (kept) kept.save.coins = 999
  expect((await one.load('sam'))?.save.coins).toBe(save.coins)
  expect(sent).toEqual([null, null, null])

  // Another server got in first
  await store.keep('sam', { ...save, coins: 7 }, (await store.load('sam'))?.version)
  expect(await one.keep('sam', { ...save, coins: 9 }, version)).toBeUndefined()
  expect((await one.load('sam'))?.save.coins).toBe(7)

  // And someone who deletes their game and begins again never gets the old one back
  await store.remove('sam')
  expect(await one.load('sam')).toBeUndefined()
  await one.keep('sam', { ...save, coins: 1 })
  await store.remove('sam')
  await new Promise((done) => setTimeout(done, 5))
  await store.keep('sam', { ...save, coins: 2 })
  expect((await one.load('sam'))?.save.coins).toBe(2)
})

it('packs photos together once there are enough, and still finds each one', async () => {
  await store.keep('sam', save)
  await store.keep('alex', save)
  const real = (n: number): Photo => ({
    n,
    at: 1_800_000_000_000 + n * 7000,
    map: 'KE-15',
    day: 12,
    hour: 9.25,
    x: 700.5,
    y: 400.1,
    w: 120,
    camera: 'first-camera',
    film: false,
    seen: [{ id: 'lion', many: 1, points: 9, stars: 2, seed: n * 999, spot: ['open', 720, 402] }],
    points: 9,
  })
  const some = (from: number, to: number) =>
    Array.from({ length: to - from + 1 }, (_, i) => real(from + i))
  const rows = async () =>
    (
      await db.query<{ n: number }>("select n from photos where player = 'sam' order by n")
    ).rows.map(({ n }) => n)
  await store.addPhotos('alex', some(1, 3))
  // Photo 5 is still on a roll of film, and 9 isn't like any that can be packed
  const odd = { ...real(9), x: 0.123 }
  await store.addPhotos('sam', [...some(1, 4), ...some(6, 8), odd, ...some(10, 127)])
  expect(await rows()).toHaveLength(126)
  await store.addPhotos('sam', some(128, 130))
  expect(await rows()).toEqual([-1, 9, 129, 130])
  expect(await store.photos('sam', [130, 128, 9, 5, 1])).toEqual([
    real(130),
    real(128),
    odd,
    real(1),
  ])

  // The film is developed, and goes in with the rest next time
  await store.addPhotos('sam', [real(5)])
  await store.addPhotos('sam', some(131, 256))
  expect(await rows()).toEqual([-2, -1, 9])
  const all = Array.from({ length: 256 }, (_, i) => i + 1)
  expect(await store.photos('sam', all)).toEqual(all.map((n) => (n === 9 ? odd : real(n))))
  expect(await store.photos('alex', [1, 2, 3])).toEqual(some(1, 3))
  await store.remove('sam')
  expect(await store.photos('sam', all)).toEqual([])
})

it('leaves photos alone if something else is packing them', async () => {
  await store.keep('sam', save)
  const sharing = createPostgresStore(async (text, values) => {
    // One goes just before its pack is put in
    if (text.includes('for update')) await db.exec('delete from photos where n = 7')
    return (await db.query<Record<string, unknown>>(text, values)).rows
  })
  const all = Array.from({ length: 128 }, (_, i) => ({
    ...photo(i + 1),
    at: 0,
    day: 1,
    hour: 0,
    x: 0,
    y: 0,
    w: 1,
    camera: '',
    film: false,
    seen: [],
    points: 0,
  }))
  await sharing.addPhotos('sam', all)
  const { rows } = await db.query('select n from photos where n < 0')
  expect(rows).toEqual([])
  expect(await store.photos('sam', [6, 7, 8])).toEqual([all[5], all[7]])
})

it('brings a game over from the old store once, with its photos', async () => {
  const old = createMemoryStore()
  const moving = createMovingStore(old, store)
  await old.keep('sam', { ...save, coins: 5, counts: { ...save.counts, photos: 60 } })
  await old.addPhotos('sam', [photo(1), photo(60)])

  const moved = await moving.load('sam')
  expect(moved?.save.coins).toBe(5)
  expect(await moving.photos('sam', [60, 1])).toEqual([photo(60), photo(1)])
  expect(await moving.keep('sam', { ...save, coins: 6 }, moved?.version)).toBeTruthy()
  expect((await moving.load('sam'))?.save.coins).toBe(6)

  await moving.remove('sam')
  expect(await moving.load('sam')).toBeUndefined()
})
