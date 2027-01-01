import { beforeEach, describe, expect, it } from 'vitest'
import { middleOf, poseOf } from '../play/catch'
import { looksFrom, piecesIn } from '../play/clothes'
import { guideTo, landAt, whereIs } from '../play/data'
import { timesFor, wantsAt } from '../play/desk'
import { boxAt, membersOf } from '../play/meet'
import { createPlay, type Me } from '../play/play'
import { Refusal } from '../play/refusal.ts'
import { type Save, worthOf } from '../play/save'
import { isSong, type Spot, spotsOn } from '../play/spots'
import { gameData, readSeeds } from '../seeds/read'
import type { AnimalSeed } from '../seeds/types'
import { type Disk, memoryDisk } from './disk.ts'
import { createSaves } from './saves.ts'

const YOU = 'guest-you'
const data = gameData(readSeeds())
const guide = guideTo(data)
const play = createPlay(data)
let disk: Disk
let saves: ReturnType<typeof createSaves>
let now: number

// biome-ignore lint/suspicious/noExplicitAny: tests look at whatever comes back
type Answer = { status: number; error?: string; me: Me; [name: string]: any }

/** Do something, and say what came of it, whether or not it could happen. */
const post = async (name: string, body: Record<string, unknown> = {}): Promise<Answer> => {
  try {
    const answer =
      name === 'start'
        ? await saves.begin(YOU, body)
        : name === 'photos'
          ? await saves.photos(YOU, body)
          : await saves.act(YOU, name, body)
    return { status: 200, ...answer } as Answer
  } catch (error) {
    if (!(error instanceof Refusal)) throw error
    return { status: error.status, error: error.code } as Answer
  }
}

type Kept = { version: number; save: Save }
const kept = async () => (await disk.get<Kept>(`save/${YOU}`)) as Kept
/** Change the save as nobody playing could. */
async function cheat(change: (save: Save) => void) {
  const { save, ...rest } = await kept()
  change(save)
  await disk.write({ [`save/${YOU}`]: { ...rest, save } })
}

beforeEach(() => {
  disk = memoryDisk()
  now = Date.UTC(2026, 5, 1, 12)
  saves = createSaves(disk, play, 'a-release', () => now)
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

describe('starting', () => {
  it('needs an open town, and only happens once', async () => {
    expect((await post('signs')).error).toBe('no_save')
    expect((await post('start', { town: 'FR-T1' })).status).toBe(400)
    const me = await begin()
    expect(me).toMatchObject({
      coins: 100,
      place: 'GB-ENG-T1',
      kit: ['first-camera', 'glasses', 'hillwalker'],
    })
    expect(me.looks.hair).toBe('curly')
    expect((await post('start', { town: 'KE-T1' })).error).toBe('have_save')
    expect((await saves.load(YOU))?.me.place).toBe('GB-ENG-T1')
  })

  it('only takes looks that exist', () => {
    const looks = looksFrom(
      { hair: '<b>', skin: 'tone-5', extra: 'x', face: 'beard nose freckles' },
      [],
    )
    expect(looks).toMatchObject({ hair: 'short', skin: 'tone-5', face: 'freckles beard' })
    const coat = { coat: 'camouflage-jacket' }
    expect(looksFrom(coat, []).coat).toBe('none')
    expect(looksFrom(coat, piecesIn(coat))).toMatchObject(coat)
    expect(looks).not.toHaveProperty('extra')
  })

  it('can delete everything', async () => {
    await begin()
    await saves.remove(YOU)
    expect((await post('signs')).error).toBe('no_save')
    expect(await disk.list('', '\uffff')).toEqual([])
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
    expect(
      (
        await post('photo', {
          ...shot,
          notes: ['made.up', 5, { spot: 0, at: now + 60_000, waited: 0 }],
        })
      ).photo,
    ).toBeNull()
    // A note from this map is no use on another
    await post('go', { by: 'walk', to: 'GB-ENG-10' })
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

    // A small animal isn't seen from as far off as a big one, so asking isn't the same as seeing
    const small = near.find(({ animal }) => (guide.animals.get(animal)?.cm ?? 999) < 70)
    const at = spots.find(({ i }) => i === small?.spot)
    if (!small || !at) throw new Error('Nothing small near here')
    for (const [away, met] of [
      [300, []],
      [90, [small.animal]],
    ] as const) {
      now += 60_000
      await cheat((save) => {
        save.met = []
      })
      const seen = await post('find', { spot: at.i, x: at.x - away, y: at.y })
      expect(seen).toMatchObject({ animal: small.animal, me: { met } })
      // And only asking leaves nothing new to back up
      if (!met.length) expect(seen.me.spot).toEqual(all.me.spot)
    }
  })

  it('says which bird is singing, without changing the save', async () => {
    const { spots } = spotsAt('GB-ENG-07')
    const { spots: busy } = await post('signs')
    const busyOne = (song: boolean) =>
      spots.find(({ i, kind }) => busy.includes(i) && isSong(kind) === song) as Spot
    const bird = busyOne(true)
    const before = JSON.stringify(await kept())
    const heard = await post('hear', { spot: bird.i })
    expect(heard.me.met).toEqual([])
    expect((await post('hear', { spot: busyOne(false).i })).error).toBe('nothing_there')
    expect((await post('hear', { spot: 9999 })).error).toBe('nothing_there')
    expect(JSON.stringify(await kept())).toBe(before)
    await cheat((save) => {
      save.kit.push('binoculars')
    })
    now += 60_000
    const found = await post('find', { spot: bird.i, x: bird.x, y: bird.y })
    expect(found.animal).toBe(heard.animal)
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
    const waited = (await kept()).save.waited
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

it('remembers what they’ve seen until they photograph it', async () => {
  const me = await begin()
  expect(me.met).toEqual([])
  await post('go', { by: 'walk', to: 'GB-ENG-07' })
  const { found, photo } = await shoot(spotsAt('GB-ENG-07').spots[0] as Spot)
  expect(found.me.met).toEqual([found.animal])
  expect(photo.me.met).toEqual([])
})

describe('fishing', () => {
  const at07 = ({ i, x, y }: Spot) => ({ spot: i, x: x + 40, y })
  /** Somewhere with fish in it now */
  const rising = async () => {
    const { spots } = await post('signs')
    return spotsAt('GB-ENG-07').spots.find(
      ({ i, kind }) => kind === 'river' && spots.includes(i),
    ) as Spot
  }
  /** Cast until something's hooked */
  const hook = async (spot?: Spot) => {
    for (let n = 0; n < 40; n++) {
      now += 1000
      const cast = await post('cast', at07(spot ?? (await rising())))
      expect(cast.error).toBeUndefined()
      if (cast.hooked) return cast
      now += cast.wait
      expect((await post('land', { note: cast.note })).error).toBe('got_away')
    }
    throw new Error('Nothing bit')
  }
  const fishing = async () => {
    await begin()
    await post('go', { by: 'walk', to: 'GB-ENG-07' })
    await cheat((save) => save.kit.push('first-rod'))
    now += 60_000
  }

  it('takes patience: some casts catch nothing, and no two take as long', async () => {
    await fishing()
    const casts: Answer[] = []
    for (let n = 0; n < 60; n++) {
      now += 1000
      casts.push(await post('cast', at07(await rising())))
    }
    const caught = casts.filter(({ hooked }) => hooked).length
    expect(caught).toBeGreaterThan(20)
    expect(caught).toBeLessThan(55)
    for (const { wait } of casts) {
      expect(wait).toBeGreaterThanOrEqual(5000)
      expect(wait).toBeLessThan(52_000)
    }
    expect(new Set(casts.map(({ wait }) => wait)).size).toBeGreaterThan(50)
  })

  it('runs out of fish at a spot, and they come back much later', async () => {
    await fishing()
    // Early in a stay, so that they don't move on by themselves meanwhile
    now = Math.ceil(now / 360_000) * 360_000
    const spot = await rising()
    let many = 0
    for (let last = false; !last; many++) {
      const cast = await hook(spot)
      now += cast.wait
      const landed = await post('land', { note: cast.note })
      expect(landed.error).toBeUndefined()
      last = landed.last
    }
    expect(many).toBeGreaterThan(1)
    expect(many).toBeLessThan(5)
    now += 1000
    expect((await post('cast', at07(spot))).error).toBe('no_fish')
    // Waiting in the game doesn't bring them back, and nor does a while
    await post('wait', { hours: 24 })
    const back = async (minutes: number) => {
      for (const until = now + minutes * 60_000; now < until; now += 360_000)
        if ((await post('signs')).spots.includes(spot.i)) return true
      return false
    }
    expect(await back(40)).toBe(false)
    expect(await back(240)).toBe(true)
  })

  it('moves the fish about, and there are always some', async () => {
    await fishing()
    const { spots } = spotsAt('GB-ENG-07')
    const seen = new Set<string>()
    for (let n = 0; n < 8; n++, now += 360_000) {
      const { spots: busy } = await post('signs')
      const fish = spots.filter(({ i, kind }) => kind === 'river' && busy.includes(i))
      expect(fish.length).toBeGreaterThan(1)
      seen.add(fish.map(({ i }) => i).join())
    }
    expect(seen.size).toBeGreaterThan(4)
  })

  it('needs a rod, then decides the fish at the cast', async () => {
    await begin()
    await post('go', { by: 'walk', to: 'GB-ENG-07' })
    now += 60_000
    const at = at07(await rising())
    expect((await post('cast', at)).error).toBe('needs_rod')
    await cheat((save) => save.kit.push('first-rod'))
    const cast = await hook()
    expect((await post('land', { note: cast.note })).error).toBe('too_soon')
    now += cast.wait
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
    expect(back.me).toMatchObject({
      coins: 650,
      lens: '',
      kit: ['first-camera', 'glasses', 'hillwalker'],
    })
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
    expect((await kept()).save.coins).toBe(0)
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

it('finds the photos taken in one place', async () => {
  const photo = (n: number, map: string) => ({ n, map })
  const shelf = (n: number) => `photo/${YOU}/${String(n).padStart(9, '0')}`
  await disk.write({
    [shelf(1)]: photo(1, 'GB-ENG-07'),
    [shelf(2)]: photo(2, 'GB-ENG-T1'),
    [shelf(3)]: photo(3, 'GB-ENG-07'),
    [`photo/someone-else/${'4'.padStart(9, '0')}`]: photo(4, 'GB-ENG-07'),
  })
  expect((await saves.photosOn(YOU, 'GB-ENG-07')).map(({ n }) => n)).toEqual([1, 3])
})
