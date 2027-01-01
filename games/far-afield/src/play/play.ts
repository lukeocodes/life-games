import { dressed, looksFrom, piecesOf, startersIn } from './clothes.ts'
import type { GameData } from './data.ts'
import { timesFor, wantsAt } from './desk.ts'
import { sightOf } from './meet.ts'
import {
  createNature,
  type Found,
  type Hooked,
  type Landed,
  NOTE_LASTS,
  type Note,
  type Where,
} from './nature.ts'
import type { Proof } from './proof.ts'
import {
  advance,
  canFinish,
  follow,
  type Happened,
  leadsFor,
  lureOf,
  opening,
  type Quest,
} from './quests.ts'
import { Refusal } from './refusal.ts'
import {
  againOf,
  award,
  dayOf,
  fitsSlot,
  giveGift,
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
} from './save.ts'
import { type Aim, compose, factsOf } from './shoot.ts'
import { isSong, isWater, type Spot } from './spots.ts'
import { travelled } from './trips.ts'
import type { Leg } from './ways.ts'

/** What one request can see and change. The save is only kept if nothing goes wrong. */
export type Turn = {
  player: string
  save: Save
  body: Record<string, unknown>
  now: number
  /** Photos to put in the album once the save is kept */
  photos: Photo[]
  /** What a photo that might be their best of something was made from, for the server to check */
  proofs: Proof[]
}

/** What the page is told about a save. The points of photos on film stay secret. */
export type Me = Omit<Save, 'film'> & {
  film: { left: number; rolls: number; shots: number }
}

/** How many photos the page is told about, so that it knows when one is of the same animals */
const LATELY = 40
/** Faster than anyone goes, in units a second. Saves from when people could run on a bicycle went at 570 */
export const FASTEST = 680
/** How close a spot has to be before they're told what's there */
const REACH = 520
/** How far round them they're told about at the same time. Cycling there takes a second or two */
const AREA = 1000
/** How many of the game's days it is before there are fish again where they've caught them all */
const FISH_REST = 2
/** The hour a new player's first day begins */
const MORNING = 9

export type Playing = ReturnType<typeof createPlay>

/** Every rule of the game. It runs on the player's own device, which is where their save is. */
export function createPlay(data: GameData) {
  const nature = createNature(data)
  const { guide, placeOf, kindsOn, momentOf, movesOn } = nature
  const { world } = guide
  const rules: Rules = {
    jobs: world.jobs,
    achievements: world.achievements,
    animals: guide.animals,
    kit: guide.kit,
  }
  const clothesOf = (save: Save) => piecesOf(save, guide.kit)

  /** Quests that can still be finished. Working it out grows their maps, so it's done once */
  const sound = new Set<string>()
  const asking = (save: Save, player: string) => ({ guide, save, player, kindsOn })
  const happened = ({ save, player, now }: Turn, what: Happened = {}) =>
    advance(asking(save, player), what, now)

  /** What's at a spot for them now, if there's anything */
  function whatsAt({ save, now, player }: Turn, where: Where, spot: Spot) {
    const lure = lureOf(guide, save, placeOf(where.id).spots)
    return nature.whatsAt(player, where, {
      spot: spot.i,
      at: now,
      waited: save.waited,
      ...(lure?.spot === spot.i ? { lure: lure.animal.id } : {}),
    })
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
    const away = Math.hypot(spot.x - me.x, spot.y - me.y)
    if (away > reach) throw new Refusal(400, 'too_far')
    return { ...here, spot, me, away }
  }

  const isPlace = (id: string) => guide.maps.has(id) || guide.towns.has(id)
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

  // Fish come back in real time, like the animals, so waiting doesn't hurry them
  const rested = FISH_REST * world.minutesPerGameDay * 60_000
  /** How many they've caught at a spot, until it's had a rest */
  const caughtAt = ({ save, now }: Turn, place: string, spot: number) => {
    const [many, at] = save.fished[`${place}:${spot}`] ?? [0, 0]
    return now - at < rested ? many : 0
  }
  /** The water here with fish in it that they haven't caught already */
  async function fishAt(turn: Turn, where: Where): Promise<Set<number>> {
    const some = [...(await nature.rising(turn.player, where, turn.now))]
    const left = await Promise.all(
      some.map(async (i) => {
        const many = caughtAt(turn, where.id, i)
        // There's always the one they're after, or a small pond could end a quest
        const spot = placeOf(where.id).spots.filter((each) => each.i === i)
        if (!many || lureOf(guide, turn.save, spot)) return true
        return many < (await nature.stockOf(turn.player, where, i))
      }),
    )
    return new Set(some.filter((_, n) => left[n]))
  }

  /** Which spots on this map have something in them. It doesn't say what. */
  async function signsFor(turn: Turn) {
    const { where, spots } = placeOf(turn.save.place)
    const fish = await fishAt(turn, where)
    const live = spots.filter(({ i, kind }) => !isWater(kind) || fish.has(i))
    const busy = await Promise.all(
      live.map(async (spot) => isWater(spot.kind) || !!(await whatsAt(turn, where, spot))),
    )
    return {
      place: where.id,
      spots: live.filter((_, n) => busy[n]).map(({ i }) => i),
      until: movesOn(turn.now),
      // Where the animal their lead is about should be
      lead: lureOf(guide, turn.save, live)?.spot,
    }
  }

  const tellOf = ({ note, spot, animal, seed }: Found) => ({
    note,
    spot: spot.i,
    animal: animal.id,
    seed,
  })

  const actions = {
    signs: signsFor,

    /**
     * Come close enough to a spot to see what's there. It says what's at the others in the area
     * too, so that the page needn't ask again for each of them. A small animal isn't seen from as
     * far off as a big one. Until they're near enough they've only been told about it, and that
     * leaves the save as it was.
     */
    async find(turn: Turn) {
      const { save } = turn
      const stood = save.spot
      const { where, spot, spots, me, away } = spotFor(turn, REACH)
      if (isSong(spot.kind) && !save.kit.includes('binoculars'))
        throw new Refusal(400, 'needs_binoculars')
      const found = await whatsAt(turn, where, spot)
      if (!found) throw new Refusal(404, 'nothing_there')
      if (found.animal.seen === 'rod') throw new Refusal(400, 'needs_rod')
      if (isSong(spot.kind) || away <= sightOf(found.animal.cm, spot.kind))
        meet(save, found.animal.id)
      else save.spot = stood
      const birds = save.kit.includes('binoculars')
      const others = spots.filter(
        ({ i, kind, x, y }) =>
          i !== spot.i &&
          (birds || !isSong(kind)) &&
          !isWater(kind) &&
          Math.hypot(x - me.x, y - me.y) <= AREA,
      )
      const near = (await Promise.all(others.map((each) => whatsAt(turn, where, each)))).filter(
        (each): each is Found => !!each && each.animal.seen !== 'rod',
      )
      return {
        ...tellOf(found),
        near: near.map(tellOf),
      }
    },

    /** Which bird is singing somewhere. It's only for the sound, so it leaves the save as it was. */
    async hear(turn: Turn) {
      const { where, spots } = placeOf(turn.save.place)
      const spot = spots.find(({ i }) => i === turn.body.spot)
      const found = spot && isSong(spot.kind) && (await whatsAt(turn, where, spot))
      if (!found) throw new Refusal(404, 'nothing_there')
      return { animal: found.animal.id }
    },

    /** They've reached an animal that they already knew was there, and never saw before. */
    async meet({ save, body, now, player }: Turn) {
      const { where } = placeOf(save.place)
      const found = await nature.stillAt(player, where, body.note as Note, now)
      if (!found) throw new Refusal(400, 'bad_request')
      meet(save, found.animal.id)
      return {}
    },

    async photo(turn: Turn) {
      const { save, body, now, player } = turn
      if (now - save.last < 900) throw new Refusal(429, 'too_soon')
      const { where, land } = placeOf(save.place)
      const me = standAt(turn)
      const film = save.camera === 'film-camera'
      if (film && !save.film.left) {
        if (!save.film.rolls) throw new Refusal(400, 'no_film')
        if (save.film.shots.length) throw new Refusal(400, 'roll_finished')
        save.film.rolls--
        save.film.left = guide.kit.get('film-roll')?.strength ?? 24
      }

      const landed = body.catch as Landed | undefined
      const held = landed && (await nature.landed(player, where, landed, now))
      if (landed && !held) throw new Refusal(400, 'got_away')
      const notes = !held && Array.isArray(body.notes) ? (body.notes.slice(0, 8) as Note[]) : []
      const found = new Map<number, Found>()
      for (const note of notes) {
        const each = await nature.stillAt(player, where, note, now)
        if (each) found.set(each.spot.i, each)
      }
      const aim = aimFrom({ ...body, ...me }, !!held)

      save.last = now
      if (film) save.film.left--
      const taken = compose(
        { guide, save, where, land, moment: momentOf(now, save, where), now },
        aim,
        [...found.values()],
        held,
      )
      if (!taken) return { photo: null, film, left: save.film.left, news: [] }
      const again = againOf(save, taken.who, taken.points)
      if (again === 'same' && !film) return { photo: null, again, film, left: 0, news: [] }
      const photo: Photo = { n: ++save.counts.photos, ...taken }
      turn.proofs.push({
        at: now,
        place: where.id,
        camera: save.camera,
        lens: save.lens,
        aim,
        ...(landed ? { landed } : { notes: [...found.values()].map(({ note }) => note) }),
        points: photo.seen.map(({ id, points }) => [id, points]),
      })
      if (film) {
        save.film.shots.push(photo)
        return { photo: null, caught: photo.seen.length, film, left: save.film.left, news: [] }
      }
      turn.photos.push(photo)
      const isNew = photo.seen.filter(({ id }) => !save.best[id]).map(({ id }) => id)
      const facts = factsOf(guide, photo, save.best)
      const news = [
        ...record(save, photo, facts, rules),
        ...happened(turn, { photo: facts }),
        ...award(save, rules, now),
      ]
      return { photo, isNew, again, film, left: 0, news }
    },

    /**
     * Put a line in the water. Whether anything will bite, what and when are all settled now, and
     * the page keeps it to itself until then.
     */
    async cast(turn: Turn) {
      const { save, player, now } = turn
      if (now - save.last < 900) throw new Refusal(429, 'too_soon')
      const rod = Math.max(0, ...save.kit.map((id) => rodOf(id)))
      if (!rod) throw new Refusal(400, 'needs_rod')
      const { where, spot } = spotFor(turn, 230)
      if (!isWater(spot.kind)) throw new Refusal(400, 'bad_request')
      if (!(await fishAt(turn, where)).has(spot.i)) throw new Refusal(404, 'no_fish')
      save.last = now
      save.counts.casts++
      // The one they're after takes the bait about half the time, wherever it lives on the map
      const wanted = lureOf(guide, save, [spot])?.animal.id
      const note: Hooked = {
        spot: spot.i,
        at: now,
        waited: save.waited,
        cast: save.counts.casts,
        rod,
        patient: true,
        ...(wanted ? { lure: wanted } : {}),
      }
      const bite = await nature.biting(player, where, note)
      if (!bite) throw new Refusal(404, 'no_fish')
      return {
        note,
        hooked: bite.hooked,
        wait: save.kit.includes('lures') ? bite.lured : bite.wait,
      }
    },

    /** Lift the fish out. It's theirs to hold up, and what it earns depends on the photo. */
    async land(turn: Turn) {
      const { save, body, now, player } = turn
      const { where } = placeOf(save.place)
      const note = body.note as Hooked
      const bite = await nature.biting(player, where, note)
      if (!bite) throw new Refusal(400, 'bad_request')
      // Each cast lands one fish at most, and not before it could have been reeled in
      const late = now - note.at > NOTE_LASTS
      if (late || !bite.hooked || note.cast !== save.counts.casts)
        throw new Refusal(400, 'got_away')
      if (now - note.at < bite.lured) throw new Refusal(429, 'too_soon')
      save.counts.casts++
      const held: Landed = { ...note, held: [save.spot[0], save.spot[1]] }
      meet(save, bite.animal.id)
      save.fished[`${where.id}:${note.spot}`] = [caughtAt(turn, where.id, note.spot) + 1, now]
      for (const [spot, [, at]] of Object.entries(save.fished))
        if (now - at >= rested) delete save.fished[spot]
      return {
        /** Whether that was the last one there */
        last: !(await fishAt(turn, where)).has(note.spot),
        note: held,
        animal: bite.animal.id,
        cm: bite.cm,
        cast: note.cast,
        at: held.held,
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
        save.looks = looksFrom(save.looks, clothesOf(save))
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
        const facts = factsOf(guide, photo, save.best)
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
      if (!isPlace(to) || to === place) throw new Refusal(400, 'no_such_place')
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

    /** Change into other clothes that they have. */
    async looks({ save, body }: Turn) {
      save.looks = dressed(save.looks, body.looks, clothesOf(save))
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

  return {
    actions,
    rules,

    begin(body: Record<string, unknown>, player: string, now: number): Save {
      const town = String(body.town)
      if (!guide.towns.has(town)) throw new Refusal(400, 'bad_request')
      const save = newSave({}, town, now)
      const asked = (body.looks && typeof body.looks === 'object' ? body.looks : {}) as Looks
      // They keep the outfit they chose, or else the first
      const starters = startersIn(world.kit)
      const outfit =
        starters.find(({ wear }) =>
          Object.entries(wear).every(([part, id]) => asked[part] === id),
        ) ?? starters[0]
      if (outfit) save.kit.push(outfit.id)
      const wear = { ...asked, hat: 'none', ...outfit?.wear }
      save.looks = looksFrom(wear, clothesOf(save))
      // Everyone begins on a bright morning
      const { hour } = momentOf(now, save, placeOf(town).where)
      save.waited = Math.round(((MORNING - hour + 24) % 24) * 100) / 100
      save.quest.now = opening(asking(save, player))
      return save
    },

    /** Get a save ready for a request: a new day has new jobs. */
    ready(save: Save, player: string, now: number, action = '') {
      migrate(save)
      // A device's clock can be put back, and nobody should have to wait for it to catch up
      if (save.last > now) save.last = 0
      if (save.spot[2] > now) save.spot[2] = 0
      // An achievement can get its clothes after someone's earned it
      for (const each of world.achievements) giveGift(save, each)
      save.looks = looksFrom(save.looks, clothesOf(save))
      const { quest } = save
      // Nobody's sent after something that's moved away. What's paid for stays paid for
      const isSound = (each: Quest) => {
        if (!sound.has(each.id) && canFinish(asking(save, player), each)) sound.add(each.id)
        return sound.has(each.id)
      }
      if (quest.now && !isSound(quest.now)) quest.now = undefined
      if (!quest.offers.every(isSound)) quest.offers = []
      if (!quest.now && !quest.offers.length) {
        // Someone from before there were quests, who may know their way about already
        if (Object.keys(save.best).length) quest.offers = leadsFor(asking(save, player))
        else quest.now = opening(asking(save, player))
      }
      if (save.today.day !== dayOf(now)) save.today = { day: dayOf(now), sold: {}, jobs: {} }
      if (!['buy', 'refund', 'use', 'looks'].includes(action)) save.receipt = []
    },

    view(save: Save): Me {
      const { film, taken, ...rest } = save
      return { ...rest, taken: taken.slice(-LATELY), film: { ...film, shots: film.shots.length } }
    },
  }
}

function numberIn(value: unknown, least: number, most: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) throw new Refusal(400, 'bad_request')
  return Math.max(least, Math.min(most, value))
}

/** Where the camera was, as far as it could have been. */
export function aimFrom(asked: Record<string, unknown>, isHeld: boolean): Aim {
  const aim = {
    x: numberIn(asked.x, -50, 9000),
    y: numberIn(asked.y, -50, 9000),
    cx: numberIn(asked.cx, -500, 9000),
    cy: numberIn(asked.cy, -500, 9000),
    away: isHeld ? 0 : numberIn(asked.away, 0, 1200),
    mm: numberIn(asked.mm, 0, 10_000),
    portrait: asked.portrait === true,
  }
  if (Math.hypot(aim.cx - aim.x, aim.cy - aim.y) > 900) throw new Refusal(400, 'too_far')
  return aim
}
