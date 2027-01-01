// @vitest-environment node
import { readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import { pretendLife } from '@life-games/dev/pretend-life'
import { challengeFor } from '@life-games/life/frame'
import { createSealer } from '@life-games/life/seal'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { dataOf, type Files, openBase } from '../base.ts'
import { createApi } from '../client/api.ts'
import { type Arrival, createHome, type Which } from '../client/home.ts'
import { latestBase } from '../device/base.ts'
import { type Disk, memoryDisk } from '../device/disk.ts'
import { idOf, makeKey } from '../play/key.ts'
import { boxAt, membersOf } from '../play/meet.ts'
import { createNature } from '../play/nature.ts'
import type { Proof } from '../play/proof.ts'
import type { Save } from '../play/save.ts'
import { baseFiles } from '../seeds/plugin.ts'
import { readSeeds } from '../seeds/read.ts'
import { createApp } from './app.ts'
import { addRelease, bundledBases, postgresBases } from './bases.ts'
import { createPostgresStore, makingTables, type Query } from './postgres.ts'
import { createMemoryStore, type Store } from './store.ts'

const SETTINGS = {
  LIFE_API: 'https://api.life.test',
  LIFE_CLIENT_ID: 'far-afield',
  LIFE_CLIENT_SECRET: 'shh: %40',
  SESSION_SECRET: 'a secret that is at least 32 characters',
}
const VERIFIER = 'a-verifier-that-is-long-enough-for-the-standard'
const MINE = '7KQ2M-XW4RT-9BHCE-0ZNVA'
const THEIRS = '8KQ2M-XW4RT-9BHCE-0ZNVA'
const files = baseFiles(readSeeds())
const nature = createNature(dataOf(openBase(files)))
const START = Date.UTC(2026, 5, 1, 12)

let life: ReturnType<typeof pretendLife>
let store: Store
let app: ReturnType<typeof createApp>

const appWith = (store: Store, bases = bundledBases(files)) =>
  createApp(SETTINGS, {
    bases,
    store,
    fetch: async (input, init) => life.handle(new Request(input as string, init)),
  })

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: START })
  life = pretendLife({
    slug: 'far-afield',
    name: 'Far Afield',
    url: 'https://far-afield.test',
    clientId: SETTINGS.LIFE_CLIENT_ID,
    clientSecret: SETTINGS.LIFE_CLIENT_SECRET,
  })
  store = createMemoryStore()
  app = appWith(store)
})
afterEach(() => vi.useRealTimers())
const later = (ms: number) => vi.setSystemTime(Date.now() + ms)

const send: typeof fetch = async (url, init) =>
  app(new Request(`https://far-afield.test${url}`, { ...init, duplex: 'half' } as RequestInit))

// biome-ignore lint/suspicious/noExplicitAny: tests look at whatever comes back
type Answer = { status: number; error?: string; [name: string]: any }
const post = async (name: string, body: unknown = {}, as = ''): Promise<Answer> => {
  const response = await send(`/api/${name}`, {
    method: 'POST',
    headers: { authorization: `Bearer ${as}` },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  })
  return { status: response.status, ...(await response.json()) }
}

async function codeFor() {
  const allowed = await life.handle(
    new Request('https://life.test/pretend/authorize', {
      method: 'POST',
      body: JSON.stringify({
        scope: 'player:read scores:write',
        codeChallenge: await challengeFor(VERIFIER),
        codeChallengeMethod: 'S256',
        allowed: true,
      }),
    }),
  )
  return { code: (await allowed.json()).code, codeVerifier: VERIFIER }
}

/** Someone playing on a device, with the page's own code and the real server. */
async function playingOn(
  disk: Disk,
  key: string,
  online = { is: true },
  id = 'direct',
  which?: Which,
) {
  const ask: typeof fetch = (url, init) =>
    online.is ? send(url, init) : Promise.reject(new TypeError('Offline'))
  const provider = {
    id,
    platform: id === 'life' ? ('life' as const) : ('browser' as const),
    signIn: async () => (id === 'life' ? codeFor() : { key }),
    whoHere: async () => (id === 'life' ? undefined : { id: await idOf(key), displayName: '' }),
  }
  const api = createApi(provider, ask)
  const base = await latestBase(disk, { start: () => {}, came: () => {} }, ask)
  const clash = vi.fn()
  const home = await createHome({ provider, api, disk, base, onClash: clash })
  const arrival = await home.arrive(which)
  return { home, api, arrival, online, clash, disk, id: home.id() }
}
type Playing = Awaited<ReturnType<typeof playingOn>>

/** Walk up to something on a map and photograph it. */
async function shoot({ home, id }: Pick<Playing, 'home' | 'id'>, place: string, n = 0) {
  const { where, land, spots } = nature.placeOf(place)
  const { spots: busy } = await home.act('signs')
  const taken = []
  for (const spot of spots.filter(({ i, kind }) => busy.includes(i) && kind === 'grass')) {
    if (taken.length > n) break
    later(20_000)
    const x = spot.x - 60
    const found = await home.act('find', { spot: spot.i, x, y: spot.y })
    const animal = nature.guide.animals.get(found.animal)
    const member = animal && membersOf(animal, spot, found.seed, land)[0]
    if (!member) continue
    const [left, top, right, bottom] = boxAt(member, animal.colours)
    const aim = { x, y: spot.y, away: 60, mm: 50, cx: (left + right) / 2, cy: (top + bottom) / 2 }
    later(1000)
    const { photo } = await home.act('photo', { ...aim, portrait: false, notes: [found.note] })
    if (photo) taken.push(photo)
  }
  expect(where.id, id).toBe(place)
  expect(taken.length).toBeGreaterThan(n)
  return taken
}
async function begun(key = makeKey(), disk = memoryDisk()) {
  const one = await playingOn(disk, key)
  expect(one.arrival.me).toBeUndefined()
  await one.home.begin({ town: 'GB-ENG-T1', looks: { hair: 'curly' } })
  await one.home.act('go', { by: 'walk', to: 'GB-ENG-07' })
  later(60_000)
  return { ...one, key }
}
const meOf = (arrival: Arrival) => {
  if (!arrival.me) throw new Error('No game')
  return arrival.me
}

describe('signing in', () => {
  it('uses Life, and keeps the token sealed', async () => {
    const code = { provider: 'life', ...(await codeFor()) }
    const body = await post('session', code)
    expect(body.status).toBe(200)
    expect(body.player.displayName).toBeTruthy()
    expect(body.copy).toBeUndefined()
    expect(JSON.stringify(body)).not.toContain(SETTINGS.LIFE_CLIENT_SECRET)
    // A code only works once
    expect((await post('session', code)).status).toBe(401)
  })

  it('turns away anything else', async () => {
    expect((await post('session', 'not json')).status).toBe(400)
    expect((await post('session', { provider: 'life', code: 1 })).status).toBe(400)
    expect((await post('session', 'x'.repeat(9_000))).status).toBe(413)
    for (const provider of ['made-up', 'constructor', 1, null])
      expect((await post('session', { provider })).status).toBe(400)
    expect((await post('nothing')).status).toBe(404)
    for (const name of ['backup', 'restore', 'board', 'delete'])
      expect((await post(name, {}, 'made-up')).status, name).toBe(401)
    const { session } = await post('session', { provider: 'direct' })
    expect((await post('board', {}, session)).status).toBe(200)
    later(13 * 3_600_000)
    expect((await post('board', {}, session)).status).toBe(401)
  })

  it('takes a key the page made, and the sealed ones from before', async () => {
    const key = makeKey()
    const typed = key.toLowerCase().replaceAll('-', ' ')
    const first = await post('session', { provider: 'direct', key: typed })
    expect(first).toMatchObject({ key, player: { id: await idOf(key), displayName: '' } })
    const sealer = createSealer(SETTINGS.SESSION_SECRET)
    const old = await sealer.seal('guest', 'guest-from-before', Date.now() + 1000)
    const back = await post('session', { provider: 'direct', key: old })
    expect(back.player.id).toBe('guest-from-before')
    expect(await sealer.open('guest', back.key, Date.now() + 1000)).toBe('guest-from-before')
  })
})

describe('copies in the cloud', () => {
  it('bring a whole game back on another device, photos and all', async () => {
    const one = await begun()
    await shoot(one, 'GB-ENG-07', 3)
    await one.home.backUp()
    const two = await playingOn(memoryDisk(), one.key)
    const { me } = await one.home.act('signs')
    expect(two.arrival.me).toEqual(me)
    const [here, there] = await Promise.all([one.home.photos(), two.home.photos()])
    expect(there.photos.map(({ n }) => n)).toEqual(here.photos.map(({ n }) => n))
    expect(there.photos[0]?.seen).toEqual(here.photos[0]?.seen)
    // And it carries on from there
    await shoot(two, 'GB-ENG-07')
    await two.home.backUp()
    expect(two.clash).not.toHaveBeenCalled()
  })

  it('bring back more photos than fit in one answer, and leave out any on film', async () => {
    const key = makeKey()
    const id = await idOf(key)
    const one = await begun(key)
    const [photo] = await shoot(one, 'GB-ENG-07')
    await one.home.backUp()
    const there = await store.load(id)
    if (!there || !photo) throw new Error('No copy')
    there.save.counts.photos = 2300
    there.save.film.shots = [{ ...photo, n: 2299 }]
    await store.keep(id, there.save, there.version)
    await store.addPhotos(
      id,
      Array.from({ length: 2300 }, (_, i) => ({ ...photo, n: i + 1 })),
    )
    const two = await playingOn(memoryDisk(), key)
    const all = Array.from({ length: 2300 }, (_, i) => i + 1)
    const { photos } = await two.home.photos({ only: all })
    expect(photos.map(({ n }) => n)).toEqual(all.filter((n) => n !== 2299))
  })

  it('send nothing when nothing’s new, and only new photos when something is', async () => {
    const one = await begun()
    await shoot(one, 'GB-ENG-07', 1)
    const add = vi.spyOn(store, 'addPhotos')
    await one.home.backUp()
    const keep = vi.spyOn(store, 'keep')
    await one.home.backUp()
    expect(keep).not.toHaveBeenCalled()
    await one.home.act('wait', { hours: 1 })
    await one.home.backUp()
    expect(keep).toHaveBeenCalledTimes(1)
    expect(add).toHaveBeenCalledTimes(1)
  })

  it('aren’t needed to play, and catch up once there’s a connection', async () => {
    const online = { is: true }
    const disk = memoryDisk()
    const key = makeKey()
    await playingOn(disk, key, online)
    online.is = false
    const one = await playingOn(disk, key, online)
    await one.home.begin({ town: 'GB-ENG-T1', looks: {} })
    await one.home.act('go', { by: 'walk', to: 'GB-ENG-07' })
    const taken = await shoot(one, 'GB-ENG-07')
    await expect(one.home.backUp()).rejects.toThrow('offline')
    expect(meOf((await playingOn(disk, key, online)).arrival).counts.photos).toBe(taken.length)
    online.is = true
    await one.home.backUp()
    expect((await store.standing(one.id))?.score).toBe((await one.home.act('signs')).me.score)
  })

  it('don’t mind if their answer never gets back', async () => {
    const one = await begun()
    const keep = store.keep
    store.keep = async (...all) => {
      await keep(...all)
      throw new Error('Cut off')
    }
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => {})
    await expect(one.home.backUp()).rejects.toThrow('server_error')
    quiet.mockRestore()
    store.keep = keep
    await one.home.act('wait', { hours: 1 })
    await one.home.backUp()
    expect(one.clash).not.toHaveBeenCalled()
  })

  it('never take the place of a newer one from another device, until someone chooses', async () => {
    const one = await begun()
    await one.home.backUp()
    const two = await playingOn(memoryDisk(), one.key)
    await two.home.act('wait', { hours: 3 })
    await two.home.backUp()
    // Nothing new was done here, so it just catches up
    const back = await playingOn(one.disk, one.key)
    expect(back.arrival.other).toBeUndefined()
    const { waited } = (await two.home.act('signs')).me
    expect(meOf(back.arrival).waited).toBe(waited)

    await back.home.act('wait', { hours: 5 })
    await two.home.act('wait', { hours: 1 })
    await two.home.backUp()
    await expect(back.home.backUp()).rejects.toThrow('newer_copy')
    expect(back.clash).toHaveBeenCalledTimes(1)
    const { arrival, home } = await playingOn(one.disk, one.key)
    expect(meOf(arrival).waited).toBeCloseTo(waited + 5)
    expect(arrival.other?.me.waited).toBeCloseTo(waited + 1)
    await arrival.other?.keep()
    await home.backUp()
    expect((await store.load(one.id))?.save.waited).toBeCloseTo(waited + 5)
    // Now the other device is behind
    await two.home.act('wait', { hours: 1 })
    const again = await playingOn(two.disk, one.key)
    expect((await again.arrival.other?.bring())?.waited).toBeCloseTo(waited + 5)
  })

  it('can be put back here, in place of whatever’s been done since', async () => {
    const one = await begun()
    expect(await one.home.backup()).toEqual({ at: 0, isNew: true })
    await one.home.backUp()
    expect(await one.home.backup()).toEqual({ at: Date.now(), isNew: false })
    const { waited } = (await one.home.act('signs')).me
    await shoot(one, 'GB-ENG-07')
    await one.home.act('wait', { hours: 5 })
    expect((await one.home.backup()).isNew).toBe(true)
    await one.home.restore()
    const { me } = (await playingOn(one.disk, one.key)).arrival
    expect(me).toMatchObject({ waited, counts: { photos: 0 } })
    expect((await one.home.photos()).photos).toEqual([])
  })

  it('are deleted for good', async () => {
    const one = await begun()
    await shoot(one, 'GB-ENG-07')
    await one.home.backUp()
    const { session } = await post('session', { provider: 'direct', key: one.key })
    expect((await post('delete', {}, session)).status).toBe(400)
    await one.home.remove()
    expect(await store.load(one.id)).toBeUndefined()
    expect(await store.standing(one.id)).toBeUndefined()
    expect((await playingOn(one.disk, one.key)).arrival.me).toBeUndefined()
  })

  it('are only read so far, however small they were packed', async () => {
    const { session } = await post('session', { provider: 'direct' })
    const bomb = new Blob([' '.repeat(20_000_000)])
      .stream()
      .pipeThrough(new CompressionStream('gzip'))
    const packed = await new Response(bomb).blob()
    expect(packed.size).toBeLessThan(50_000)
    const headers = { authorization: `Bearer ${session}`, 'x-packed': 'gzip' }
    const sent = (body: Blob | string) => send('/api/backup', { method: 'POST', headers, body })
    expect((await sent(packed)).status).toBe(413)
    expect((await sent('not packed')).status).toBe(400)
    const fine = { rev: '', device: 'a', photos: [], proofs: [] }
    for (const save of [null, {}, { v: 1 }, { v: 1, best: {}, film: {}, counts: { photos: 'x' } }])
      expect((await post('backup', { ...fine, save }, session)).status).toBe(400)
  })
})

describe('the leaderboard', () => {
  /** Everything a device would send, for someone to change first */
  async function sending() {
    // Always the same player, as what's about is different for each
    const one = await begun(MINE)
    await shoot(one, 'GB-ENG-07', 2)
    const { session } = await post('session', { provider: 'direct', key: one.key })
    const kept = await one.disk.get<{ save: Save }>(`save/${one.id}`)
    const proofs = new Map(
      (await one.disk.list<Proof>('proof/', 'proof/\uffff')).map(([, each]) => [each.at, each]),
    )
    if (!kept) throw new Error('No game')
    return {
      ...one,
      session,
      body: {
        rev: '',
        device: 'a',
        name: 'Sam',
        save: kept.save,
        photos: [],
        proofs: [...proofs.values()],
      },
    }
  }
  const scoreAfter = async (body: object, session: string) => {
    const { status } = await post('backup', body, session)
    expect(status).toBe(200)
    return (await post('board', {}, session)).score
  }

  it('counts every photo the game does, for anyone playing by the rules', async () => {
    const { body, session } = await sending()
    expect(body.save.score).toBeGreaterThan(0)
    expect(await scoreAfter(body, session)).toBe(body.save.score)
    expect(await post('board', {}, session)).toMatchObject({
      top: [{ name: 'Sam', platform: 'browser', rank: 1, score: body.save.score, isYou: true }],
      you: { rank: 1 },
    })
  })

  it('takes no notice of a save that’s been changed', async () => {
    const { body, session } = await sending()
    const { save } = body
    const edited = { ...save, score: 1e9, coins: 1e9 }
    edited.best = { ...save.best, unicorn: { points: 1e9, stars: 3, times: 1, n: 1 } }
    expect(await scoreAfter({ ...body, save: edited }, session)).toBe(save.score)
  })

  it('throws out proof that’s been changed, or that’s someone else’s', async () => {
    const mine = await sending()
    const { body, session } = mine
    const change = (by: (proof: Proof) => object) => ({
      ...body,
      proofs: body.proofs.map((proof) => ({ ...proof, ...by(proof) })),
    })
    const noted = (by: object) =>
      change(({ notes }) => ({ notes: notes?.map((note) => ({ ...note, ...by })) }))
    const DAY = 86_400_000
    for (const [what, forged] of Object.entries({
      future: change(({ at }) => ({ at: at + DAY })),
      'long ago': change(({ at }) => ({ at: at - 60 * DAY })),
      'another map': change(() => ({ place: 'KE-15' })),
      'no such place': change(() => ({ place: 'nowhere' })),
      'another time': noted({ at: START - DAY }),
      'looked away': change(({ aim }) => ({ aim: { ...aim, cx: aim.cx + 600 } })),
      'made-up camera': change(() => ({ camera: 'the-best-one' })),
      'no such release': change(() => ({ base: 'mine' })),
      nonsense: { ...body, proofs: [null, 5, {}, { at: 'x' }, { at: START, aim: null }] },
    })) {
      const { session } = await post('session', { provider: 'direct' })
      const real = await post('backup', { ...forged, device: 'b' }, session)
      expect(real.status, what).toBe(200)
      expect((await post('board', {}, session)).score, what).toBe(0)
    }
    // All of it's real, but it isn't theirs, so it only counts for whatever they'd have found there
    const other = await post('session', { provider: 'direct', key: THEIRS })
    await scoreAfter(body, other.session)
    const theirs = (await store.standing(other.player.id))?.checked.best ?? {}
    expect(Object.keys(body.save.best).filter((id) => id in theirs)).toEqual([])
    // Claiming more for a real photo, or that it was of something else, gets what it's really worth
    const greedy = change(({ points, notes }) => ({
      points: points.map(([id]) => [id, 1e6]),
      notes: notes?.map((note) => ({ ...note, lure: 'snow-leopard' })),
    }))
    expect(await scoreAfter(greedy, session)).toBe(body.save.score)
  })

  it('won’t believe more than anyone could do, or a photo slipped in from before', async () => {
    const { body, session, id } = await sending()
    const [first, ...rest] = body.proofs.toSorted((a, b) => a.at - b.at)
    if (!first) throw new Error('No photos')
    const some = await scoreAfter({ ...body, proofs: rest }, session)
    const { version = '' } = (await store.load(id)) ?? {}
    expect(await scoreAfter({ ...body, rev: version, proofs: [first] }, session)).toBe(some)
    // All at once, instead of with time to walk between them
    const other = await post('session', { provider: 'direct' })
    const rushed = body.proofs.map((proof, i) => ({ ...proof, at: first.at + i }))
    expect(await scoreAfter({ ...body, proofs: rushed }, other.session)).toBeLessThan(some)
  })

  it('keeps the score of anyone from when the server ran the game', async () => {
    const one = await sending()
    const id = 'guest-from-before'
    const before = {
      ...one.body.save,
      best: { 'red-fox': { points: 40, stars: 3, times: 2, n: 1 } },
    }
    await store.keep(id, before)
    const sealer = createSealer(SETTINGS.SESSION_SECRET)
    const key = await sealer.seal('guest', id, Date.now() + 1000)
    const { session, copy } = await post('session', { provider: 'direct', key })
    const cheating = { ...before, best: { 'red-fox': { points: 1e6, stars: 3, times: 2, n: 1 } } }
    const body = { ...one.body, rev: copy.rev, save: cheating, proofs: [] }
    expect(await scoreAfter(body, session)).toBe(40)
  })

  it('has everyone on it with where they play, and sends Life its own players’ scores too', async () => {
    const one = await playingOn(memoryDisk(), '', undefined, 'life')
    await one.home.begin({ town: 'GB-ENG-T1', looks: {} })
    await one.home.act('go', { by: 'walk', to: 'GB-ENG-07' })
    later(60_000)
    await shoot(one, 'GB-ENG-07')
    await one.home.backUp()
    const { me } = await one.home.act('signs')
    const board = await one.api.call<Answer>('board')
    // Nobody chose to show their Life name here, so it isn't on ours until they pick one
    const line = { name: '', platform: 'life', rank: 1, score: me.score }
    expect(board).toMatchObject({ name: '', score: me.score, top: [{ ...line, isYou: true }] })
    expect(JSON.stringify(board)).not.toContain(one.arrival.player.displayName)
    line.name = 'Foxy'
    expect((await one.api.call<Answer>('board', { name: ' Foxy ' })).name).toBe('Foxy')
    await one.home.act('wait', { hours: 1 })
    await one.home.backUp()
    expect(board.scoreId).toBeTruthy()
    expect((await one.api.call<Answer>('board')).scoreId).toBe(board.scoreId)

    const { session } = await post('session', { provider: 'direct' })
    const theirs = await post('board', {}, session)
    expect(theirs.top).toEqual([{ ...line, isYou: false }])
    expect(theirs.scoreId).toBeUndefined()

    // If Life has a problem, the score is still on ours
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => {})
    life.handle = async () => new Response('{}', { status: 500 })
    const alone = await one.api.call<Answer>('board')
    quiet.mockRestore()
    expect(alone.top).toEqual([{ ...line, isYou: true }])
    expect(alone.scoreId).toBeUndefined()
  })

  it('believes the page about an app, but never that it’s Life', async () => {
    const { body, key } = await sending()
    for (const [says, shown] of [
      ['ios', 'ios'],
      ['life', 'browser'],
      ['a fridge', 'browser'],
      ['android', 'android'],
    ]) {
      const { session } = await post('session', { provider: 'direct', key, platform: says })
      await post('backup', { ...body, rev: '' }, session)
      expect((await post('board', {}, session)).top, says).toMatchObject([{ platform: shown }])
    }
  })
})

const schema = readFileSync(`${import.meta.dirname}/../../schema.sql`, 'utf8')
const on = (db: PGlite): Query =>
  makingTables(
    async (text, values) => (await db.query<Record<string, unknown>>(text, values)).rows,
    schema,
  )

describe('several games for one person', () => {
  const onLife = (disk: Disk, which?: Which) => playingOn(disk, '', undefined, 'life', which)
  const ids = async (home: Playing['home']) => (await home.games()).map(({ id }) => id)

  it('are kept apart, here and in the cloud, and the last one opens first', async () => {
    const disk = memoryDisk()
    const one = await onLife(disk)
    await one.home.begin({ town: 'GB-ENG-T1', looks: {} })
    await one.home.act('go', { by: 'walk', to: 'GB-ENG-07' })
    later(60_000)
    await shoot(one, 'GB-ENG-07')
    await one.home.backUp()
    const first = (await one.home.act('signs')).me

    const two = await onLife(disk, 'new')
    expect(two.arrival.me).toBeUndefined()
    // Nothing's kept until it begins, so the first is still the one to open
    expect((await onLife(disk)).id).toBe(one.id)
    later(60_000)
    await two.home.begin({ town: 'GB-ENG-T1', looks: {} })
    await two.home.backUp()
    expect(two.id).toBe(`${one.id}~2`)
    expect((await onLife(disk)).id).toBe(two.id)
    expect(await ids(two.home)).toEqual([two.id, one.id])
    expect(meOf((await onLife(disk, { id: one.id })).arrival)).toEqual(first)

    // A device that's never seen them has both to pick from
    const other = memoryDisk()
    const there = await onLife(other, { id: one.id })
    expect(meOf(there.arrival).best).toEqual(first.best)
    expect((await there.home.photos()).photos.length).toBeGreaterThan(0)
    expect(await there.home.games()).toMatchObject([
      { name: 'Game 2', about: { animals: 0 } },
      { name: 'Game 1', about: { animals: Object.keys(first.best).length, coins: first.coins } },
    ])
    await two.home.remove()
    expect(await store.load(two.id)).toBeUndefined()
    expect(await store.load(one.id)).toBeTruthy()
    // The number that's free again is the next one's
    expect((await onLife(disk, 'new')).id).toBe(two.id)
  })

  it('stop at as many as there’s room for', async () => {
    const disk = memoryDisk()
    for (let i = 0; i < 6; i++) {
      const { home } = await onLife(disk, 'new')
      await home.begin({ town: 'GB-ENG-T1', looks: {} })
    }
    await expect(onLife(disk, 'new')).rejects.toThrow('too_many_games')
    const { session } = await post('session', { provider: 'life', ...(await codeFor()) })
    for (const game of [0, 7, 1.5, '2', null, '~'])
      expect((await post('restore', { game }, session)).status).toBe(400)
  })

  const ranks = async () => {
    const disk = memoryDisk()
    const one = await onLife(disk)
    await one.home.begin({ town: 'GB-ENG-T1', looks: {} })
    await one.home.act('go', { by: 'walk', to: 'GB-ENG-07' })
    later(60_000)
    await shoot(one, 'GB-ENG-07')
    await one.home.backUp()
    await one.api.call('board', { game: 1, name: 'Foxy' })
    const { score } = (await one.home.act('signs')).me
    const two = await onLife(disk, 'new')
    await two.home.begin({ town: 'GB-ENG-T1', looks: {} })
    await two.home.backUp()
    const line = { name: 'Foxy', platform: 'life', rank: 1, score, isYou: true }
    const board = await two.api.call<Answer>('board', { game: 2 })
    // One line for them, by one name, and Life never hears about the lower score
    expect(board).toMatchObject({ name: 'Foxy', score: 0 })
    expect(board.top).toEqual([line])
    expect(board.scoreId).toBeUndefined()
    await two.home.act('go', { by: 'walk', to: 'GB-ENG-07' })
    later(60_000)
    await shoot(two, 'GB-ENG-07')
    await two.home.backUp()
    await two.api.call('board', { game: 2, name: 'Vixen' })
    const { top } = await one.api.call<Answer>('board', { game: 1 })
    expect(top).toEqual([{ ...line, name: 'Vixen', score: expect.any(Number) }])
    expect(top[0].score).toBeGreaterThanOrEqual(score)
  }
  it('have one line on the leaderboard between them, and one name', ranks)
  it('have one line in Postgres too, and none if any of them is hidden', async () => {
    const db = new PGlite()
    const query = on(db)
    store = createPostgresStore(query)
    app = appWith(store)
    await ranks()
    await db.exec(`update scores set hidden = true where player like '%~2'`)
    expect((await store.ranking(20, 'nobody')).top).toEqual([])
    await db.close()
  })
})

describe('in Postgres', () => {
  it('makes its own tables, plays a whole game, and hands out the base data', async () => {
    const db = new PGlite()
    // As it was before there was anything but saves
    await db.exec(
      `create table saves (player text primary key, version bigint not null default 1,
       save json not null, changed_at timestamptz not null default now())`,
    )
    const query = on(db)
    store = createPostgresStore(query)
    app = appWith(store, postgresBases(query, files))
    const one = await begun()
    await shoot(one, 'GB-ENG-07', 2)
    await one.home.backUp()
    const { me } = await one.home.act('signs')
    expect(await one.api.call('board', { name: 'Sam' })).toMatchObject({
      score: me.score,
      top: [{ name: 'Sam', rank: 1, score: me.score }],
    })
    const two = await playingOn(memoryDisk(), one.key)
    expect(two.arrival.me).toEqual(me)
    await two.home.remove()
    for (const table of ['saves', 'photos', 'scores'])
      expect((await db.query(`select * from ${table}`)).rows, table).toEqual([])
    await db.close()
  })

  it('moves a device to a new release, getting only what changed, and checks old photos by the old one', async () => {
    const db = new PGlite()
    const query = on(db)
    store = createPostgresStore(query)
    app = appWith(store, postgresBases(query, files))
    const one = await begun()
    await shoot(one, 'GB-ENG-07', 2)

    // Every animal in the UK goes, so none of those photos could be taken now
    const place = JSON.parse(files['place-GB'] ?? '')
    const changed: Files = {
      ...files,
      'place-GB': JSON.stringify({ ...place, animals: place.animals.slice(0, 1) }),
    }
    expect(await addRelease(query, changed)).toBe(true)
    expect(await addRelease(query, changed)).toBe(false)
    const asked: string[] = []
    const ask: typeof fetch = (url, init) => {
      asked.push(String(url))
      return send(url, init)
    }
    const start = vi.fn()
    const latest = await latestBase(one.disk, { start, came: () => {} }, ask)
    expect(latest.files).toEqual(changed)
    expect(asked).toHaveLength(2)
    expect(start).toHaveBeenCalledWith(Buffer.byteLength(changed['place-GB'] ?? ''), false)
    await one.home.backUp()
    const { me } = await one.home.act('signs')
    expect((await store.standing(one.id))?.score).toBe(me.score)

    // Going back to what there was before only happens if it's asked for
    expect(await addRelease(query, files)).toBe(false)
    expect(await addRelease(query, files, true)).toBe(true)
    expect((await latestBase(memoryDisk(), { start, came: () => {} }, ask)).files).toEqual(files)
    expect(await addRelease(query, changed, true)).toBe(true)

    // Without a connection, or if a file won't come, it's as it was
    for (const broken of [
      () => Promise.reject(new TypeError('Offline')),
      async (url: string) => (/base\/\w/.test(url) ? new Response('{}') : send(url)),
    ])
      expect(await latestBase(one.disk, { start, came: () => {} }, broken as typeof fetch)).toEqual(
        latest,
      )
    await expect(
      latestBase(memoryDisk(), { start, came: () => {} }, () => Promise.reject(new TypeError())),
    ).rejects.toThrow()
    await db.close()
  })
})

it('hands out base data that can be kept, and only in a layout the page can read', async () => {
  const latest = await send('/api/base?format=1')
  expect(latest.headers.get('netlify-cdn-cache-control')).toContain('durable')
  const release = await latest.json()
  const file = await send(`/api/base/${release.files.world.hash}`)
  expect(file.headers.get('cache-control')).toContain('immutable')
  expect(await file.text()).toBe(files.world)
  expect((await send('/api/base?format=99')).status).toBe(404)
  expect((await send('/api/base/abc')).status).toBe(404)
})

it('says whether saves can be read', async () => {
  expect(await (await send('/api/health')).json()).toEqual({ ok: true })
  store.glance = () => Promise.reject(new Error('Down'))
  const quiet = vi.spyOn(console, 'error').mockImplementation(() => {})
  expect((await send('/api/health')).status).toBe(500)
  quiet.mockRestore()
})
