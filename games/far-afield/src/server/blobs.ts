import { getStore } from '@netlify/blobs'
import type { Photo, Save } from '../play/save.ts'
import { type Listed, listed, rank, type Standing, type Store } from './store.ts'

/**
 * Saves in Netlify Blobs, which come with every plan. Each player has one save, and it's only
 * replaced if it hasn't changed since it was read, so two requests can't both spend a coin.
 */
export function createBlobStore(): Store {
  const blobs = () => getStore({ name: 'far-afield', consistency: 'strong' })
  const saveOf = (player: string) => `saves/${player}`
  const photoOf = (player: string, n: number) => `photos/${player}/${n}`

  const standingOf = (player: string) => `standings/${player}`

  return {
    async glance(player) {
      const found = await blobs().getMetadata(saveOf(player))
      if (!found?.etag) return
      return { version: found.etag, device: String(found.metadata.device ?? '') }
    },
    async load(player) {
      const found = await blobs().getWithMetadata(saveOf(player), { type: 'json' })
      if (!found) return
      if (!found.etag) throw new Error('Netlify gave a save without an etag')
      return { save: found.data as Save, version: found.etag }
    },
    async games(players) {
      const found = await Promise.all(
        players.map(async (player): Promise<Listed[]> => {
          const kept = await blobs().getWithMetadata(saveOf(player), { type: 'json' })
          if (!kept?.etag) return []
          const { device = '', at = 0 } = kept.metadata
          const glance = { version: kept.etag, device: String(device) }
          return [listed(player, glance, Number(at), kept.data as Save)]
        }),
      )
      return found.flat()
    },
    async keep(player, save, version, device = '') {
      const only = version === undefined ? { onlyIfNew: true } : { onlyIfMatch: version }
      const { modified, etag } = await blobs().setJSON(saveOf(player), save, {
        ...only,
        metadata: { device, at: Date.now() },
      })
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
    async standing(player) {
      const found = await blobs().get(standingOf(player), { type: 'json' })
      return (found as Standing | null) ?? undefined
    },
    async setStanding(player, standing) {
      await blobs().setJSON(standingOf(player), standing)
    },
    async rename(players, name) {
      await Promise.all(
        players.map(async (player) => {
          const standing = await this.standing(player)
          if (standing) await this.setStanding(player, { ...standing, name })
        }),
      )
    },
    /** Blobs can't be sorted, so without a database people only see their own score */
    async ranking(most, player) {
      const mine = await this.standing(player)
      return rank(mine ? [{ player, ...mine }] : [], most, player)
    },
    async remove(player) {
      // The save goes last, so that a delete that's cut short can be asked for again
      const { blobs: photos } = await blobs().list({ prefix: `photos/${player}/` })
      for (let i = 0; i < photos.length; i += 50)
        await Promise.all(photos.slice(i, i + 50).map(({ key }) => blobs().delete(key)))
      await blobs().delete(standingOf(player))
      await blobs().delete(saveOf(player))
    },
  }
}
