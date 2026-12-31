import type { Sealer } from '@life-games/life/seal'
import { seasonOf } from '../art/palette.ts'
import { CHOICES, isMany } from '../art/person.ts'
import { frameFor, isCloseUp, widthAt, zoomOf } from '../play/camera.ts'
import { awayFrom, judgeCatch, poseOf } from '../play/catch.ts'
import { type GameData, guideTo, landAt, type Where, whereIs } from '../play/data.ts'
import { timesFor, wantsAt } from '../play/desk.ts'
import { isBusy, livesAt, membersOf, pickOne, STAY, tierOf, whenAt } from '../play/meet.ts'
import { advance, follow, type Happened, leadsFor, lureOf, opening } from '../play/quests.ts'
import {
  againOf,
  award,
  dayOf,
  type Facts,
  fitsSlot,
  type Looks,
  migrate,
  type News,
  newSave,
  type Photo,
  pay,
  type Rules,
  record,
  type Save,
  SLOTS,
  SWITCHED,
  worthOf,
} from '../play/save.ts'
import { bonusOf, judge } from '../play/score.ts'
import { isSong, isWater, type Spot, type SpotKind, spotsOn } from '../play/spots.ts'
import { travelled } from '../play/trips.ts'
import type { Leg } from '../play/ways.ts'
import type { AnimalSeed } from '../seeds/types.ts'
import { momentAt } from '../world/clock.ts'
import type { Land } from '../world/land.ts'
import { Refusal } from './refusal.ts'

/** What one request can see and change. The save is only kept if nothing goes wrong. */
export type Turn = {
  player: string
  save: Save
  body: Record<string, unknown>
  now: number
  /** Photos to put in the album once the save is kept */
  photos: Photo[]
}

/** What the page is told about a save. The points of photos on film stay secret. */
export type Me = Omit<Save, 'film' | 'taken'> & {
  film: { left: number; rolls: number; shots: number }
}

/** The faster of running and cycling, in units a second, with some to spare */
const FASTEST = 680
/** How long they have for photos of something, once it's due to move on */
const NOTE_LASTS = 5 * 60_000
/** How close a spot has to be before they're told what's there */
const REACH = 520
/** How far round them they're told about at the same time. Running there takes a second or two */
const AREA = 1000
/** How long they can go on taking photos of one fish */
const CATCH_LASTS = 30 * 60_000

type Found = { spot: Pick<Spot, 'kind' | 'x' | 'y' | 'i'>; animal: string; seed: number }
/** The hour a new player's first day begins */
const MORNING = 9
/** How long the animals nearest the start are, at least, in centimetres */
const FIRST_FIND = 28

type FoundNote = Found & { player: string; place: string }
/** A fish that's been landed, and whoever's holding it */
type CatchNote = Omit<FishNote, 'at'> & { at: [x: number, y: number] }
type FishNote = {
  player: string
  place: string
  animal: string
  cm: number
  cast: number
  at: number
}

export type Playing = ReturnType<typeof createPlay>

/** Every rule that the server has the last word on. */
export function createPlay(data: GameData, sealer: Sealer, secret: string) {
  const guide = guideTo(data)
  const { world } = guide
  const rules: Rules = {
    jobs: world.jobs,
    achievements: world.achievements,
    animals: guide.animals,
  }

  // Maps take a moment to grow, so keep the ones used last
  const grown = new Map<string, { land: Land; spots: Spot[] }>()
  function placeOf(id: string): { where: Where; land: Land; spots: Spot[] } {
    const where = whereIs(guide, id)
    if (!where) throw new Refusal(400, 'no_such_place')
    let kept = grown.get(id)
    if (!kept) {
      const land = landAt(guide, where)
      kept = { land, spots: spotsOn(where, land) }
      grown.set(id, kept)
      for (const old of grown.keys()) {
        if (grown.size <= 8) break
        grown.delete(old)
      }
    }
    return { where, ...kept }
  }

  // Which kinds of spot each map has. It's little enough to keep them all
  const kinds = new Map<string, Set<SpotKind>>()
  function kindsOn(id: string): Set<SpotKind> {
    let kept = kinds.get(id)
    if (!kept) {
      kept = new Set(placeOf(id).spots.map(({ kind }) => kind))
      kinds.set(id, kept)
    }
    return kept
  }
  const asking = (save: Save, player: string) => ({ guide, save, player, kindsOn })
  const happened = ({ save, player, now }: Turn, what: Happened = {}) =>
    advance(asking(save, player), what, now)

  /** Chance that nobody outside the server can work out */
  const key = crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(`animals\0${secret}`),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  async function chance(...parts: (string | number)[]): Promise<Uint32Array> {
    const text = new TextEncoder().encode(parts.join('|'))
    return new Uint32Array(await crypto.subtle.sign('HMAC', await key, text))
  }

  const momentOf = (now: number, { waited }: Save, { at }: Where) =>
    momentAt(now, waited, world.minutesPerGameDay, at)

  /** What changes the animals: this many real minutes, however long anyone waits */
  const stay = (world.minutesPerGameDay * 60_000 * STAY) / 24

  const movesOn = (now: number) => (Math.floor(now / stay) + 1) * stay

  /** What's at a spot now, if there's anything */
  async function whatsAt(turn: Turn, where: Where, spot: Spot): Promise<Found | undefined> {
    const { save, now } = turn
    const luck = await chance('spot', where.id, Math.floor(now / stay), spot.i)
    const moment = momentOf(now, save, where)
    const lure = lureOf(guide, save, placeOf(where.id).spots)
    if (lure?.spot === spot.i) {
      // What they've been told about is there for them, whenever it's awake
      const { active, id } = lure.animal
      const when = whenAt(moment, where.at)
      if (!active.length || active.some((each) => each === 'any' || each === when))
        return { spot, animal: id, seed: (luck[3] ?? 0) >>> 1 }
    }
    // Something is always near where people arrive
    if (spot.i > 0 && !isBusy(luck[0] ?? 0, spot.kind)) return
    const animals = livesAt(
      guide.animalsIn(guide.placeOf(where.id)),
      where,
      spot.kind,
      whenAt(moment, where.at),
      moment.day,
    )
    // And it needs nothing but a first camera, so nobody's first find is a snail or a warbler
    const easy = spot.i === 0 ? animals.filter(({ seen }) => seen === 'walk') : []
    const big = easy.filter(({ cm }) => cm >= FIRST_FIND)
    const pick = big.length ? big : animals
    const animal = pickOne(pick, tierOf((luck[1] ?? 0) % 10_000), luck[2] ?? 0)
    return animal && { spot, animal: animal.id, seed: (luck[3] ?? 0) >>> 1 }
  }

  /** Where they say they are, if they could have got there since we last knew. */
  function standAt({ save, body, now }: Turn): { x: number; y: number } {
    const [x, y] = [numberIn(body.x, -50, 9000), numberIn(body.y, -50, 9000)]
    const [oldX, oldY, at] = save.spot
    const could = ((now - at) / 1000) * FASTEST + 500
    if (Math.hypot(x - oldX, y - oldY) > could) throw new Refusal(400, 'too_fast')
    save.spot = [Math.round(x), Math.round(y), now]
    return { x, y }
  }

  function spotFor(turn: Turn, reach: number) {
    const here = placeOf(turn.save.place)
    const me = standAt(turn)
    const spot = here.spots.find(({ i }) => i === turn.body.spot)
    if (!spot) throw new Refusal(400, 'bad_request')
    if (Math.hypot(spot.x - me.x, spot.y - me.y) > reach) throw new Refusal(400, 'too_far')
    return { ...here, spot, me }
  }

  const animalOf = (id: string): AnimalSeed => {
    const animal = guide.animals.get(id)
    if (!animal) throw new Refusal(400, 'bad_request')
    return animal
  }

  const inTown = ({ save }: Turn) => {
    if (!guide.towns.has(save.place)) throw new Refusal(400, 'not_in_town')
  }

  const meet = (save: Save, id: string) => {
    if (!save.best[id] && !save.met.includes(id)) save.met.push(id)
  }

  function arrive(save: Save, to: string, by: Leg['by']) {
    save.place = to
    save.spot = [0, 0, 0]
    if (guide.towns.has(to) || guide.seas.has(to)) travelled(save.trips, to, by)
    if (guide.towns.has(to)) {
      if (!save.towns.includes(to)) save.towns.push(to)
    } else if (!guide.seas.has(to) && !save.maps.includes(to)) save.maps.push(to)
    const country = guide.placeOf(to)
    if (!save.stamps.includes(country)) save.stamps.push(country)
  }

  /** Which spots on this map have something in them. It doesn't say what. */
  async function signsFor(turn: Turn) {
    const { where, spots } = placeOf(turn.save.place)
    const found = await Promise.all(spots.map((spot) => whatsAt(turn, where, spot)))
    return {
      place: where.id,
      spots: found.flatMap((each) => (each ? [each.spot.i] : [])),
      // Water always might have fish in it
      until: movesOn(turn.now),
      // Where the animal their lead is about should be
      lead: lureOf(guide, turn.save, spots)?.spot,
    }
  }

  /** What was found, with a note that only they can use to photograph it */
  const tellOf = async ({ player, now }: Turn, place: string, found: Found) => ({
    note: await sealer.seal(
      'found',
      { ...found, player, place } satisfies FoundNote,
      movesOn(now) + NOTE_LASTS,
    ),
    spot: found.spot.i,
    animal: found.animal,
    seed: found.seed,
  })

  const actions = {
    signs: signsFor,

    /**
     * Come close enough to a spot to see what's there. It says what's at the others in the area
     * too, so that the page needn't ask again for each of them.
     */
    async find(turn: Turn) {
      const { save } = turn
      const { where, spot, spots, me } = spotFor(turn, REACH)
      if (isSong(spot.kind) && !save.kit.includes('binoculars'))
        throw new Refusal(400, 'needs_binoculars')
      const found = await whatsAt(turn, where, spot)
      if (!found) throw new Refusal(404, 'nothing_there')
      if (animalOf(found.animal).seen === 'rod') throw new Refusal(400, 'needs_rod')
      meet(save, found.animal)
      const birds = save.kit.includes('binoculars')
      const others = spots.filter(
        ({ i, kind, x, y }) =>
          i !== spot.i &&
          (birds || !isSong(kind)) &&
          !isWater(kind) &&
          Math.hypot(x - me.x, y - me.y) <= AREA,
      )
      const near = (await Promise.all(others.map((each) => whatsAt(turn, where, each)))).filter(
        (each): each is Found => !!each && animalOf(each.animal).seen !== 'rod',
      )
      return {
        ...(await tellOf(turn, where.id, found)),
        near: await Promise.all(near.map((each) => tellOf(turn, where.id, each))),
      }
    },

    /** They've reached an animal that they already knew was there, and never saw before. */
    async meet({ save, body, now, player }: Turn) {
      const note = await sealer.open<FoundNote>('found', String(body.note), now)
      if (!note || note.player !== player) throw new Refusal(400, 'bad_request')
      meet(save, note.animal)
      return {}
    },

    async photo(turn: Turn) {
      const { save, body, now, player } = turn
      if (now - save.last < 900) throw new Refusal(429, 'too_soon')
      const { where, land } = placeOf(save.place)
      const me = standAt(turn)
      const camera = guide.kit.get(save.camera)
      const film = save.camera === 'film-camera'
      if (film && !save.film.left) {
        if (!save.film.rolls) throw new Refusal(400, 'no_film')
        if (save.film.shots.length) throw new Refusal(400, 'roll_finished')
        save.film.rolls--
        save.film.left = guide.kit.get('film-roll')?.strength ?? 24
      }

      const held =
        typeof body.catch === 'string' && (await sealer.open<CatchNote>('catch', body.catch, now))
      if (body.catch && !(held && held.player === player && held.place === where.id))
        throw new Refusal(400, 'got_away')
      const fish = held ? animalOf(held.animal) : undefined
      const pose = held && fish ? poseOf(fish, held.cm, ...held.at) : undefined

      const notes = !held && Array.isArray(body.notes) ? body.notes.slice(0, 8) : []
      const found = new Map<number, Found>()
      for (const sealed of notes) {
        const note =
          typeof sealed === 'string' && (await sealer.open<FoundNote>('found', sealed, now))
        if (note && note.player === player && note.place === where.id) found.set(note.spot.i, note)
      }
      const subjects = [...found.values()].map(({ animal, spot, seed }) => ({
        spot,
        seed,
        tag: `${spot.i}.${seed}`,
        animal: animalOf(animal),
        members: membersOf(animalOf(animal), spot, seed, land),
      }))

      // The lens can't do more than it can, however close they say they are
      const [short, long] = zoomOf(guide.kit, camera?.id ?? '', save.lens)
      const mm = numberIn(body.mm, short, long)
      const nearest = Math.min(
        1000,
        ...subjects.flatMap(({ members }) =>
          members.map((each) => Math.hypot(each.x - me.x, each.y - me.y)),
        ),
      )
      const away = pose
        ? awayFrom(pose)
        : Math.max(numberIn(body.away, 0, 1200), subjects.length ? nearest - 40 : 0)
      const portrait = body.portrait === true
      const frame = {
        x: numberIn(body.cx, -500, 9000),
        y: numberIn(body.cy, -500, 9000),
        ...frameFor(widthAt(away, mm, isCloseUp(save.lens)), portrait),
      }
      if (Math.hypot(frame.x - me.x, frame.y - me.y) > 900) throw new Refusal(400, 'too_far')

      save.last = now
      if (film) save.film.left--
      const seen =
        held && fish && pose
          ? judgeCatch(frame, pose, fish, held.cm)
          : judge(frame, subjects, land, me)
      if (!seen.length) return { photo: null, film, left: save.film.left, news: [] }

      const moment = momentOf(now, save, where)
      const sum = seen.reduce((total, each) => total + each.points, 0)
      const points = Math.round(sum * (1 + bonusOf(seen.length, film)))
      // The same animals again count once, at their best
      const who = `${where.id}:${
        held
          ? `fish.${held.cast}`
          : seen
              .flatMap((each) => each.who ?? [])
              .sort()
              .join()
      }`
      const again = againOf(save, who, points)
      if (again === 'same' && !film) return { photo: null, again, film, left: 0, news: [] }
      const photo: Photo = {
        n: ++save.counts.photos,
        at: now,
        map: where.id,
        day: moment.day,
        hour: Math.round(moment.hour * 100) / 100,
        x: Math.round(frame.x * 10) / 10,
        y: Math.round(frame.y * 10) / 10,
        w: Math.round(frame.w * 10) / 10,
        ...(portrait ? { portrait } : {}),
        from: [Math.round(me.x), Math.round(me.y)],
        camera: save.camera,
        film,
        who,
        seen: seen.map(({ who: _, ...each }) => {
          const from = subjects.find(({ animal }) => animal.id === each.id)
          return {
            ...each,
            seed: from?.seed ?? 0,
            spot: held
              ? ['held', ...held.at]
              : [from?.spot.kind ?? '', from?.spot.x ?? 0, from?.spot.y ?? 0],
          }
        }),
        points,
        ...(held ? { fish: { cm: held.cm, looks: save.looks, at: held.at } } : {}),
      }
      if (film) {
        save.film.shots.push(photo)
        return { photo: null, caught: seen.length, film, left: save.film.left, news: [] }
      }
      turn.photos.push(photo)
      const isNew = seen.filter(({ id }) => !save.best[id]).map(({ id }) => id)
      const facts = factsOf(photo, save)
      const news = [
        ...record(save, photo, facts, rules),
        ...happened(turn, { photo: facts }),
        ...award(save, rules, now),
      ]
      return { photo, isNew, again, film, left: 0, news }
    },

    /** Put a line in the water. What's going to bite is settled now, and kept secret. It's always one their rod can land. */
    async cast(turn: Turn) {
      const { save, player, now } = turn
      if (now - save.last < 900) throw new Refusal(429, 'too_soon')
      const rod = Math.max(0, ...save.kit.map((id) => rodOf(id)))
      if (!rod) throw new Refusal(400, 'needs_rod')
      const { where, spot } = spotFor(turn, 230)
      if (!['river', 'surf', 'shoal'].includes(spot.kind)) throw new Refusal(400, 'bad_request')
      save.last = now
      save.counts.casts++
      const luck = await chance('cast', player, save.counts.casts, Math.floor(now / 1000))
      const moment = momentOf(now, save, where)
      const any = pickOne(
        livesAt(
          guide.animalsIn(guide.placeOf(where.id)),
          where,
          spot.kind,
          whenAt(moment, where.at),
          moment.day,
        ).filter(({ fight }) => fight <= rod),
        tierOf((luck[1] ?? 0) % 10_000),
        luck[2] ?? 0,
      )
      // The one they're after takes the bait about half the time, wherever it lives on the map
      const wanted = lureOf(guide, save, [spot])?.animal
      const fish = wanted && wanted.fight <= rod && (luck[7] ?? 0) % 100 < 45 ? wanted : any
      if (!fish) throw new Refusal(404, 'nothing_there')
      // Most are ordinary, and a few are huge
      const size = 55 + ((luck[3] ?? 0) % 46) + ((luck[4] ?? 0) % 7 ? 0 : (luck[5] ?? 0) % 35)
      const cm = Math.max(3, Math.round((fish.cm * size) / 100))
      const note: FishNote = {
        player,
        place: where.id,
        animal: fish.id,
        cm,
        cast: save.counts.casts,
        at: now,
      }
      const wait = 1600 + ((luck[6] ?? 0) % 2800)
      return {
        note: await sealer.seal('fish', note, now + NOTE_LASTS),
        bite: save.kit.includes('lures') ? wait / 2 : wait,
      }
    },

    /** Lift the fish out. It's theirs to hold up, and what it earns depends on the photo. */
    async land(turn: Turn) {
      const { save, body, now, player } = turn
      const note = await sealer.open<FishNote>('fish', String(body.note), now)
      if (!note || note.player !== player || note.place !== save.place)
        throw new Refusal(400, 'bad_request')
      // Each cast lands one fish at most, and not before it could have been reeled in
      if (note.cast !== save.counts.casts) throw new Refusal(400, 'got_away')
      if (now - note.at < 700) throw new Refusal(429, 'too_soon')
      const fish = animalOf(note.animal)
      if (fish.fight > Math.max(0, ...save.kit.map((id) => rodOf(id))))
        throw new Refusal(400, 'got_away')
      save.counts.casts++
      const held: CatchNote = { ...note, at: [save.spot[0], save.spot[1]] }
      meet(save, fish.id)
      return {
        note: await sealer.seal('catch', held, now + CATCH_LASTS),
        animal: fish.id,
        cm: note.cm,
        at: held.at,
      }
    },

    async wait(turn: Turn) {
      const { save, body, now } = turn
      const hours = numberIn(body.hours, 0.25, 24)
      save.waited = Math.round((save.waited + hours) * 100) / 100
      save.counts.hours = Math.round((save.counts.hours + hours) * 100) / 100
      return { news: award(save, rules, now), signs: await signsFor(turn) }
    },

    async buy(turn: Turn) {
      const { save, body, now } = turn
      inTown(turn)
      const item = guide.kit.get(String(body.id))
      if (!item?.price) throw new Refusal(400, 'bad_request')
      if (item.shop === 'harbour' && !guide.seasFrom(save.place).length)
        throw new Refusal(400, 'no_harbour')
      if (item.kind !== 'film' && save.kit.includes(item.id)) throw new Refusal(400, 'have_it')
      if (item.kind === 'film' && save.film.rolls >= 20) throw new Refusal(400, 'have_it')
      if (save.coins < item.price) throw new Refusal(400, 'not_enough')
      save.coins -= item.price
      save.receipt.push(item.id)
      if (item.kind === 'film') save.film.rolls++
      else save.kit.push(item.id)
      const free = save.slots.indexOf('')
      if (fitsSlot(item) && free >= 0 && !save.slots.includes(item.id)) save.slots[free] = item.id
      if (item.kind === 'camera') save.camera = item.id
      if (item.id === 'film-camera') save.film.rolls++
      if (item.kind === 'lens') save.lens = item.id
      return { news: award(save, rules, now) }
    },

    /** Anything can go back until they leave the shop. */
    async refund({ save, body }: Turn) {
      const item = guide.kit.get(String(body.id))
      const at = save.receipt.lastIndexOf(item?.id ?? '')
      if (!item || at < 0) throw new Refusal(400, 'too_late')
      // The roll that came with the camera goes back too
      const rolls = item.kind === 'film' || item.id === 'film-camera' ? 1 : 0
      if (save.film.rolls < rolls) throw new Refusal(400, 'too_late')
      save.film.rolls -= rolls
      save.receipt.splice(at, 1)
      save.coins += item.price
      if (item.kind !== 'film') {
        save.kit = save.kit.filter((id) => id !== item.id)
        save.slots = save.slots.map((id) => (id === item.id ? '' : id))
        save.looks = looksFrom(save.looks, save.kit)
      }
      if (save.camera === item.id) save.camera = 'first-camera'
      if (save.lens === item.id) save.lens = ''
      return {}
    },

    async use({ save, body }: Turn) {
      const { camera, lens, slots, off } = body
      const has = (id: unknown, kind: string): id is string =>
        typeof id === 'string' && save.kit.includes(id) && guide.kit.get(id)?.kind === kind
      if (camera !== undefined) {
        if (!has(camera, 'camera')) throw new Refusal(400, 'bad_request')
        save.camera = camera
      }
      if (lens !== undefined) {
        if (lens !== '' && !has(lens, 'lens')) throw new Refusal(400, 'bad_request')
        save.lens = lens
      }
      if (slots !== undefined) {
        const list = Array.isArray(slots) ? slots : []
        const fits = (id: unknown) => {
          const item = guide.kit.get(String(id))
          return id === '' || (item && fitsSlot(item) && save.kit.includes(item.id))
        }
        const own = list.filter(Boolean)
        if (list.length !== SLOTS || !list.every(fits) || new Set(own).size !== own.length)
          throw new Refusal(400, 'bad_request')
        save.slots = list
      }
      if (off !== undefined)
        save.off = SWITCHED.filter((id) => Array.isArray(off) && off.includes(id))
      return {}
    },

    /** Sell one photo, or every one that hasn't been sold. They all stay in the album. */
    async sell(turn: Turn) {
      const { save, now, body } = turn
      inTown(turn)
      const place = guide.placeOf(save.place)
      const wants = wantsAt(now, guide.world.minutesPerGameDay, place, guide.animalsIn(place))
      const unsold = save.unsold.filter(({ n }) => body.n === undefined || n === body.n)
      if (!unsold.length) throw new Refusal(400, 'nothing_to_sell')
      // The list may have changed while they were looking at the prices
      if (body.list !== undefined && body.list !== wants.list) throw new Refusal(409, 'new_list')
      const { total, sold } = worthOf({ unsold, today: save.today }, (id) =>
        timesFor(wants, guide.animals.get(id)),
      )
      const photos = unsold.length
      pay(save, total)
      save.today.sold = sold
      save.unsold = save.unsold.filter((each) => !unsold.includes(each))
      return {
        total,
        photos,
        news: [...happened(turn, { sold: true }), ...award(save, rules, now)],
      }
    },

    async develop(turn: Turn) {
      const { save, now } = turn
      inTown(turn)
      if (!save.film.shots.length) throw new Refusal(400, 'nothing_to_develop')
      const { shots } = save.film
      save.film.shots = []
      save.film.left = 0
      save.counts.rolls++
      const news: News[] = []
      for (const photo of shots) {
        const facts = factsOf(photo, save)
        news.push(...record(save, photo, facts, rules), ...happened(turn, { photo: facts }))
      }
      turn.photos.push(...shots)
      return { developed: shots, news: [...news, ...award(save, rules, now)] }
    },

    /** Go somewhere else, by whatever way there is. */
    async go(turn: Turn) {
      const { save, body, now } = turn
      const { place } = save
      const to = String(body.to)
      const there = whereIs(guide, to)
      if (!there || to === place) throw new Refusal(400, 'no_such_place')
      const here = guide.towns.get(place)
      const town = guide.towns.get(to)
      const sea = guide.seas.get(to)
      let price = 0
      switch (body.by) {
        case 'walk': {
          const next = guide.maps.get(place)?.nextTo.some((way) => way.to === to)
          if (!next && here?.map !== to && town?.map !== place) throw new Refusal(400, 'no_way')
          break
        }
        case 'bus': {
          const from = here?.map ?? place
          if (sea || guide.seas.has(place) || !guide.overland(from, town?.map ?? to))
            throw new Refusal(400, 'no_way')
          if (!town && !here) throw new Refusal(400, 'no_way')
          const known =
            save.maps.includes(to) || guide.maps.get(from)?.nextTo.some((w) => w.to === to)
          if (!town && !known) throw new Refusal(400, 'not_explored')
          break
        }
        case 'flight':
        case 'train': {
          const route = guide
            .routesFrom(place)
            .find((each) => each.to.id === to && each.kind === body.by)
          if (!route) throw new Refusal(400, 'no_way')
          if (guide.placeOf(to) !== guide.placeOf(place) && !save.kit.includes('passport'))
            throw new Refusal(400, 'needs_passport')
          price = route.price
          if (body.by === 'flight') save.counts.flights++
          break
        }
        case 'boat': {
          if (sea?.town !== place) throw new Refusal(400, 'no_way')
          const own = Math.max(0, ...save.kit.map((id) => boatOf(id)))
          if (own < sea.boat) price = world.prices[`hire-${sea.boat}`] ?? 0
          break
        }
        case 'port':
          if (guide.seas.get(place)?.town !== to) throw new Refusal(400, 'no_way')
          break
        default:
          throw new Refusal(400, 'bad_request')
      }
      const ticket = `${place}>${to}`
      if (price && save.quest.tickets.includes(ticket)) {
        price = 0
        save.quest.tickets = save.quest.tickets.filter((each) => each !== ticket)
      }
      if (save.coins < price) throw new Refusal(400, 'not_enough')
      save.coins -= price
      arrive(save, to, body.by as Leg['by'])
      // In another country there are other people to ask, with ways there that they can afford
      const { quest } = save
      if (!quest.now && quest.offers.length && guide.placeOf(to) !== guide.placeOf(place))
        quest.offers = leadsFor(asking(save, turn.player))
      const news = [...happened(turn), ...award(save, rules, now)]
      return { paid: price, news, signs: await signsFor(turn) }
    },

    async looks({ save, body }: Turn) {
      save.looks = looksFrom(body.looks, save.kit)
      return {}
    },

    /** Follow one of the leads on offer, or turn them down for others. */
    async lead(turn: Turn) {
      const { save, player, body } = turn
      const { quest } = save
      if (typeof body.follow === 'string') {
        if (!follow(save, body.follow)) throw new Refusal(400, 'bad_request')
        return { news: happened(turn) }
      }
      // The first one is how everybody learns to play
      if (quest.now?.theme === 'opening') throw new Refusal(400, 'bad_request')
      quest.now = undefined
      quest.tries++
      quest.offers = leadsFor(asking(save, player))
      return {}
    },
  } satisfies Record<string, (turn: Turn) => Promise<object>>

  const strengthOf = (id: string, kind: string) => {
    const item = guide.kit.get(id)
    return item?.kind === kind ? item.strength : 0
  }
  const rodOf = (id: string) => strengthOf(id, 'rod')
  const boatOf = (id: string) => strengthOf(id, 'boat')

  function factsOf(photo: Photo, save: Save): Facts {
    const where = whereIs(guide, photo.map) as Where
    const first = photo.seen[0]?.spot
    return {
      seen: photo.seen.map(({ id, stars }) => {
        const animal = animalOf(id)
        return { animal, stars, isNew: !save.best[id], cm: photo.fish?.cm ?? animal.cm }
      }),
      when: whenAt(photo, where.at),
      home: where.kind === 'map' ? (first?.[0] ?? '') : where.kind,
      season: seasonOf(photo.day, where.at[1]),
      film: photo.film,
      place: photo.map,
    }
  }

  return {
    actions,
    rules,

    begin(body: Record<string, unknown>, player: string, now: number): Save {
      const town = String(body.town)
      if (!guide.towns.has(town)) throw new Refusal(400, 'bad_request')
      const save = newSave(looksFrom(body.looks, []), town, now)
      // Everyone begins on a bright morning
      const { hour } = momentOf(now, save, placeOf(town).where)
      save.waited = Math.round(((MORNING - hour + 24) % 24) * 100) / 100
      save.quest.now = opening(asking(save, player))
      return save
    },

    /** Get a save ready for a request: a new day has new jobs. */
    ready(save: Save, player: string, now: number, action = '') {
      migrate(save)
      save.looks = looksFrom(save.looks, save.kit)
      const { quest } = save
      if (!quest.now && !quest.offers.length) {
        // Someone from before there were quests, who may know their way about already
        if (Object.keys(save.best).length) quest.offers = leadsFor(asking(save, player))
        else quest.now = opening(asking(save, player))
      }
      if (save.today.day !== dayOf(now)) save.today = { day: dayOf(now), sold: {}, jobs: {} }
      if (!['buy', 'refund', 'use'].includes(action)) save.receipt = []
    },

    view(save: Save): Me {
      const { film, taken: _, ...rest } = save
      return { ...rest, film: { ...film, shots: film.shots.length } }
    },
  }
}

function numberIn(value: unknown, least: number, most: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) throw new Refusal(400, 'bad_request')
  return Math.max(least, Math.min(most, value))
}

/** Only choices that exist and that they have, with the first of each for anything missing. */
export function looksFrom(value: unknown, kit: string[]): Looks {
  const asked = (value && typeof value === 'object' ? value : {}) as Record<string, unknown>
  return Object.fromEntries(
    Object.entries(CHOICES).map(([part, { options }]) => {
      const can = options.filter(({ needs }) => !needs || kit.includes(needs))
      const chosen = String(asked[part] ?? '').split(' ')
      const some = can.filter(({ id }) => chosen.includes(id)).map(({ id }) => id)
      return [part, isMany(part) ? some.join(' ') : (some[0] ?? can[0]?.id ?? '')]
    }),
  )
}
