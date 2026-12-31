// @vitest-environment node
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setEnvironmentContext } from '@netlify/blobs'
import { BlobsServer } from '@netlify/blobs/server'
import { afterAll, beforeAll, expect, it } from 'vitest'
import { newSave, type Photo } from '../play/save.ts'
import { createBlobStore } from './blobs.ts'

const server = new BlobsServer({
  directory: mkdtempSync(join(tmpdir(), 'far-afield-')),
  token: 'only-for-this-test',
})

beforeAll(async () => {
  const { port } = await server.start()
  setEnvironmentContext({
    edgeURL: `http://localhost:${port}`,
    uncachedEdgeURL: `http://localhost:${port}`,
    siteID: 'far-afield',
    token: 'only-for-this-test',
  })
})
afterAll(() => server.stop())

it('keeps a save only if nothing changed it first, and forgets it all when asked', async () => {
  const store = createBlobStore()
  const save = newSave({}, 'GB-ENG-T1', 0)
  expect(await store.load('sam')).toBeUndefined()
  expect(await store.keep('sam', save)).toBeTruthy()
  expect(await store.keep('sam', save)).toBeUndefined()

  const first = await store.load('sam')
  expect(first?.save).toEqual(save)
  expect(await store.keep('sam', { ...save, coins: 7 }, first?.version)).toBeTruthy()
  expect(await store.keep('sam', { ...save, coins: 9 }, first?.version)).toBeUndefined()
  expect((await store.load('sam'))?.save.coins).toBe(7)

  await store.addPhotos('sam', [{ n: 1, map: 'KE-15' } as Photo])
  expect(await store.photos('sam', [1, 2])).toMatchObject([{ n: 1, map: 'KE-15' }])
  await store.remove('sam')
  expect(await store.load('sam')).toBeUndefined()
  expect(await store.photos('sam', [1])).toEqual([])
})
