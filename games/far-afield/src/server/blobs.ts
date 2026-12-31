import { getStore } from '@netlify/blobs'
import type { Photo, Save } from '../play/save.ts'
import type { Store } from './store.ts'

/**
 * Saves in Netlify Blobs, which come with every plan. Each player has one save, and it's only
 * replaced if it hasn't changed since it was read, so two requests can't both spend a coin.
 */
export function createBlobStore(): Store {
  const blobs = () => getStore({ name: 'far-afield', consistency: 'strong' })
  const saveOf = (player: string) => `saves/${player}`
  const photoOf = (player: string, n: number) => `photos/${player}/${n}`

  return {
    async load(player) {
      const found = await blobs().getWithMetadata(saveOf(player), { type: 'json' })
      if (!found) return
      if (!found.etag) throw new Error('Netlify gave a save without an etag')
      return { save: found.data as Save, version: found.etag }
    },
    async keep(player, save, version) {
      const only = version === undefined ? { onlyIfNew: true } : { onlyIfMatch: version }
      const { modified, etag } = await blobs().setJSON(saveOf(player), save, only)
      return modified ? etag : undefined
    },
    async addPhotos(player, photos) {
      await Promise.all(photos.map((photo) => blobs().setJSON(photoOf(player, photo.n), photo)))
    },
    async photos(player, numbers) {
      const found = await Promise.all(
        numbers.map((n) => blobs().get(photoOf(player, n), { type: 'json' })),
      )
      return found.filter((photo): photo is Photo => Boolean(photo))
    },
    async remove(player) {
      // The save goes last, so that a delete that's cut short can be asked for again
      const { blobs: photos } = await blobs().list({ prefix: `photos/${player}/` })
      for (let i = 0; i < photos.length; i += 50)
        await Promise.all(photos.slice(i, i + 50).map(({ key }) => blobs().delete(key)))
      await blobs().delete(saveOf(player))
    },
  }
}
