import type { Sealer } from '@life-games/life/seal'
import { seasonOf } from '../art/palette.ts'
import { CHOICES } from '../art/person.ts'
import { isCloseUp, widthAt, zoomOf } from '../play/camera.ts'
import { type GameData, guideTo, landAt, type Where, whereIs } from '../play/data.ts'
import { isBusy, livesAt, membersOf, pickOne, STAY, tierOf, whenAt } from '../play/meet.ts'
import {
  award,
  dayOf,
  type Looks,
  type News,
  newSave,
  type Photo,
  pay,
  type Rules,
  record,
  type Save,
  step,
  worthOf,
} from '../play/save.ts'
import { bonusOf, fishPoints, fishStars, judge } from '../play/score.ts'
import { type Spot, spotsOn } from '../play/spots.ts'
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
export type Me = Omit<Save, 'film'> & {
  film: { left: number; rolls: number; shots: number }
  /** What the picture desk would pay for everything they haven't sold */
  worth: number
}

/** The faster of running and cycling, in units a second, with some to spare */
const FASTEST = 680
const NOTE_LASTS = 5 * 60_000

type Found = { spot: Pick<Spot, 'kind' | 'x' | 'y' | 'i'>; animal: string; seed: number }
/** The hour a new player's first day begins */
const MORNING = 9
/** How long the animals nearest the start are, at least, in centimetres */
const FIRST_FIND = 35

type FoundNote = Found & { player: string; place: string }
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

  /** What's at a spot now, if there's anything */
  async function whatsAt(turn: Turn, where: Where, spot: Spot): Promise<Found | undefined> {
    const { save, now } = turn
    const luck = await chance('spot', where.id, Math.floor(now / stay), spot.i)
    // Something is always near where people arrive
    if (spot.i > 0 && !isBusy(luck[0] ?? 0)) return
    const moment = momentOf(now, save, where)
    const animals = livesAt(
      guide.animalsIn(guide.placeOf(where.id)),
      where,
      spot.kind,
      whenAt(moment, where.at),
      moment.day,
    )
    // And it's big enough for a first camera, so nobody's first find is a snail
    const big = spot.i === 0 ? animals.filter(({ cm }) => cm >= FIRST_FIND) : []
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

  function arrive(save: Save, to: string, news: News[]) {
    save.place = to
    save.spot = [0, 0, 0]
    if (guide.towns.has(to)) {
      if (!save.towns.includes(to)) save.towns.push(to)
    } else {
      if (!guide.seas.has(to) && !save.maps.includes(to)) save.maps.push(to)
      news.push(...step(save, 'out'))
    }
    const country = guide.placeOf(to)
    if (!save.stamps.includes(country)) save.stamps.push(country)
  }

  const actions = {
    /** Which spots on this map have something in them. It doesn't say what. */
    async signs(turn: Turn) {
      const { where, spots } = placeOf(turn.save.place)
      const found = await Promise.all(spots.map((spot) => whatsAt(turn, where, spot)))
      return {
        place: where.id,
        spots: found.flatMap((each) => (each ? [each.spot.i] : [])),
        // Water always might have fish in it
        until: (Math.floor(turn.now / stay) + 1) * stay,
      }
    },

    /** Come close enough to a spot to see what's there. */
    async find(turn: Turn) {
      const { save, player, now } = turn
      const { where, spot } = spotFor(turn, 520)
      const small = spot.kind === 'song' || spot.kind === 'shore'
      if (small && !save.kit.includes('binoculars')) throw new Refusal(400, 'needs_binoculars')
      const found = await whatsAt(turn, where, spot)
      if (!found) throw new Refusal(404, 'nothing_there')
      if (animalOf(found.animal).seen === 'rod') throw new Refusal(400, 'needs_rod')
      const note: FoundNote = { ...found, player, place: where.id }
      return {
        note: await sealer.seal('found', note, now + NOTE_LASTS),
        spot: spot.i,
        animal: found.animal,
        seed: found.seed,
        news: step(save, 'find'),
      }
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

      const notes = Array.isArray(body.notes) ? body.notes.slice(0, 8) : []
      const found = new Map<number, Found>()
      for (const sealed of notes) {
        const note =
          typeof sealed === 'string' && (await sealer.open<FoundNote>('found', sealed, now))
        if (note && note.player === player && note.place === where.id) found.set(note.spot.i, note)
      }
      const subjects = [...found.values()].map(({ animal, spot, seed }) => ({
        spot,
        seed,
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
      const away = Math.max(numberIn(body.away, 0, 1200), subjects.length ? nearest - 40 : 0)
      const w = widthAt(away, mm, isCloseUp(save.lens))
      const frame = { x: numberIn(body.cx, -500, 9000), y: numberIn(body.cy, -500, 9000), w }
      if (Math.hypot(frame.x - me.x, frame.y - me.y) > 900) throw new Refusal(400, 'too_far')

      save.last = now
      if (film) save.film.left--
      const seen = judge(frame, subjects, land, where.grows)
      if (!seen.length) return { photo: null, film, left: save.film.left, news: [] }

      const moment = momentOf(now, save, where)
      const sum = seen.reduce((total, each) => total + each.points, 0)
      const photo: Photo = {
        n: ++save.counts.photos,
        at: now,
        map: where.id,
        day: moment.day,
        hour: Math.round(moment.hour * 100) / 100,
        x: Math.round(frame.x * 10) / 10,
        y: Math.round(frame.y * 10) / 10,
        w: Math.round(w * 10) / 10,
        camera: save.camera,
        film,
        seen: seen.map((each) => {
          const from = subjects.find(({ animal }) => animal.id === each.id)
          return {
            ...each,
            seed: from?.seed ?? 0,
            spot: [from?.spot.kind ?? '', from?.spot.x ?? 0, from?.spot.y ?? 0],
          }
        }),
        points: Math.round(sum * (1 + bonusOf(seen.length, film))),
      }
      const news = step(save, 'photo')
      if (film) {
        save.film.shots.push(photo)
        return { photo: null, caught: seen.length, film, left: save.film.left, news }
      }
      turn.photos.push(photo)
      const isNew = seen.filter(({ id }) => !save.best[id]).map(({ id }) => id)
      news.push(...record(save, photo, factsOf(photo, save), rules))
      return { photo, isNew, film, left: 0, news: [...news, ...award(save, rules, now)] }
    },

    /** Put a line in the water. What's going to bite is settled now, and kept secret. */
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
      const fish = pickOne(
        livesAt(
          guide.animalsIn(guide.placeOf(where.id)),
          where,
          spot.kind,
          whenAt(moment, where.at),
          moment.day,
        ),
        tierOf((luck[1] ?? 0) % 10_000),
        luck[2] ?? 0,
      )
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
      const wait = 2000 + ((luck[6] ?? 0) % 6000)
      return {
        note: await sealer.seal('fish', note, now + NOTE_LASTS),
        bite: save.kit.includes('lures') ? wait / 2 : wait,
        fight: fish.fight,
        rod,
      }
    },

    async land(turn: Turn) {
      const { save, body, now, player } = turn
      const note = await sealer.open<FishNote>('fish', String(body.note), now)
      if (!note || note.player !== player || note.place !== save.place)
        throw new Refusal(400, 'bad_request')
      // Each cast lands one fish at most, and not before it could have been reeled in
      if (note.cast !== save.counts.casts) throw new Refusal(400, 'got_away')
      if (now - note.at < 2500) throw new Refusal(429, 'too_soon')
      const fish = animalOf(note.animal)
      if (fish.fight > Math.max(0, ...save.kit.map((id) => rodOf(id))))
        throw new Refusal(400, 'got_away')
      save.counts.casts++
      const { where } = placeOf(save.place)
      const moment = momentOf(now, save, where)
      const points = fishPoints(fish, note.cm)
      const [x, y] = save.spot
      const photo: Photo = {
        n: ++save.counts.photos,
        at: now,
        map: where.id,
        day: moment.day,
        hour: Math.round(moment.hour * 100) / 100,
        x,
        y,
        // Room for them and the fish, which are drawn at the same scale
        w: Math.round(Math.max(105, Math.min(360, note.cm * 0.75 + 70))),
        camera: save.camera,
        film: false,
        seen: [
          {
            id: fish.id,
            many: 1,
            points,
            stars: fishStars(note.cm),
            seed: 0,
            spot: ['held', x, y],
          },
        ],
        points,
        fish: { cm: note.cm, looks: save.looks },
      }
      turn.photos.push(photo)
      const isNew = save.best[fish.id] ? [] : [fish.id]
      const news = [...step(save, 'photo'), ...record(save, photo, factsOf(photo, save), rules)]
      return { photo, isNew, news: [...news, ...award(save, rules, now)] }
    },

    async wait({ save, body, now }: Turn) {
      const hours = numberIn(body.hours, 0.25, 24)
      save.waited = Math.round((save.waited + hours) * 100) / 100
      save.counts.hours = Math.round((save.counts.hours + hours) * 100) / 100
      return { news: award(save, rules, now) }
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
      if (item.kind !== 'film') save.kit = save.kit.filter((id) => id !== item.id)
      if (save.camera === item.id) save.camera = 'first-camera'
      if (save.lens === item.id) save.lens = ''
      return {}
    },

    async use({ save, body }: Turn) {
      const { camera, lens } = body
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
      return {}
    },

    /** Sell every photo that hasn't been sold. They all stay in the album. */
    async sell(turn: Turn) {
      const { save, now } = turn
      inTown(turn)
      if (!save.unsold.length) throw new Refusal(400, 'nothing_to_sell')
      const { coins, sold } = worthOf(save)
      const total = coins.reduce((sum, each) => sum + each, 0)
      const photos = save.unsold.length
      pay(save, total)
      save.today.sold = sold
      save.unsold = []
      return { total, photos, news: [...step(save, 'sell'), ...award(save, rules, now)] }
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
      for (const photo of shots) news.push(...record(save, photo, factsOf(photo, save), rules))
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
      const news: News[] = []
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
      if (save.coins < price) throw new Refusal(400, 'not_enough')
      save.coins -= price
      arrive(save, to, news)
      return { paid: price, news: [...news, ...award(save, rules, now)] }
    },

    async looks({ save, body }: Turn) {
      save.looks = looksFrom(body.looks)
      return {}
    },
  } satisfies Record<string, (turn: Turn) => Promise<object>>

  const strengthOf = (id: string, kind: string) => {
    const item = guide.kit.get(id)
    return item?.kind === kind ? item.strength : 0
  }
  const rodOf = (id: string) => strengthOf(id, 'rod')
  const boatOf = (id: string) => strengthOf(id, 'boat')

  function factsOf(photo: Photo, save: Save) {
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
    }
  }

  return {
    actions,
    rules,

    begin(body: Record<string, unknown>, now: number): Save {
      const town = String(body.town)
      if (!guide.towns.has(town)) throw new Refusal(400, 'bad_request')
      const save = newSave(looksFrom(body.looks), town, now)
      // Everyone begins on a bright morning
      const { hour } = momentOf(now, save, placeOf(town).where)
      save.waited = Math.round(((MORNING - hour + 24) % 24) * 100) / 100
      return save
    },

    /** Get a save ready for a request: a new day has new jobs. */
    ready(save: Save, now: number, action: string) {
      if (save.today.day !== dayOf(now)) save.today = { day: dayOf(now), sold: {}, jobs: {} }
      if (!['buy', 'refund', 'use'].includes(action)) save.receipt = []
    },

    view(save: Save): Me {
      const { film, ...rest } = save
      const worth = worthOf(save).coins.reduce((sum, each) => sum + each, 0)
      return { ...rest, film: { ...film, shots: film.shots.length }, worth }
    },
  }
}

function numberIn(value: unknown, least: number, most: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) throw new Refusal(400, 'bad_request')
  return Math.max(least, Math.min(most, value))
}

/** Only choices that exist, with the first of each for anything missing. */
export function looksFrom(value: unknown): Looks {
  const asked = (value && typeof value === 'object' ? value : {}) as Record<string, unknown>
  return Object.fromEntries(
    Object.entries(CHOICES).map(([part, { options }]) => [
      part,
      options.find(({ id }) => id === asked[part])?.id ?? options[0]?.id ?? '',
    ]),
  )
}
