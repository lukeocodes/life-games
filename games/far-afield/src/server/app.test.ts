import { readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import { pretendLife } from '@life-games/dev/pretend-life'
import { challengeFor } from '@life-games/life/frame'
import { createSealer } from '@life-games/life/seal'
import { beforeEach, describe, expect, it } from 'vitest'
import { withPhoto } from '../client/shots.ts'
import { middleOf, poseOf } from '../play/catch'
import { withChanges } from '../play/changes.ts'
import { guideTo, landAt, whereIs } from '../play/data'
import { timesFor, wantsAt } from '../play/desk'
import { idOf, makeKey } from '../play/key.ts'
import { boxAt, membersOf } from '../play/meet'
import { worthOf } from '../play/save'
import type { Save } from '../play/save.ts'
import { compose } from '../play/shoot.ts'
import { isSong, type Spot, spotsOn } from '../play/spots'
import { gameData, readSeeds } from '../seeds/read'
import type { AnimalSeed } from '../seeds/types'
import { momentAt } from '../world/clock.ts'
import { createApp } from './app'
import { looksFrom, type Me } from './play'
import { createPostgresStore } from './postgres.ts'
import { createMemoryStore, type Store } from './store'

const SETTINGS = {
  LIFE_API: 'https://api.life.test',
  LIFE_CLIENT_ID: 'far-afield',
  LIFE_CLIENT_SECRET: 'shh: %40',
  SESSION_SECRET: 'a secret that is at least 32 characters',
}
const VERIFIER = 'a-verifier-that-is-long-enough-for-the-standard'
const YOU = '3f0c8f3e-5a0b-4c57-9d55-0e6b1f1f6a01'

const newLife = () =>
  pretendLife({
    slug: 'far-afield',
    name: 'Far Afield',
    url: 'https://far-afield.test',
    clientId: SETTINGS.LIFE_CLIENT_ID,
    clientSecret: SETTINGS.LIFE_CLIENT_SECRET,
  })

const data = gameData(readSeeds())
const guide = guideTo(data)
let life: ReturnType<typeof newLife>
let app: ReturnType<typeof createApp>
let store: Store
let now: number
let session = ''

// biome-ignore lint/suspicious/noExplicitAny: tests look at whatever comes back
type Answer = { status: number; error?: string; me: Me; [name: string]: any }

const post = async (name: string, body: unknown = {}, as = session): Promise<Answer> => {
  const response = await app(
    new Request(`https://far-afield.test/api/${name}`, {
      method: 'POST',
      headers: { authorization: `Bearer ${as}` },
      body: typeof body === 'string' ? body : JSON.stringify(body),
    }),
  )
  return { status: response.status, ...(await response.json()) }
}

async function codeFor(scope = 'player:read scores:write') {
  const allowed = await life.handle(
    new Request('https://life.test/pretend/authorize', {
      method: 'POST',
      body: JSON.stringify({
        scope,
        codeChallenge: await challengeFor(VERIFIER),
        codeChallengeMethod: 'S256',
        allowed: true,
      }),
    }),
  )
  return { code: (await allowed.json()).code, codeVerifier: VERIFIER }
}

/** Change the save as nobody playing could. */
async function cheat(
  change: (save: NonNullable<Awaited<ReturnType<Store['load']>>>['save']) => void,
) {
  const kept = await store.load(YOU)
  if (!kept) throw new Error('No save')
  change(kept.save)
  await store.keep(YOU, kept.save, kept.version)
}

beforeEach(async () => {
  life = newLife()
  store = createMemoryStore()
  now = Date.UTC(2026, 5, 1, 12)
  app = createApp(SETTINGS, {
    data,
    store,
    clock: () => now,
    fetch: async (input, init) => life.handle(new Request(input as string, init)),
  })
  session = (await post('session', await codeFor())).session
})

const begin = async (town = 'GB-ENG-T1') => {
  const answer = await post('start', { town, looks: { hair: 'curly' } })
  expect(answer.status).toBe(200)
  return answer.me
}
const spotsAt = (id: string) => {
  const where = whereIs(guide, id)
  if (!where) throw new Error(id)
  const land = landAt(guide, where)
  return { where, land, spots: spotsOn(where, land) }
}
/** Walk up to a spot and see what's there, then photograph it from beside it. */
async function shoot(spot: Spot, away = 60) {
  const x = spot.x - away
  const found = await post('find', { spot: spot.i, x, y: spot.y })
  expect(found.error).toBeUndefined()
  const { where, land } = spotsAt(found.me.place)
  const animal = guide.animals.get(found.animal)
  if (!animal) throw new Error(found.animal)
  const [first] = membersOf(animal, spot, found.seed, land)
  if (!first) throw new Error('Nothing in the group')
  const [left, top, right, bottom] = boxAt(first, animal.colours)
  now += 1000
  const photo = await post('photo', {
    notes: [found.note],
    x,
    y: spot.y,
    away,
    mm: 50,
    cx: (left + right) / 2,
    cy: (top + bottom) / 2,
  })
  return { found, photo, animal, where }
}

describe('signing in', () => {
  it('uses Life, and keeps the token sealed', async () => {
    const code = await codeFor()
    const body = await post('session', code)
    expect(body.status).toBe(200)
    expect(body.player.displayName).toBeTruthy()
    expect(body.me).toBeNull()
    expect(body.session).not.toContain(SETTINGS.LIFE_CLIENT_SECRET)
    // A code only works once
    expect((await post('session', code)).status).toBe(401)
  })

  it('turns away anything else', async () => {
    expect((await post('session', 'not json')).status).toBe(400)
    expect((await post('session', { code: 1 })).status).toBe(400)
    expect((await post('session', 'x'.repeat(9_000))).status).toBe(413)
    expect((await post('session', { code: 'made-up', codeVerifier: VERIFIER })).status).toBe(401)
    expect((await post('nothing')).status).toBe(404)
    for (const name of ['start', 'signs', 'photo', 'sell', 'go', 'photos', 'board', 'delete'])
      expect((await post(name, {}, 'made-up')).status, name).toBe(401)
    now += 13 * 3_600_000
    expect((await post('signs')).status).toBe(401)
  })
})

describe('starting', () => {
  it('needs an open town, and only happens once', async () => {
    expect((await post('signs')).error).toBe('no_save')
    expect((await post('start', { town: 'FR-T1' })).status).toBe(400)
    const me = await begin()
    expect(me).toMatchObject({ coins: 100, place: 'GB-ENG-T1', kit: ['first-camera'] })
    expect(me.looks.hair).toBe('curly')
    expect((await post('start', { town: 'KE-T1' })).error).toBe('have_save')
    expect((await post('session', await codeFor())).me.place).toBe('GB-ENG-T1')
  })

  it('only takes looks that exist', () => {
    const looks = looksFrom(
      { hair: '<b>', skin: 'tone-5', extra: 'x', face: 'beard nose freckles' },
      [],
    )
    expect(looks).toMatchObject({ hair: 'short', skin: 'tone-5', face: 'freckles beard' })
    const coat = { coat: 'camouflage-jacket' }
    expect(looksFrom(coat, []).coat).toBe('none')
    expect(looksFrom(coat, ['camouflage'])).toMatchObject(coat)
    expect(looks).not.toHaveProperty('extra')
  })

  it('can delete everything', async () => {
    await begin()
    expect((await post('delete')).status).toBe(400)
    expect((await post('delete', { sure: true })).status).toBe(200)
    expect((await post('signs')).error).toBe('no_save')
  })
})

describe('finding and photographing', () => {
  beforeEach(async () => {
    await begin()
    expect((await post('go', { by: 'walk', to: 'GB-ENG-07' })).status).toBe(200)
  })

  it('has plenty about, near where they arrive too, without saying what', async () => {
    const signs = await post('signs')
    const { spots } = spotsAt('GB-ENG-07')
    expect(signs.spots.length).toBeGreaterThan(spots.length * 0.4)
    expect(signs.spots.length).toBeLessThan(spots.length)
    expect(signs.spots).toContain(0)
    expect(JSON.stringify(signs.spots)).toMatch(/^[\d,[\]]+$/)
  })

  it('scores a photo, sells it, and pays less for the same again', async () => {
    const spot = spotsAt('GB-ENG-07').spots[0] as Spot
    const { photo, animal } = await shoot(spot)
    expect(photo.photo.seen[0].id).toBe(animal.id)
    expect(photo.isNew).toEqual([animal.id])
    expect(photo.me.score).toBe(photo.photo.seen[0].points)
    expect(photo.news.map((each: { id: string }) => each.id)).toContain('first-photo')
    expect((await post('sell')).error).toBe('not_in_town')
    // Exactly the same animals again are worth nothing, but another time, others are
    expect((await shoot(spot)).photo).toMatchObject({ photo: null, again: 'same' })
    now += 6 * 60_000
    const later = (await shoot(spot)).photo
    expect(later.again).toBe('new')
    await post('go', { by: 'walk', to: 'GB-ENG-T1' })
    const before = (await post('use', { camera: 'first-camera' })).me
    const wants = wantsAt(now, 24, 'GB', guide.animalsIn('GB'))
    const { total } = worthOf(before, (id) => timesFor(wants, guide.animals.get(id)))
    // Prices they saw on an old list aren't good any more
    expect((await post('sell', { list: wants.list - 1 })).error).toBe('new_list')
    const one = await post('sell', { n: photo.photo.n, list: wants.list })
    expect(one.photos).toBe(1)
    expect(one.me.unsold).toHaveLength(1)
    const sold = await post('sell')
    expect(sold.photos).toBe(1)
    expect(one.total + sold.total).toBe(total)
    expect(sold.me.coins).toBe(before.coins + total)
    expect((await post('sell')).error).toBe('nothing_to_sell')
    expect((await post('photos')).photos).toHaveLength(2)
  })

  it('takes no notice of made-up or borrowed notes', async () => {
    const spot = spotsAt('GB-ENG-07').spots[0] as Spot
    const found = await post('find', { spot: spot.i, x: spot.x, y: spot.y })
    const shot = { x: spot.x, y: spot.y, away: 60, mm: 50, cx: spot.x, cy: spot.y - 20 }
    now += 1000
    expect((await post('photo', { ...shot, notes: ['made.up', 5] })).photo).toBeNull()
    // A note from this map is no use on another
    await post('go', { by: 'walk', to: 'GB-ENG-06' })
    now += 1000
    expect((await post('photo', { ...shot, notes: [found.note] })).photo).toBeNull()
  })

  it('won’t let a lens do more than it can, or anyone move too fast', async () => {
    const spot = spotsAt('GB-ENG-07').spots[0] as Spot
    const x = spot.x - 300
    const found = await post('find', { spot: spot.i, x, y: spot.y })
    now += 1000
    const { photo } = await post('photo', {
      notes: [found.note],
      x,
      y: spot.y,
      away: 0,
      mm: 5000,
      cx: spot.x,
      cy: spot.y - 20,
    })
    if (photo) expect(photo.w).toBeGreaterThan(600)
    expect((await post('photo', { x, y: spot.y, away: 0, mm: 50, cx: x, cy: 0 })).error).toBe(
      'too_soon',
    )
    now += 1000
    expect((await post('find', { spot: spot.i, x: spot.x + 3000, y: spot.y })).error).toBe(
      'too_fast',
    )
    const far = spotsAt('GB-ENG-07').spots.find(
      (each) => Math.hypot(each.x - x, each.y - spot.y) > 1500,
    )
    expect((await post('find', { spot: far?.i, x, y: spot.y })).error).toBe('too_far')
    expect((await post('find', { spot: 0, x: Number.NaN, y: 0 })).status).toBe(400)
  })

  it('says what else is near, but nothing further off', async () => {
    const { spots } = spotsAt('GB-ENG-07')
    const { spots: busy } = await post('signs')
    const seenFrom = (x: number, y: number, reach = 1000) =>
      spots.filter(
        (each) =>
          busy.includes(each.i) &&
          !['song', 'shore', 'river', 'surf'].includes(each.kind) &&
          Math.hypot(each.x - x, each.y - y) <= reach,
      )
    const spot = spots
      .filter((each) => seenFrom(each.x, each.y).includes(each))
      .sort((a, b) => seenFrom(b.x, b.y).length - seenFrom(a.x, a.y).length)[0] as Spot
    now += 60_000
    const found = await post('find', { spot: spot.i, x: spot.x, y: spot.y })
    const near = found.near as { spot: number; animal: string; note: string; seed: number }[]
    expect(near.length).toBeGreaterThan(0)
    expect([spot.i, ...near.map((each) => each.spot)].sort()).toEqual(
      seenFrom(spot.x, spot.y)
        .map(({ i }) => i)
        .sort(),
    )
    // They haven't seen those yet, until they get there
    expect(found.me.met).toEqual([found.animal])
    const close = seenFrom(spot.x, spot.y, 500).map(({ i }) => i)
    const other = near.find((each) => each.animal !== found.animal && close.includes(each.spot))
    if (!other) throw new Error('Only one kind near here')
    const then = await post('find', { spot: other.spot, x: spot.x, y: spot.y })
    expect(then).toMatchObject({ animal: other.animal, seed: other.seed })
    await cheat((save) => {
      save.met = []
    })
    expect((await post('meet', { note: other.note })).me.met).toEqual([other.animal])
    expect((await post('meet', { note: 'made up' })).error).toBe('bad_request')

    // Birds that sing are only there for someone with binoculars
    const birds = spots.filter(({ i, kind }) => busy.includes(i) && isSong(kind)).map(({ i }) => i)
    const isBird = (each: { spot: number }) => birds.includes(each.spot)
    expect(near.some(isBird)).toBe(false)
    await cheat((save) => {
      save.kit.push('binoculars')
    })
    const all = await post('find', { spot: spot.i, x: spot.x, y: spot.y })
    expect(all.near.some(isBird)).toBe(true)
  })

  it('needs binoculars for small birds', async () => {
    const { spots } = spotsAt('GB-ENG-07')
    const { spots: busy } = await post('signs')
    const song = spots.find(({ kind, i }) => kind === 'song' && busy.includes(i)) as Spot
    now += 60_000
    const where = { spot: song.i, x: song.x, y: song.y + 100 }
    expect((await post('find', where)).error).toBe('needs_binoculars')
    await cheat((save) => save.kit.push('binoculars'))
    const found = await post('find', where)
    expect(guide.animals.get(found.animal)?.seen).toBe('binoculars')
  })

  it('doesn’t make rare animals any likelier by waiting', async () => {
    const before = await post('signs')
    const waited = (await store.load(YOU))?.save.waited ?? 0
    const after6 = await post('wait', { hours: 6 })
    expect(after6.me.waited).toBeCloseTo(waited + 6)
    const after = await post('signs')
    const same = after.spots.filter((each: number) => before.spots.includes(each))
    expect(same.length).toBeGreaterThan(after.spots.length * 0.9)
    expect((await post('wait', { hours: 1e9 })).me.waited).toBeCloseTo(waited + 30)
  })
})

describe('film', () => {
  it('keeps its points secret until it’s developed', async () => {
    await begin()
    await cheat((save) => {
      save.coins = 2000
    })
    expect((await post('buy', { id: 'film-camera' })).me.film.rolls).toBe(1)
    await post('go', { by: 'walk', to: 'GB-ENG-07' })
    const spot = spotsAt('GB-ENG-07').spots[0] as Spot
    const { photo } = await shoot(spot)
    expect(photo).toMatchObject({ photo: null, film: true, left: 23 })
    expect(photo.me.film).toEqual({ left: 23, rolls: 0, shots: 1 })
    expect(photo.me.best).toEqual({})
    expect((await post('photos')).photos).toEqual([])
    await post('go', { by: 'walk', to: 'GB-ENG-T1' })
    const done = await post('develop')
    expect(done.developed[0].film).toBe(true)
    expect(worthOf(done.me).total).toBe(done.developed[0].points + 10)
    expect((await post('photos')).photos).toHaveLength(1)
  })
})

describe('photos sent together', () => {
  /** Two animals near where they arrive, and the photos to take of them */
  async function shots() {
    await begin()
    await post('go', { by: 'walk', to: 'GB-ENG-07' })
    const { where, land, spots } = spotsAt('GB-ENG-07')
    const { spots: busy } = await post('signs')
    now += 60_000
    const list = []
    for (const spot of spots.filter(({ i, kind }) => busy.includes(i) && kind === 'grass')) {
      const aim = { x: spot.x - 60, y: spot.y, away: 60, mm: 50, portrait: false }
      const found = await post('find', { spot: spot.i, x: aim.x, y: aim.y })
      now += 20_000
      const animal = guide.animals.get(found.animal) as AnimalSeed
      const member = membersOf(animal, spot, found.seed, land)[0]
      if (!member) continue
      const [left, top, right, bottom] = boxAt(member, animal.colours)
      const at = { ...aim, cx: (left + right) / 2, cy: (top + bottom) / 2 }
      const subject = { animal, spot, seed: found.seed }
      const scene = { guide, where, land, save: found.me }
      if (compose({ ...scene, moment: { day: 1, hour: 9 }, now }, at, [subject]))
        list.push({ spot, body: { ...at, notes: [found.note] }, subject })
      if (list.length === 2) break
    }
    expect(list).toHaveLength(2)
    return list as [(typeof list)[0], (typeof list)[0]]
  }
  const album = async () => (await post('photos')).photos.map(({ n }: { n: number }) => n)

  it('counts the same as if they came one at a time, and the same animals once', async () => {
    const [one, two] = await shots()
    const before = await store.load(YOU)
    const at = now - 10_000
    const wide = { ...one.body, mm: 28 }
    // They walk for a while between the two animals
    const bodies = [wide, wide, one.body, one.body].map((body, i) => ({
      ...body,
      at: at + i * 1000,
    }))
    const together = await post('keep', { photos: bodies })
    expect(together.missed).toBeUndefined()
    const kept = await store.load(YOU)

    await store.keep(YOU, before?.save as Save, kept?.version)
    const later = now
    const news = []
    for (const { at, ...body } of bodies) {
      now = at
      news.push(...(await post('photo', body)).news)
    }
    now = later
    expect((await store.load(YOU))?.save).toEqual(kept?.save)
    expect(news).toEqual(together.news)
    expect(kept?.save.unsold).toHaveLength(1)
    expect(kept?.save.best[one.subject.animal.id]?.times).toBe(1)
    // And the same again later, on its own, is still the same
    expect(await post('photo', one.body)).toMatchObject({ photo: null, again: 'same' })
    expect(two.subject.spot.i).not.toBe(one.subject.spot.i)
  })

  it('leaves out any that break a rule, and keeps the rest', async () => {
    const [{ body }] = await shots()
    const at = now - 10_000
    const photos = [
      { ...body, at, mm: 28 },
      // Too soon, nowhere near, made up, and nothing at all
      { ...body, at: at + 100 },
      { ...body, at: at + 2000, x: body.x + 6000 },
      { ...body, at: at + 4000, cx: 'here' },
      {},
      null,
    ]
    const answer = await post('keep', { photos })
    expect(answer.missed).toBe(4)
    expect(await album()).toEqual([1])
    // However many come, only so many are looked at
    const many = Array.from({ length: 30 }, () => ({}))
    expect((await post('keep', { photos: many })).missed).toBe(12)
  })

  it('keeps them even if what they came with is refused', async () => {
    const [{ body }] = await shots()
    const answer = await post('buy', { id: 'long-lens', photos: [{ ...body, at: now }] })
    expect(answer).toMatchObject({ status: 200, refused: 'not_in_town' })
    expect(answer.me.coins).toBe(100)
    expect(await album()).toEqual([1])
  })

  it('leaves the page knowing exactly what the server does', async () => {
    const [{ body, subject }] = await shots()
    const { where, land } = spotsAt('GB-ENG-07')
    const kept = await store.load(YOU)
    const { me: before } = await post('signs')
    const moment = momentAt(now, before.waited, guide.world.minutesPerGameDay, where.at)
    const photo = compose({ guide, save: before, where, land, moment, now }, body, [subject])
    if (!photo || !kept) throw new Error('No photo')
    const { jobs, achievements } = guide.world
    const rules = { jobs, achievements, animals: guide.animals }
    const { me, matters } = withPhoto(before, photo, guide, rules)
    const after = await post('photo', body)
    expect(matters).toBe(true)
    expect(after.photo).toEqual({ ...photo, n: 1 })
    // The server moves quests on, and knows where they're standing
    const same = ({ quest: _, spot: __, ...rest }: Me) => rest
    expect(same(me)).toEqual(same(after.me))
  })
})

it('still knows the same animals when it sees them, after their photo is packed away', async () => {
  const db = new PGlite()
  await db.exec(readFileSync(`${import.meta.dirname}/../../schema.sql`, 'utf8'))
  store = createPostgresStore(async (text, values) => {
    return (await db.query<Record<string, unknown>>(text, values)).rows
  })
  app = createApp(SETTINGS, { data, store, clock: () => now })
  await begin()
  await post('go', { by: 'walk', to: 'GB-ENG-07' })
  await cheat((save) => {
    save.counts.photos = 127
  })
  const spot = spotsAt('GB-ENG-07').spots[0] as Spot
  const { photo } = await shoot(spot)
  expect(photo.photo.n).toBe(128)
  const { rows } = await db.query('select n from photos')
  expect(rows).toEqual([{ n: -1 }])
  expect((await shoot(spot)).photo).toMatchObject({ photo: null, again: 'same' })
  const { who: _, ...drawn } = photo.photo
  expect((await post('photos')).photos).toEqual([
    { ...drawn, at: Math.round(drawn.at / 1000) * 1000 },
  ])
  await db.close()
})

it('sends only what changed to a page that has the last version', async () => {
  const { rev, me } = await post('start', { town: 'GB-ENG-T1', looks: {} })
  const signs = await post('signs', { rev })
  expect(signs).toMatchObject({ from: rev, rev, changes: {} })
  expect(signs.me).toBeUndefined()

  const waited = await post('wait', { hours: 2, rev })
  expect(waited.rev).not.toBe(rev)
  expect(Object.keys(waited.changes).sort()).toEqual(['counts', 'waited'])
  const whole = await post('signs')
  expect(withChanges(me, waited.changes)).toEqual(whole.me)

  // Another tab still has the version from before
  expect((await post('signs', { rev })).me).toEqual(whole.me)
  // And a page that's just been opened can carry on from what it was given
  const again = await post('session', await codeFor())
  expect(again.rev).toBe(waited.rev)
  expect((await post('signs', { rev: again.rev }, again.session)).changes).toEqual({})
  // A new day changes things, so it's given all of it
  now += 86_400_000
  const later = await post('session', await codeFor())
  expect(later.rev).toBe('')
  expect((await post('signs', { rev: later.rev }, later.session)).me).toEqual(later.me)
})

it('says which build it is, so that an old page can tell', async () => {
  await begin()
  expect((await post('signs', {})).build).toBe('dev')
})

it('remembers what they’ve seen until they photograph it', async () => {
  const me = await begin()
  expect(me.met).toEqual([])
  await post('go', { by: 'walk', to: 'GB-ENG-07' })
  const { found, photo } = await shoot(spotsAt('GB-ENG-07').spots[0] as Spot)
  expect(found.me.met).toEqual([found.animal])
  expect(photo.me.met).toEqual([])
})

describe('fishing', () => {
  it('needs a rod, then decides the fish at the cast', async () => {
    await begin()
    await post('go', { by: 'walk', to: 'GB-ENG-07' })
    const river = spotsAt('GB-ENG-07').spots.find(({ kind }) => kind === 'river') as Spot
    const at = { spot: river.i, x: river.x + 40, y: river.y }
    now += 60_000
    expect((await post('cast', at)).error).toBe('needs_rod')
    await cheat((save) => save.kit.push('first-rod'))
    const cast = await post('cast', at)
    expect(cast.bite).toBeGreaterThan(0)
    expect(JSON.stringify({ ...cast, me: null })).not.toMatch(/"animal"|"cm"/)
    expect((await post('land', { note: cast.note })).error).toBe('too_soon')
    now += 5000
    // Whatever bites is something the rod can land
    const landed = await post('land', { note: cast.note })
    expect(landed.cm).toBeGreaterThan(2)
    expect(landed.me.met).toEqual([landed.animal])
    // Taking the photo is up to them
    expect(landed.me.counts.photos).toBe(0)
    // Each cast lands one fish
    expect((await post('land', { note: cast.note })).error).toBe('got_away')

    const pose = poseOf(
      guide.animals.get(landed.animal) as AnimalSeed,
      landed.cm,
      landed.at[0],
      landed.at[1],
    )
    const { x, y } = middleOf(pose.all)
    const take = async (mm: number, note = landed.note) => {
      now += 1000
      const me = { x: landed.at[0], y: landed.at[1] }
      return post('photo', { catch: note, ...me, cx: x, cy: y, mm, portrait: true })
    }
    const wide = await take(28)
    expect(wide.photo).toMatchObject({ portrait: true, fish: { cm: landed.cm, at: landed.at } })
    expect(wide.me.met).toEqual([])
    expect(wide.me.best[landed.animal]).toBeTruthy()
    // The same again earns nothing, and nobody can make one up
    expect((await take(28)).photo).toBeNull()
    expect((await take(28, 'made up')).error).toBe('got_away')
    const { photos } = await post('photos')
    expect(photos).toHaveLength(1)
  })
})

describe('shops', () => {
  it('sells, takes things back until they leave, and never lends money', async () => {
    await begin()
    expect((await post('buy', { id: 'binoculars' })).error).toBe('not_enough')
    await cheat((save) => {
      save.coins = 650
    })
    const bought = await post('buy', { id: 'long-lens' })
    expect(bought.me).toMatchObject({ coins: 50, lens: 'long-lens' })
    expect((await post('buy', { id: 'long-lens' })).error).toBe('have_it')
    expect((await post('buy', { id: 'first-camera' })).status).toBe(400)
    const back = await post('refund', { id: 'long-lens' })
    expect(back.me).toMatchObject({ coins: 650, lens: '', kit: ['first-camera'] })
    expect((await post('refund', { id: 'long-lens' })).error).toBe('too_late')
    await post('buy', { id: 'binoculars' })
    await post('go', { by: 'walk', to: 'GB-ENG-07' })
    expect((await post('buy', { id: 'red-torch' })).error).toBe('not_in_town')
    expect((await post('refund', { id: 'binoculars' })).error).toBe('too_late')
  })

  it('takes each coin once, even from two requests at the same time', async () => {
    await begin()
    await cheat((save) => {
      save.coins = 300
    })
    const both = await Promise.all([
      post('buy', { id: 'quiet-boots' }),
      post('buy', { id: 'red-torch' }),
    ])
    expect(both.map(({ status }) => status).toSorted()).toEqual([200, 400])
    expect((await store.load(YOU))?.save.coins).toBe(0)
  })
})

describe('getting about', () => {
  it('walks only to the next map, and buses only where there’s a road', async () => {
    await begin()
    expect((await post('go', { by: 'walk', to: 'GB-ENG-01' })).error).toBe('no_way')
    expect((await post('go', { by: 'bus', to: 'GB-NIR-T1' })).error).toBe('no_way')
    expect((await post('go', { by: 'bus', to: 'GB-SCT-T2' })).error).toBe('no_way')
    expect((await post('go', { by: 'bus', to: 'GB-ENG-01' })).error).toBe('not_explored')
    expect((await post('go', { by: 'bus', to: 'GB-SCT-T1' })).me.towns).toEqual([
      'GB-ENG-T1',
      'GB-SCT-T1',
    ])
    expect((await post('go', { by: 'walk', to: 'FR-01' })).error).toBe('no_such_place')
    expect((await post('go', { by: 'swim', to: 'GB-ENG-T1' })).status).toBe(400)
  })

  it('flies for a fare, and abroad with a passport', async () => {
    await begin()
    expect((await post('go', { by: 'flight', to: 'KE-T1' })).error).toBe('needs_passport')
    await cheat((save) => save.kit.push('passport'))
    expect((await post('go', { by: 'flight', to: 'KE-T1' })).error).toBe('not_enough')
    await cheat((save) => {
      save.coins = 900
    })
    expect((await post('go', { by: 'flight', to: 'KE-T2' })).error).toBe('no_way')
    const flown = await post('go', { by: 'flight', to: 'KE-T1' })
    expect(flown.me).toMatchObject({ coins: 150, stamps: ['GB', 'KE'] })
    expect(flown.news.map((each: { id: string }) => each.id)).toContain('kenya')
    const { me } = await post('go', { by: 'train', to: 'KE-T2' })
    expect(me.coins).toBe(110)
    expect(me.trips).toEqual({
      dots: ['GB-ENG-T1', 'KE-T1', 'KE-T2'],
      lines: [
        [0, 1, 'a'],
        [1, 2, 'l'],
      ],
      last: 'KE-T2',
    })
  })

  it('joins two towns when someone walks out of one and takes a bus to the other', async () => {
    await begin()
    await post('go', { by: 'walk', to: 'GB-ENG-07' })
    expect((await post('go', { by: 'walk', to: 'GB-ENG-T1' })).me.trips.lines).toEqual([])
    await post('go', { by: 'walk', to: 'GB-ENG-07' })
    const { me } = await post('go', { by: 'bus', to: 'GB-WLS-T1' })
    expect(me.trips).toMatchObject({ dots: ['GB-ENG-T1', 'GB-WLS-T1'], lines: [[0, 1, 'l']] })
  })

  it('starts keeping journeys in a game from before they were kept', async () => {
    await begin()
    await cheat((save) => {
      delete (save as Partial<typeof save>).trips
      save.place = 'GB-ENG-07'
    })
    expect((await post('go', { by: 'bus', to: 'GB-SCT-T1' })).me.trips).toEqual({
      dots: ['GB-SCT-T1'],
      lines: [],
      last: 'GB-SCT-T1',
    })
  })

  it('hires a boat, or uses their own, and always gets back to port', async () => {
    await begin('GB-SCT-T2')
    expect((await post('go', { by: 'boat', to: 'SEA-10' })).error).toBe('not_enough')
    expect((await post('go', { by: 'boat', to: 'SEA-01' })).error).toBe('no_way')
    expect((await post('go', { by: 'boat', to: 'SEA-09' })).me.coins).toBe(50)
    expect((await post('go', { by: 'bus', to: 'GB-SCT-T2' })).error).toBe('no_way')
    expect((await post('go', { by: 'port', to: 'GB-SCT-T2' })).me.place).toBe('GB-SCT-T2')
    await cheat((save) => save.kit.push('ocean-boat'))
    expect((await post('go', { by: 'boat', to: 'SEA-10' })).me.coins).toBe(50)
  })
})

it('sends the score to Life when the board is opened', async () => {
  await begin()
  await cheat((save) => {
    save.score = 5000
  })
  const { board, scoreId } = await post('board')
  expect(scoreId).toBeTruthy()
  expect(board.you).toMatchObject({ rank: 2, score: 5000 })
  expect((await post('board')).scoreId).toBe(scoreId)
})

it('says whether saves can be read', async () => {
  const health = () => app(new Request('https://game.test/api/health'))
  expect(await (await health()).json()).toEqual({ ok: true })
  store.load = () => Promise.reject(new Error('Down'))
  expect((await health()).status).toBeGreaterThanOrEqual(500)
})

describe('without Life', () => {
  it('plays as a guest, whose key brings them back', async () => {
    const guest = await post('guest', {}, '')
    expect(guest.player.id).toMatch(/^guest-/)
    expect(guest.player.displayName, 'so the page knows to ask').toBe('')
    expect(guest.me).toBeNull()
    await post('start', { town: 'KE-T1' }, guest.session)
    const back = await post('guest', { key: guest.key }, '')
    expect(back.player.id).toBe(guest.player.id)
    expect(back.me.place).toBe('KE-T1')
    // A session isn't a key, a key isn't a session, and a made-up one starts afresh
    expect((await post('guest', { key: guest.session }, '')).player.id).not.toBe(guest.player.id)
    expect((await post('signs', {}, guest.key)).status).toBe(401)
    expect((await post('guest', { key: `guest-${YOU}` }, '')).me).toBeNull()
  })

  it('takes a key the page made, and always finds the same game with it', async () => {
    const key = makeKey()
    const first = await post('session', { provider: 'direct', key }, '')
    expect(first.player).toEqual({ id: await idOf(key), displayName: '' })
    expect(first.key).toBe(key)
    await post('start', { town: 'KE-T1' }, first.session)
    const typed = key.toLowerCase().replaceAll('-', ' ')
    expect((await post('session', { provider: 'direct', key: typed }, '')).me.place).toBe('KE-T1')
    // Knowing someone's id isn't enough
    const { id } = first.player
    expect((await post('session', { provider: 'direct', key: id }, '')).me).toBeNull()
  })

  it('still takes the keys that were sealed notes, and keeps whose they are', async () => {
    const sealer = createSealer(SETTINGS.SESSION_SECRET)
    const old = await sealer.seal('guest', 'guest-from-before', now + 1000)
    const back = await post('session', { provider: 'direct', key: old }, '')
    expect(back.player.id).toBe('guest-from-before')
    expect(await sealer.open('guest', back.key, now + 1000)).toBe('guest-from-before')
  })

  it('knows no other way in', async () => {
    for (const provider of ['made-up', 'constructor', 1, null])
      expect((await post('session', { provider }, '')).status).toBe(400)
  })

  it('never reaches Life', async () => {
    const { session: mine } = await post('guest', {}, '')
    await post('start', { town: 'KE-T1' }, mine)
    expect(await post('board', {}, mine)).toMatchObject({ status: 403, error: 'no_board' })
  })
})

describe('leads', () => {
  it('begins with a first picture, then offers a choice', async () => {
    const me = await begin()
    expect(me.quest.now?.theme).toBe('opening')
    expect((await post('lead')).status).toBe(400)
    const spot = spotsAt('GB-ENG-T1').spots[0] as Spot
    now += 60_000
    const { photo, animal } = await shoot(spot)
    expect(animal.seen).toBe('walk')
    expect(photo.news.map((each: { kind: string }) => each.kind)).toContain('step')
    await post('sell')
    expect((await post('go', { by: 'walk', to: 'GB-ENG-07' })).me.quest.now?.step).toBe(3)
    now += 60_000
    const done = (await shoot(spotsAt('GB-ENG-07').spots[0] as Spot)).photo
    expect(done.me.quest.done).toBe(1)
    const { offers } = done.me.quest
    expect(offers).toHaveLength(3)
    expect((await post('lead', { follow: 'made-up' })).status).toBe(400)
    const other = await post('lead')
    expect(other.me.quest.offers).not.toEqual(offers)
    const followed = await post('lead', { follow: other.me.quest.offers[0]?.id })
    expect(followed.me.quest.now?.title).toBe(other.me.quest.offers[0]?.title)
  })

  it('pays the fare once, and puts the animal where it said', async () => {
    await begin()
    await cheat((save) => {
      const target = 'plains-zebra'
      save.coins = 0
      save.quest.now = undefined
      save.quest.offers = [
        {
          id: 'x',
          theme: 'abroad',
          title: 'x',
          story: '',
          step: 0,
          pay: 200,
          passport: true,
          tickets: ['GB-ENG-T1>KE-T1'],
          steps: [{ rule: `photo id=${target} at=KE-15`, words: '', place: 'KE-15', target }],
        },
      ]
    })
    await post('lead', { follow: 'x' })
    expect((await post('go', { by: 'flight', to: 'KE-T1' })).me.quest.tickets).toEqual([])
    expect((await post('go', { by: 'flight', to: 'GB-ENG-T1' })).error).toBe('not_enough')
    await cheat((save) => {
      save.place = 'KE-15'
      save.spot = [0, 0, 0]
    })
    const { lead } = await post('signs')
    const { photo, animal } = await shoot(
      spotsAt('KE-15').spots.find(({ i }) => i === lead) as Spot,
    )
    expect(animal.id).toBe('plains-zebra')
    expect(photo.me.quest).toMatchObject({ done: 1 })
    expect(photo.me.quest.log[0]?.title).toBe('x')
  })
})

it('brings an older save up to date', async () => {
  await begin()
  await cheat((save) => {
    save.kit.push('binoculars', 'camouflage')
    save.looks = { ...save.looks, face: 'beard' }
    for (const each of ['slots', 'off', 'taken', 'quest'] as const)
      delete (save as Partial<typeof save>)[each]
    save.best = { 'red-fox': { points: 1, stars: 1, times: 1, n: 1 } }
  })
  const { me } = await post('signs')
  expect(me.slots.slice(0, 3)).toEqual(['first-camera', 'binoculars', ''])
  expect(me.looks).toMatchObject({ face: 'beard', coat: 'camouflage-jacket' })
  expect(me.quest.offers.length).toBeGreaterThan(1)
})

it('only puts things they own in slots', async () => {
  const me = await begin()
  const swap = ['', 'first-camera', ...me.slots.slice(2)]
  expect((await post('use', { slots: swap })).me.slots).toEqual(swap)
  for (const slots of [
    ['first-camera'],
    ['binoculars', ...swap.slice(1)],
    Array(8).fill('first-camera'),
  ])
    expect((await post('use', { slots })).status).toBe(400)
  expect((await post('use', { off: ['red-torch', 'x'] })).me.off).toEqual(['red-torch'])
})
