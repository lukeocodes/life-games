import type { AnimalSeed, Rarity } from '../seeds/types.ts'
import { momentAt } from '../world/clock.ts'
import type { Land } from '../world/land.ts'
import { type GameData, guideTo, landAt, type Where, whereIs } from './data.ts'
import { isBusy, livesAt, livesOn, pickOne, STAY, tierOf, whenAt } from './meet.ts'
import { Refusal } from './refusal.ts'
import { isWater, type Spot, type SpotKind, spotsOn } from './spots.ts'

export type { Where }

/**
 * What's out there, and when. Every answer is worked out from who's asking, where and the time, so
 * the same question always has the same answer. The player's device asks as they play, and the
 * server asks again before a score counts. It's different for each player, so nobody can use
 * anyone else's photos.
 */

/** When someone found what's at a spot. It's all it takes to work out again what it was. */
export type Note = {
  /** The number of the spot on its map */
  spot: number
  at: number
  /** Hours they'd waited by then */
  waited: number
  /** What their quest had put there, if it had */
  lure?: string
}
/** A line in the water, which settles what's going to bite, if anything does */
export type Hooked = Note & {
  cast: number
  rod: number
  /** Notes from before fish moved about and might not bite don't have this, and keep what they caught */
  patient?: true
}
/** A fish that's been landed, and where whoever's holding it is */
export type Landed = Hooked & { held: [x: number, y: number] }

export type Found = { note: Note; spot: Spot; animal: AnimalSeed; seed: number }

/** How long they have for photos of something, once it's due to move on */
export const NOTE_LASTS = 5 * 60_000
/** How long they can go on taking photos of one fish */
const CATCH_LASTS = 30 * 60_000
/** How long the animals nearest the start are, at least, in centimetres */
const FIRST_FIND = 28
/** One in this many fishing spots has fish at a time, but never fewer than a couple of each kind */
const RISING = 3
/** How many can be caught at a spot before there are none left: this many, and up to two more */
const STOCK = 2
/**
 * How each rarity bites: how many out of 100 of its bites are hooked, the soonest that it bites in
 * seconds, and how many more it might take
 */
const BITES: Record<Rarity, [hooked: number, soonest: number, more: number]> = {
  Common: [70, 5, 13],
  Uncommon: [62, 8, 17],
  Rare: [54, 12, 21],
  'Very rare': [46, 16, 26],
  'Once in a lifetime': [40, 22, 30],
}
/** How long they wait before it's clear that nothing will bite, in seconds, and how many more */
const NOTHING = [14, 18] as const
/** How much sooner fish bite with better lures */
const LURES = 2
/** Maps to remember, because they take a moment to grow */
const REMEMBERED = 8

/** Whether a quest can be about it: nothing so rare, or that might have left for the season. */
export const isQuarry = ({ season, rarity }: AnimalSeed) =>
  !season.length && rarity !== 'Once in a lifetime' && rarity !== 'Very rare'

export type Nature = ReturnType<typeof createNature>

export function createNature(data: GameData) {
  const guide = guideTo(data)
  const { world } = guide

  const grown = new Map<string, { where: Where; land: Land; spots: Spot[] }>()
  function placeOf(id: string) {
    const kept = grown.get(id)
    if (kept) return kept
    const where = whereIs(guide, id)
    if (!where) throw new Refusal(400, 'no_such_place')
    const land = landAt(guide, where)
    const place = { where, land, spots: spotsOn(where, land) }
    grown.set(id, place)
    for (const old of grown.keys()) {
      if (grown.size <= REMEMBERED) break
      grown.delete(old)
    }
    return place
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

  async function chance(...parts: (string | number)[]): Promise<Uint32Array> {
    const text = new TextEncoder().encode(parts.join('|'))
    return new Uint32Array(await crypto.subtle.digest('SHA-256', text))
  }

  const momentOf = (now: number, { waited }: { waited: number }, { at }: Where) =>
    momentAt(now, waited, world.minutesPerGameDay, at)

  /** What changes the animals: this many real minutes, however long anyone waits */
  const stay = (world.minutesPerGameDay * 60_000 * STAY) / 24
  const movesOn = (now: number) => (Math.floor(now / stay) + 1) * stay

  const nativesOf = (where: Where) => guide.animalsIn(guide.placeOf(where.id))
  const spotOf = (where: Where, note: Note) => {
    const sound = note && [note.spot, note.at, note.waited].every(Number.isFinite)
    return sound ? placeOf(where.id).spots.find(({ i }) => i === note.spot) : undefined
  }
  /** An animal that a quest has put somewhere, if it's one that could be there */
  const lured = (where: Where, { lure }: Note, { kind }: Spot) =>
    lure === undefined
      ? undefined
      : livesOn(nativesOf(where), where, [kind]).find((each) => each.id === lure && isQuarry(each))

  /** What was at a spot at a time, if there was anything */
  async function whatsAt(player: string, where: Where, note: Note): Promise<Found | undefined> {
    const spot = spotOf(where, note)
    if (!spot) return
    const luck = await chance(player, 'spot', where.id, Math.floor(note.at / stay), spot.i)
    const seed = (luck[3] ?? 0) >>> 1
    const moment = momentOf(note.at, note, where)
    const when = whenAt(moment, where.at)
    const quarry = lured(where, note, spot)
    // What they've been told about is there for them, whenever it's awake
    if (
      quarry &&
      (!quarry.active.length || quarry.active.some((each) => each === 'any' || each === when))
    )
      return { note, spot, animal: quarry, seed }
    // Something is always near where people arrive
    if (spot.i > 0 && !isBusy(luck[0] ?? 0, spot.kind)) return
    const animals = livesAt(nativesOf(where), where, spot.kind, when, moment.day)
    // The fields have different animals from each other, for a day at a time
    if (spot.kind === 'pen') {
      const pens = placeOf(where.id).spots.filter(({ kind }) => kind === 'pen')
      const [first = 0] = await chance(player, 'pens', where.id, Math.floor(note.at / (stay * 4)))
      const animal = animals[(first + pens.indexOf(spot)) % Math.max(1, animals.length)]
      return animal && { note, spot, animal, seed }
    }
    // And it needs nothing but a first camera, so nobody's first find is a snail or a warbler
    const easy = spot.i === 0 ? animals.filter(({ seen }) => seen === 'walk') : []
    const big = easy.filter(({ cm }) => cm >= FIRST_FIND)
    const pick = big.length ? big : animals
    const animal = pickOne(pick, tierOf((luck[1] ?? 0) % 10_000), luck[2] ?? 0)
    return animal && { note, spot, animal, seed }
  }

  /** What they found, if it hadn't moved on by `now` */
  async function stillAt(player: string, where: Where, note: Note, now: number) {
    if (!note || note.at > now || now >= movesOn(note.at) + NOTE_LASTS) return
    return whatsAt(player, where, note)
  }

  /** The water with fish in it at a time. They move somewhere else when the animals do. */
  async function rising(player: string, where: Where, at: number): Promise<Set<number>> {
    const waters = placeOf(where.id).spots.filter(({ kind }) => isWater(kind))
    const order = await Promise.all(
      waters.map(async ({ i, kind }) => {
        const [luck = 0] = await chance(player, 'rising', where.id, Math.floor(at / stay), i)
        return { i, kind, luck }
      }),
    )
    order.sort((a, b) => a.luck - b.luck)
    return new Set(
      [...new Set(order.map(({ kind }) => kind))].flatMap((kind) => {
        const all = order.filter((each) => each.kind === kind)
        return all.slice(0, Math.max(2, Math.ceil(all.length / RISING))).map(({ i }) => i)
      }),
    )
  }

  /** How many fish someone can catch at a spot before they've had them all */
  async function stockOf(player: string, where: Where, spot: number): Promise<number> {
    const [luck = 0] = await chance(player, 'stock', where.id, spot)
    return STOCK + (luck % 3)
  }

  /**
   * What goes for the bait, how long it is, whether it's hooked, and how many milliseconds it all
   * takes. It's always one their rod can land. The rarer it is, the longer it takes and the likelier
   * it is to get away.
   */
  async function biting(player: string, where: Where, note: Hooked) {
    const spot = spotOf(where, note)
    if (!spot || !isWater(spot.kind)) return
    const { at, cast, rod, patient } = note
    if (patient && !(await rising(player, where, at)).has(spot.i)) return
    const luck = await chance(player, 'cast', cast, Math.floor(at / 1000))
    const moment = momentOf(at, note, where)
    const when = whenAt(moment, where.at)
    const any = pickOne(
      livesAt(nativesOf(where), where, spot.kind, when, moment.day).filter(
        ({ fight }) => fight <= rod,
      ),
      tierOf((luck[1] ?? 0) % 10_000),
      luck[2] ?? 0,
    )
    const wanted = lured(where, note, spot)
    const animal = wanted && wanted.fight <= rod && (luck[7] ?? 0) % 100 < 45 ? wanted : any
    if (!animal) return
    // Most are ordinary, and a few are huge
    const size = 55 + ((luck[3] ?? 0) % 46) + ((luck[4] ?? 0) % 7 ? 0 : (luck[5] ?? 0) % 35)
    const [often, soonest, more] = BITES[animal.rarity]
    const later = await chance(player, 'bite', cast, Math.floor(at / 1000))
    const hooked = !patient || (later[0] ?? 0) % 100 < often
    const [least, most] = hooked ? [soonest, more] : NOTHING
    const wait = patient ? least * 1000 + ((later[1] ?? 0) % (most * 1000)) : 0
    return {
      animal,
      cm: Math.max(3, Math.round((animal.cm * size) / 100)),
      hooked,
      wait,
      /** With better lures, which nobody can do better than */
      lured: wait / LURES,
    }
  }

  /** The fish they're holding up, if they still can be by `now` */
  async function landed(player: string, where: Where, note: Landed, now: number) {
    if (!note || note.at > now || now - note.at > NOTE_LASTS + CATCH_LASTS) return
    if (!Array.isArray(note.held) || !note.held.every(Number.isFinite)) return
    const bite = await biting(player, where, note)
    if (!bite?.hooked || now - note.at < bite.lured) return
    return { animal: bite.animal, cm: bite.cm, cast: note.cast, at: note.held }
  }

  return {
    guide,
    placeOf,
    kindsOn,
    momentOf,
    movesOn,
    whatsAt,
    stillAt,
    rising,
    stockOf,
    biting,
    landed,
  }
}
