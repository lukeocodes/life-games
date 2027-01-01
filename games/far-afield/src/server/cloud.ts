import { dataOf, openBase } from '../base.ts'
import type { Backed } from '../device/saves.ts'
import { NUMBERS, ownerOf, saveIdOf } from '../play/games.ts'
import { createNature, type Nature } from '../play/nature.ts'
import type { Platform } from '../play/platform.ts'
import type { Proof } from '../play/proof.ts'
import { Refusal } from '../play/refusal.ts'
import type { Photo, Save } from '../play/save.ts'
import type { Bases } from './bases.ts'
import { type Checked, check, nothingChecked, scoreOf } from './check.ts'
import { pack } from './pack.ts'
import type { Standing, Store } from './store.ts'

/**
 * Copies of games in the cloud, so that people can get theirs back. The device has the real one and
 * every rule runs there, so a copy is kept as it comes. It belongs to one player and nobody else
 * ever sees it. Scores are another matter: see `check.ts`.
 */

/** What a device sends. `rev` is the copy that it last knew about */
export type Backup = {
  rev: string
  device: string
  save: Save
  photos: Photo[]
  proofs: Proof[]
}
export type BackedUp = Omit<Backed, 'version'>
/** What's in the cloud for someone, before they decide whether to bring it back */
export type Copy = { rev: string; device: string }
/** One of someone's games, with enough about it to pick it from a list */
export type CloudGame = Copy & { game: number; at: number; coins: number; animals: number }
/** `most` is how many numbers each page of photos covers */
export type Restored = {
  save: Save
  name: string
  photos: Photo[]
  more: boolean
  most: number
} & BackedUp

const LONGEST_SAVE = 300_000
const LONGEST_PHOTO = 3000
/** With some to spare over what `src/device/saves.ts` sends */
const MOST = 500
/** Photos to bring back at a time */
const PAGE = 1000
/** Releases of the base data to remember, because one takes a moment to read */
const REMEMBERED = 3

/** `id` is the game's own. See `src/play/games.ts` */
export type Who = { id: string; platform: Platform; name: string }

export function createCloud(store: Store, bases: Bases, clock: () => number) {
  const worlds = new Map<string, Promise<Nature | undefined>>()
  async function natureOf(base: string | undefined) {
    if (typeof base !== 'string') return
    let world = worlds.get(base)
    if (!world) {
      world = bases.files(base).then((files) => files && createNature(dataOf(openBase(files))))
      worlds.set(base, world)
      for (const old of worlds.keys()) {
        if (worlds.size <= REMEMBERED) break
        worlds.delete(old)
      }
      // A release that isn't there, or can't be read now, may be later
      const forget = () => worlds.delete(base)
      world.then((found) => found ?? forget(), forget)
    }
    return world
  }

  /**
   * What's been checked for someone so far. Anyone from when the server ran the game brings their
   * score with them, because it worked that out itself. So this has to be settled before their
   * save is ever replaced by one from a device.
   */
  async function standingOf({ id, platform, name }: Who): Promise<Standing> {
    const standing = await store.standing(id)
    const others = NUMBERS.map((n) => saveIdOf(ownerOf(id), n)).filter((each) => each !== id)
    if (standing) {
      const now = { ...standing, platform, name: name || standing.name }
      // They go by one name, whichever game they chose it in
      if (now.name !== standing.name) await store.rename(others, now.name)
      if (now.platform !== standing.platform || now.name !== standing.name)
        await store.setStanding(id, now)
      return now
    }
    const kept = await store.load(id)
    const checked: Checked = nothingChecked()
    if (kept) {
      for (const [animal, { points }] of Object.entries(kept.save.best))
        checked.best[animal] = points
      checked.last = kept.save.last
    }
    const known = name ? [] : await Promise.all(others.map((each) => store.standing(each)))
    const called = name || (known.find((each) => each?.name)?.name ?? '')
    const fresh = { name: called, platform, score: scoreOf(checked), checked }
    await store.setStanding(id, fresh)
    return fresh
  }

  return {
    async games(player: string): Promise<CloudGame[]> {
      const found = await store.games(NUMBERS.map((n) => saveIdOf(player, n)))
      return NUMBERS.flatMap((game) => {
        const one = found.find((each) => each.player === saveIdOf(player, game))
        if (!one) return []
        const { version, device, at, coins, animals } = one
        return { game, rev: version, device, at, coins, animals }
      })
    },

    async backUp(who: Who, { rev, device, save, photos, proofs }: Backup) {
      if (
        typeof rev !== 'string' ||
        typeof device !== 'string' ||
        !device ||
        device.length > 64 ||
        !isSave(save) ||
        !Array.isArray(photos) ||
        !Array.isArray(proofs) ||
        photos.length > MOST ||
        proofs.length > MOST
      )
        throw new Refusal(400, 'bad_request')
      const now = clock()
      const before = await standingOf(who)
      const there = await store.glance(who.id)
      // A copy from this same device is only newer if its answer never got back there
      if (there && there.version !== rev && there.device !== device)
        throw new Refusal(409, 'newer_copy')
      const checked = await check(who.id, before.checked, proofs, now, natureOf)
      const standing = { ...before, checked, score: scoreOf(checked) }
      await store.setStanding(who.id, standing)
      const version = await store.keep(who.id, save, there?.version, device)
      if (!version) throw new Refusal(409, 'newer_copy')
      const good = photos.filter(isPhoto).map(({ who: _, ...photo }) => photo)
      // Only what can be packed, which is anything that the game makes
      const { packed = [] } = (good.length && pack(good)) || {}
      if (packed.length) await store.addPhotos(who.id, packed)
      const sent = new Set(proofs.flatMap((proof) => proof?.points?.map?.(([id]) => id) ?? []))
      return {
        rev: version,
        at: now,
        checked: Object.fromEntries(Object.entries(checked.best).filter(([id]) => sent.has(id))),
      }
    },

    /** A copy to put on a device, with its photos from the newest back, a page at a time */
    async restore(who: Who, before = Number.POSITIVE_INFINITY): Promise<Restored> {
      const { checked, name } = await standingOf(who)
      const kept = await store.load(who.id)
      if (!kept) throw new Refusal(409, 'no_save')
      const waiting = new Set(kept.save.film.shots.map(({ n }) => n))
      const first = Math.min(kept.save.counts.photos, before - 1)
      const numbers = Array.from(
        { length: Math.max(0, Math.min(PAGE, first)) },
        (_, i) => first - i,
      )
      return {
        save: kept.save,
        name,
        rev: kept.version,
        at: clock(),
        checked: checked.best,
        photos: await store.photos(
          who.id,
          numbers.filter((n) => !waiting.has(n)),
        ),
        more: first > PAGE,
        most: PAGE,
      }
    },

    standingOf,
    ranking: (who: Who, most: number) => store.ranking(most, ownerOf(who.id)),
    remove: (player: string) => store.remove(player),
  }
}

const isSave = (save: unknown): save is Save => {
  const some = save as Partial<Save> | null
  return (
    typeof some === 'object' &&
    some?.v === 1 &&
    Number.isInteger(some.counts?.photos) &&
    Array.isArray(some.film?.shots) &&
    typeof some.best === 'object' &&
    JSON.stringify(some).length <= LONGEST_SAVE
  )
}
const isPhoto = (photo: Photo) =>
  Number.isInteger(photo?.n) &&
  photo.n > 0 &&
  photo.n < 1e8 &&
  JSON.stringify(photo).length <= LONGEST_PHOTO
