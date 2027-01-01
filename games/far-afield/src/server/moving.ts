import type { Photo } from '../play/save.ts'
import type { PostgresStore } from './postgres.ts'
import type { Store } from './store.ts'

/** How many photos to carry over at a time */
const BATCH = 50

/**
 * Uses the new store, and brings a player's game over from the old one the first time they're
 * back. The old copy stays until they delete their game.
 */
export function createMovingStore(old: Store, now: PostgresStore): Store {
  return {
    ...now,
    async glance(player) {
      return (await now.glance(player)) ?? ((await this.load(player)) && now.glance(player))
    },
    async load(player) {
      const kept = await now.load(player)
      if (kept) return kept
      const left = await old.load(player)
      if (!left) return
      const photos: Photo[] = []
      for (let n = 1; n <= left.save.counts.photos; n += BATCH)
        photos.push(
          ...(await old.photos(
            player,
            Array.from({ length: BATCH }, (_, i) => n + i),
          )),
        )
      await now.bring(player, left.save, photos)
      return now.load(player)
    },
    async games(players) {
      // Only ever one from back then, and it has to come over before it can be listed
      const [first] = players
      if (first) await this.glance(first)
      return now.games(players)
    },
    async remove(player) {
      await old.remove(player)
      await now.remove(player)
    },
  }
}
