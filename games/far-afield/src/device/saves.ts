import type { Me, Playing, Turn } from '../play/play.ts'
import type { Proof } from '../play/proof.ts'
import { Refusal } from '../play/refusal.ts'
import type { News, Photo, Save } from '../play/save.ts'
import type { Disk } from './disk.ts'

/**
 * Games on this device. Each thing someone does loads their save, changes it by the rules, and
 * keeps it with any photos, all at once. What hasn't been backed up yet is marked, so that a
 * backup only takes what's new.
 */

/** What the cloud had of a game when it was last backed up, or brought back */
export type Backed = {
  /** The cloud's name for that copy. Another device may have made a newer one since */
  rev: string
  /** The version here that it's a copy of */
  version: number
  /** When, by our server's clock */
  at: number
  /** The points that the server has checked for each species */
  checked: Record<string, number>
}
type Kept = { version: number; save: Save; backed?: Backed | undefined }

/** What every action answers with, besides its own news */
export type Acted = { me: Me; now: number; news?: News[] }

/** Everything that a backup should take */
export type Bundle = {
  version: number
  save: Save
  photos: Photo[]
  proofs: Proof[]
  backed: Backed | undefined
  /** There was more than would fit, so make another one after it */
  more: boolean
}

const PAGE = 24
/** The most of each to put in one backup */
export const MOST_PHOTOS = 400
export const MOST_PROOFS = 100

const END = '\uffff'
const saveOf = (player: string) => `save/${player}`
const photosOf = (player: string) => `photo/${player}/`
const newOf = (player: string) => `new/${player}/`
const proofsOf = (player: string) => `proof/${player}/`
/** With noughts in front, so that the order of names is the order of numbers */
const nth = (n: number) => String(n).padStart(9, '0')

export type Saves = ReturnType<typeof createSaves>

export function createSaves(
  disk: Disk,
  play: Playing,
  /** The release of the base data that they're playing with */
  base: string,
  clock: () => number = Date.now,
) {
  const load = (player: string) => disk.get<Kept>(saveOf(player))
  const view = (save: Save): Me => structuredClone(play.view(save))

  // One thing at a time, so that each begins from what the last one left
  let before: Promise<unknown> = Promise.resolve()
  function inTurn<T>(run: () => Promise<T>): Promise<T> {
    const mine = before.then(run, run)
    before = mine.catch(() => {})
    return mine
  }

  const shelve = (player: string, photos: Photo[], isNew: boolean) =>
    Object.fromEntries(
      photos.flatMap((photo) => [
        [`${photosOf(player)}${nth(photo.n)}`, photo],
        ...(isNew ? [[`${newOf(player)}${nth(photo.n)}`, 1]] : []),
      ]),
    )

  /** The proofs that are worth more than what the server knows, by the animal each is for */
  async function worthSending(player: string, proofs: Proof[], backed: Backed | undefined) {
    const better: Record<string, Proof> = {}
    for (const proof of proofs)
      for (const [id, points] of proof.points) {
        const name = `${proofsOf(player)}${id}`
        const held = better[name] ?? (await disk.get<Proof>(name))
        const had = held?.points.find(([each]) => each === id)?.[1] ?? 0
        if (points > Math.max(had, backed?.checked[id] ?? 0)) better[name] = proof
      }
    return better
  }

  return {
    async load(
      player: string,
    ): Promise<{ me: Me; backed: Backed | undefined; isNew: boolean } | undefined> {
      const kept = await load(player)
      if (!kept) return
      const { save, version, backed } = kept
      play.ready(save, player, clock())
      return { me: view(save), backed, isNew: backed?.version !== version }
    },

    act: (player: string, name: string, body: Record<string, unknown> = {}) =>
      inTurn(async (): Promise<Acted> => {
        const run = (play.actions as Record<string, (turn: Turn) => Promise<object>>)[name]
        if (!run) throw new Refusal(404, 'not_found')
        // If another tab got in first, start again from what it left
        for (let tries = 0; tries < 3; tries++) {
          const kept = await load(player)
          if (!kept) throw new Refusal(409, 'no_save')
          const { save, version, backed } = kept
          const before = JSON.stringify(save)
          const now = clock()
          play.ready(save, player, now, name)
          const turn: Turn = { player, save, body, now, photos: [], proofs: [] }
          const answer = await run(turn)
          // Some things only look, and then there's nothing to keep
          if (!turn.photos.length && JSON.stringify(save) === before)
            return { ...answer, me: view(save), now }
          const done = await disk.write(
            {
              [saveOf(player)]: { version: version + 1, save, backed } satisfies Kept,
              ...shelve(player, turn.photos, true),
              ...(await worthSending(
                player,
                turn.proofs.map((proof) => ({ ...proof, base })),
                backed,
              )),
            },
            [],
            { name: saveOf(player), version },
          )
          if (done) return { ...answer, me: view(save), now }
        }
        throw new Refusal(409, 'busy')
      }),

    begin: (player: string, body: Record<string, unknown>) =>
      inTurn(async (): Promise<Acted> => {
        const now = clock()
        const save = play.begin(body, player, now)
        const name = saveOf(player)
        if (!(await disk.write({ [name]: { version: 1, save } }, [], { name, version: undefined })))
          throw new Refusal(409, 'have_save')
        return { me: view(save), now }
      }),

    /** A page of the album from the newest back, or just the ones with these numbers */
    async photos(
      player: string,
      { before = Number.MAX_SAFE_INTEGER, only }: { before?: number | undefined; only?: number[] },
    ): Promise<{ photos: Photo[]; more: boolean }> {
      const shelf = photosOf(player)
      if (only) {
        const found = await Promise.all(only.map((n) => disk.get<Photo>(`${shelf}${nth(n)}`)))
        return { photos: found.filter((photo) => photo !== undefined), more: false }
      }
      const last = nth(Math.min(before, 999_999_999) - 1)
      const found = await disk.list<Photo>(shelf, `${shelf}${last}`, PAGE + 1, true)
      return { photos: found.slice(0, PAGE).map(([, photo]) => photo), more: found.length > PAGE }
    },

    /** Every photo taken in one place */
    async photosOn(player: string, map: string): Promise<Photo[]> {
      const all = await disk.list<Photo>(photosOf(player), photosOf(player) + END)
      return all.map(([, photo]) => photo).filter((photo) => photo.map === map)
    },

    /** Everything that's new since the last backup, or nothing if nothing is */
    bundle: (player: string) =>
      inTurn(async (): Promise<Bundle | undefined> => {
        const kept = await load(player)
        const mine = newOf(player)
        const marks = await disk.list(mine, mine + END, MOST_PHOTOS + 1)
        if (!kept || (kept.backed?.version === kept.version && !marks.length)) return
        const photos = await Promise.all(
          marks
            .slice(0, MOST_PHOTOS)
            .map(([name]) => disk.get<Photo>(photosOf(player) + name.slice(mine.length))),
        )
        const held = await disk.list<Proof>(proofsOf(player), proofsOf(player) + END)
        // One photo can be the best of several animals. The server wants them in order
        const proofs = [...new Map(held.map(([, proof]) => [proof.at, proof])).values()]
          .sort((a, b) => a.at - b.at)
          .slice(0, MOST_PROOFS)
        return {
          version: kept.version,
          save: kept.save,
          backed: kept.backed,
          photos: photos.filter((photo) => photo !== undefined),
          proofs,
          more: marks.length > MOST_PHOTOS || held.length > MOST_PROOFS,
        }
      }),

    /** The cloud has it. Whatever's been done since is still new. */
    backedUp: (player: string, bundle: Bundle, { rev, at, checked }: Omit<Backed, 'version'>) =>
      inTurn(async () => {
        const sent = new Set(bundle.proofs.map((proof) => proof.at))
        for (let tries = 0; tries < 3; tries++) {
          const kept = await load(player)
          if (!kept) return
          const held = await disk.list<Proof>(proofsOf(player), proofsOf(player) + END)
          const backed: Backed = {
            rev,
            at,
            version: bundle.version,
            checked: { ...kept.backed?.checked, ...checked },
          }
          const done = await disk.write(
            { [saveOf(player)]: { ...kept, backed } satisfies Kept },
            [
              ...bundle.photos.map(({ n }) => `${newOf(player)}${nth(n)}`),
              ...held.filter(([, proof]) => sent.has(proof.at)).map(([name]) => name),
            ],
            { name: saveOf(player), version: kept.version },
          )
          if (done) return
        }
      }),

    /** Put a game from the cloud here, in place of any that there was. */
    bring: (player: string, save: Save, photos: Photo[], backed: Omit<Backed, 'version'>) =>
      inTurn(async () => {
        const kept = await load(player)
        const old = await Promise.all(
          [photosOf, newOf, proofsOf].map((of) => disk.list(of(player), of(player) + END)),
        )
        const version = (kept?.version ?? 0) + 1
        const fresh = shelve(player, photos, false)
        await disk.write(
          { [saveOf(player)]: { version, save, backed: { ...backed, version } }, ...fresh },
          old.flat().flatMap(([name]) => (name in fresh ? [] : [name])),
        )
      }),

    /** Keep the game that's here, though the cloud has a newer one: the next backup replaces it. */
    prefer: (player: string, rev: string) =>
      inTurn(async () => {
        const kept = await load(player)
        if (!kept) return
        const photos = await disk.list<Photo>(photosOf(player), photosOf(player) + END)
        const backed: Backed = {
          at: 0,
          checked: {},
          ...kept.backed,
          rev,
          version: 0,
        }
        await disk.write({
          [saveOf(player)]: { ...kept, backed },
          ...shelve(
            player,
            photos.map(([, photo]) => photo),
            true,
          ),
        })
      }),

    remove: (player: string) =>
      inTurn(async () => {
        const all = await Promise.all(
          [photosOf, newOf, proofsOf].map((of) => disk.list(of(player), of(player) + END)),
        )
        await disk.write({}, [saveOf(player), ...all.flat().map(([name]) => name)])
      }),
  }
}
