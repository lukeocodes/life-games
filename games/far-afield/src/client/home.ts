import { dataOf, type Files, openBase } from '../base.ts'
import { BUILD } from '../build.ts'
import type { Disk } from '../device/disk.ts'
import { type Acted, createSaves } from '../device/saves.ts'
import { NUMBERS, saveIdOf } from '../play/games.ts'
import { createPlay, type Me, type Playing } from '../play/play.ts'
import { Refusal } from '../play/refusal.ts'
import type { SignedIn } from '../server/app.ts'
import type { BackedUp, CloudGame, Restored } from '../server/cloud.ts'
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
/** Having just signed in to list their games, they needn't again to open one */
const JUST_NOW = 60_000
const CLOCK = 'clock'
const DEVICE = 'device'
/** Which game someone had open last */
const lastOf = (player: string) => `last/${player}`

export type Person = { id: string; displayName: string }
/** Who's here, and their game if they have one */
export type Arrival = {
  player: Person
  me: Me | undefined
  /** They've played here and on another device, and can only keep one */
  other?: { me: Me; keep: () => Promise<Me>; bring: () => Promise<Me> }
}

/** One of their games, with enough about it to pick it from a list */
export type Listed = {
  id: string
  /** Who they are in it, or which one it is if they're the same person in them all */
  name: string
  /** Unless it's in the cloud, and this browser doesn't know any more */
  about?: { animals: number; coins: number; at: number }
}
/** Which game to play: one of those, or a new one. Otherwise it's the last */
export type Which = { id: string } | 'new' | undefined

/** When they last did anything in a game, as near as its save can say */
export const lastPlayed = (me: Me) => me.spot[2] || me.last || me.began
const aboutOf = (me: Me) => ({
  animals: Object.keys(me.best).length,
  coins: me.coins,
  at: lastPlayed(me),
})

type Options = {
  provider: Omit<Partial<Provider>, 'signIn'>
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
  /** Which of this player's games is open, and what it's kept under */
  let game = 1
  let mine = ''
  let timer: ReturnType<typeof setTimeout> | undefined
  let sentAt = 0
  let clashed = false

  function heard(at: number) {
    ahead = at - Date.now()
    void disk.write({ [CLOCK]: ahead }).catch(() => {})
  }

  /** Get their game from the cloud, and put it here. */
  async function bring(first?: Restored): Promise<Me> {
    let page = first ?? (await api.call<Restored>('restore', { game }))
    const { save, rev, at, checked, name } = page
    const photos = [...page.photos]
    let before = save.counts.photos + 1
    while (page.more) {
      before -= page.most
      page = await api.call<Restored>('restore', { game, before })
      if (page.rev !== rev) return bring()
      photos.push(...page.photos)
    }
    await saves.bring(mine, save, photos, { rev, at, checked })
    if (!player.displayName && !profile.name && name) profile.name = name
    return meNow()
  }

  async function meNow(): Promise<Me> {
    const here = await saves.load(mine)
    if (!here) throw new Refusal(409, 'no_save')
    return here.me
  }

  let lately: { signedIn: SignedIn; at: number } | undefined
  /** What's here of the games of someone who can have several, and what's in the cloud */
  async function listOf(id: string, there: CloudGame[]) {
    const all = NUMBERS.map(async (game) => {
      const copy = there.find((each) => each.game === game)
      const here = await saves.load(saveIdOf(id, game))
      if (!copy && !here) return []
      const mine = here && aboutOf(here.me)
      // Whichever's newer is most likely the one they'd get
      const about = mine && !(copy && copy.at > mine.at && !here?.isNew) ? mine : copy
      return [{ id: saveIdOf(id, game), game, name: `Game ${game}`, about: about ?? mine }]
    })
    return (await Promise.all(all)).flat() as (Listed & { game: number })[]
  }
  const byLast = (a: Listed, b: Listed) => (b.about?.at ?? 0) - (a.about?.at ?? 0)

  /** All their games, the last one played first. Only asks the cloud if it's where the list is. */
  async function games(): Promise<Listed[]> {
    if (!provider.games) {
      const signedIn = await api.signIn()
      const { player, games, now } = signedIn
      heard(now)
      lately = { signedIn, at: Date.now() }
      return (await listOf(player.id, games)).sort(byLast)
    }
    const all = (await provider.games.list()).map(async ({ id, name, isNew }) => {
      const here = await saves.load(id)
      return here ? [{ id, name, about: aboutOf(here.me) }] : isNew ? [] : [{ id, name }]
    })
    return (await Promise.all(all)).flat().sort(byLast)
  }

  /** Settle which of their games this is about. */
  async function open(pick: Which, there: CloudGame[]) {
    if (provider.games) {
      game = 1
      mine = player.id
      return
    }
    const all = await listOf(player.id, there)
    const last = (await disk.get<string>(lastOf(player.id))) ?? ''
    const wanted = pick === 'new' ? undefined : (pick?.id ?? last)
    const found = all.find(({ id }) => id === wanted)
    if (pick === 'new') {
      const free = NUMBERS.find((n) => !all.some((each) => each.game === n))
      if (!free) throw new Refusal(409, 'too_many_games')
      game = free
    } else game = (found ?? all.sort(byLast)[0])?.game ?? 1
    mine = saveIdOf(player.id, game)
  }

  /** There's a game open, so it's the one to come back to. */
  async function remember() {
    if (provider.games) await provider.games.begun()
    else await disk.write({ [lastOf(player.id)]: mine })
  }

  /** Find out who they are, and which copy of their game to play. */
  async function arrive(pick?: Which): Promise<Arrival> {
    if (pick === 'new') provider.games?.fresh()
    else if (pick) provider.games?.use(pick.id)
    const arrival = await find(pick)
    if (arrival.me) await remember()
    return arrival
  }

  async function find(pick: Which): Promise<Arrival> {
    const known = await provider.whoHere?.()
    let copy: CloudGame | undefined
    try {
      const isFresh = lately && Date.now() - lately.at < JUST_NOW
      const signedIn = isFresh && lately ? lately.signedIn : await api.signIn()
      if (!isFresh) heard(signedIn.now)
      lately = undefined
      player = signedIn.player
      await open(pick, signedIn.games)
      copy = signedIn.games.find((each) => each.game === game)
    } catch (error) {
      // Nobody has to be online to play the game that's here
      if (!known || !(error instanceof Refusal)) throw error
      player = known
      await open(pick, [])
      const here = await saves.load(mine)
      if (here?.isNew) soon(FIRST)
      return { player, me: here?.me }
    }
    const here = await saves.load(mine)
    // A page that closes can't always send its last backup, so catch up before long
    if (here?.isNew) soon(FIRST)
    if (!copy) return { player, me: here?.me }
    if (!here) return { player, me: await bring() }
    // The copy came from here, or it's the one that this was last the same as
    if (copy.device === device || copy.rev === here.backed?.rev) return { player, me: here.me }
    if (!here.isNew) return { player, me: await bring() }

    const there = await api.call<Restored>('restore', { game })
    play.ready(there.save, mine, now())
    return {
      player,
      me: here.me,
      other: {
        me: play.view(there.save),
        bring: () => bring(there),
        async keep() {
          await saves.prefer(mine, there.rev)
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
      const bundle = await saves.bundle(mine)
      if (!bundle) return
      sentAt = Date.now()
      const { save, photos, proofs, backed } = bundle
      try {
        const done = await api.call<BackedUp & { newer: boolean }>('backup', {
          game,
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
        await saves.backedUp(mine, bundle, done)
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
    const answer = await saves.act(mine, name, body as Record<string, unknown>)
    soon(EVERY)
    return answer as Answer<Name>
  }

  return {
    now,
    games,
    arrive,
    /** What the server calls the one that's open, out of this player's */
    game: () => game,
    /** What it's kept under here */
    id: () => mine,
    act,
    backUp,
    async begin(body: object): Promise<Acted> {
      const begun = await saves.begin(mine, body as Record<string, unknown>)
      await remember()
      soon(FIRST)
      return begun
    },
    photos: (which: { before?: number | undefined; only?: number[] } = {}) =>
      saves.photos(mine, which),
    photosOn: (map: string) => saves.photosOn(mine, map),
    /** They're leaving, and may not be back, so send what there is. */
    leaving() {
      if (timer && Date.now() - sentAt > LATELY) void backUp().catch(() => {})
    },
    /** There's a connection again, so send whatever's been waiting for one. */
    reached() {
      if (timer) void backUp().catch(() => {})
    },
    /** When the cloud last had a copy from here, by its clock, and whether there's more since */
    async backup(): Promise<{ at: number; isNew: boolean }> {
      const here = await saves.load(mine)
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
      await api.call('delete', { game, sure: true })
      await saves.remove(mine)
    },
  }
}
