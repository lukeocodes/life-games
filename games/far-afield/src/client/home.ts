import { dataOf, type Files, openBase } from '../base.ts'
import { BUILD } from '../build.ts'
import type { Disk } from '../device/disk.ts'
import { type Acted, createSaves } from '../device/saves.ts'
import { createPlay, type Me, type Playing } from '../play/play.ts'
import { Refusal } from '../play/refusal.ts'
import type { BackedUp, Copy, Restored } from '../server/cloud.ts'
import type { Api } from './api.ts'
import { profile } from './profile.ts'
import type { Provider } from './providers/provider.ts'

type Actions = Playing['actions']
export type Action = keyof Actions
/** What comes back after each action */
export type Answer<Name extends Action> = Awaited<ReturnType<Actions[Name]>> & Acted

/** How often to send a copy to the cloud while they play */
const EVERY = 10 * 60_000
/** How soon after they begin, so that a new game is safe before long */
const FIRST = 60_000
/** Leaving the page sends one too, unless the last was this recent */
const LATELY = 60_000
const CLOCK = 'clock'
const DEVICE = 'device'

export type Person = { id: string; displayName: string }
/** Who's here, and their game if they have one */
export type Arrival = {
  player: Person
  me: Me | undefined
  /** They've played here and on another device, and can only keep one */
  other?: { me: Me; keep: () => Promise<Me>; bring: () => Promise<Me> }
}

type Options = {
  provider: Pick<Provider, 'whoHere'>
  api: Pick<Api, 'signIn' | 'call'>
  disk: Disk
  base: { name: string; files: Files }
  /** The cloud has a newer build or newer base data than this page */
  onNewer?: () => void
  /** Another device has taken over, so copies have stopped */
  onClash?: () => void
}

export type Home = Awaited<ReturnType<typeof createHome>>

/** Someone's game on this device, and the copy of it in the cloud. */
export async function createHome({ provider, api, disk, base, onNewer, onClash }: Options) {
  // How far our server's clock is from this one's, from the last time we heard
  let ahead = (await disk.get<number>(CLOCK)) ?? 0
  const now = () => Date.now() + ahead
  const play = createPlay(dataOf(openBase(base.files)))
  const saves = createSaves(disk, play, base.name, now)
  let device = (await disk.get<string>(DEVICE)) ?? ''
  if (!device) {
    device = crypto.randomUUID()
    await disk.write({ [DEVICE]: device })
  }

  let player: Person = { id: '', displayName: '' }
  let timer: ReturnType<typeof setTimeout> | undefined
  let sentAt = 0
  let clashed = false

  function heard(at: number) {
    ahead = at - Date.now()
    void disk.write({ [CLOCK]: ahead }).catch(() => {})
  }

  /** Get their game from the cloud, and put it here. */
  async function bring(first?: Restored): Promise<Me> {
    let page = first ?? (await api.call<Restored>('restore'))
    const { save, rev, at, checked, name } = page
    const photos = [...page.photos]
    let before = save.counts.photos + 1
    while (page.more) {
      before -= page.most
      page = await api.call<Restored>('restore', { before })
      if (page.rev !== rev) return bring()
      photos.push(...page.photos)
    }
    await saves.bring(player.id, save, photos, { rev, at, checked })
    if (!player.displayName && !profile.name && name) profile.name = name
    return meNow()
  }

  async function meNow(): Promise<Me> {
    const here = await saves.load(player.id)
    if (!here) throw new Refusal(409, 'no_save')
    return here.me
  }

  /** Find out who they are, and which copy of their game to play. */
  async function arrive(): Promise<Arrival> {
    const known = await provider.whoHere?.()
    let copy: Copy | undefined
    try {
      const signedIn = await api.signIn()
      heard(signedIn.now)
      player = signedIn.player
      copy = signedIn.copy
    } catch (error) {
      // Nobody has to be online to play the game that's here
      if (!known || !(error instanceof Refusal)) throw error
      player = known
      return { player, me: (await saves.load(player.id))?.me }
    }
    const here = await saves.load(player.id)
    // A page that closes can't always send its last backup, so catch up before long
    if (here?.isNew) soon(FIRST)
    if (!copy) return { player, me: here?.me }
    if (!here) return { player, me: await bring() }
    // The copy came from here, or it's the one that this was last the same as
    if (copy.device === device || copy.rev === here.backed?.rev) return { player, me: here.me }
    if (!here.isNew) return { player, me: await bring() }

    const there = await api.call<Restored>('restore')
    play.ready(there.save, player.id, now())
    return {
      player,
      me: here.me,
      other: {
        me: play.view(there.save),
        bring: () => bring(there),
        async keep() {
          await saves.prefer(player.id, there.rev)
          return here.me
        },
      },
    }
  }

  let sending: Promise<void> | undefined
  /** Send a copy of whatever's new to the cloud. Only one goes at a time. */
  function backUp(): Promise<void> {
    sending ??= send().finally(() => {
      sending = undefined
    })
    return sending
  }

  async function send() {
    clearTimeout(timer)
    timer = undefined
    if (clashed) throw new Refusal(409, 'newer_copy')
    for (let more = true; more; ) {
      const bundle = await saves.bundle(player.id)
      if (!bundle) return
      sentAt = Date.now()
      const { save, photos, proofs, backed } = bundle
      try {
        const done = await api.call<BackedUp & { newer: boolean }>('backup', {
          rev: backed?.rev ?? '',
          device,
          // The leaderboard asks anyone who signed in for theirs, and the server keeps it
          name: player.displayName ? '' : profile.name,
          base: base.name,
          build: BUILD,
          save,
          photos,
          proofs,
        })
        heard(done.at)
        await saves.backedUp(player.id, bundle, done)
        if (done.newer) onNewer?.()
      } catch (error) {
        if (error instanceof Refusal && error.code === 'newer_copy') {
          clashed = true
          onClash?.()
        } else soon(EVERY)
        throw error
      }
      more = bundle.more
    }
  }

  const soon = (wait: number) => {
    if (clashed) return
    timer ??= setTimeout(() => void backUp().catch(() => {}), wait)
  }

  const act = async <Name extends Action>(name: Name, body?: object): Promise<Answer<Name>> => {
    const answer = await saves.act(player.id, name, body as Record<string, unknown>)
    soon(EVERY)
    return answer as Answer<Name>
  }

  return {
    now,
    arrive,
    act,
    backUp,
    async begin(body: object): Promise<Acted> {
      const begun = await saves.begin(player.id, body as Record<string, unknown>)
      soon(FIRST)
      return begun
    },
    photos: (which: { before?: number | undefined; only?: number[] } = {}) =>
      saves.photos(player.id, which),
    /** They're leaving, and may not be back, so send what there is. */
    leaving() {
      if (timer && Date.now() - sentAt > LATELY) void backUp().catch(() => {})
    },
    /** When the cloud last had a copy from here, by its clock, and whether there's more since */
    async backup(): Promise<{ at: number; isNew: boolean }> {
      const here = await saves.load(player.id)
      return { at: here?.backed?.at ?? 0, isNew: here?.isNew ?? false }
    },
    /** Put the copy in the cloud here, whatever's been done since. The page has to load again. */
    async restore() {
      clearTimeout(timer)
      timer = undefined
      await sending?.catch(() => {})
      await bring()
    },
    /** Delete their game here and in the cloud. */
    async remove() {
      clearTimeout(timer)
      await sending?.catch(() => {})
      await api.call('delete', { sure: true })
      await saves.remove(player.id)
    },
  }
}
