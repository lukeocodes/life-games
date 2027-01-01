import type { AnimalSeed } from '../seeds/types.ts'
import { momentAt } from '../world/clock.ts'
import type { Land } from '../world/land.ts'
import { type GameData, guideTo, landAt, type Where, whereIs } from './data.ts'
import { isBusy, livesAt, livesOn, pickOne, STAY, tierOf, whenAt } from './meet.ts'
import { Refusal } from './refusal.ts'
import { type Spot, type SpotKind, spotsOn } from './spots.ts'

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
/** A line in the water, which settles what's going to bite */
export type Hooked = Note & { cast: number; rod: number }
/** A fish that's been landed, and where whoever's holding it is */
export type Landed = Hooked & { held: [x: number, y: number] }

export type Found = { note: Note; spot: Spot; animal: AnimalSeed; seed: number }

/** How long they have for photos of something, once it's due to move on */
export const NOTE_LASTS = 5 * 60_000
/** How long they can go on taking photos of one fish */
const CATCH_LASTS = 30 * 60_000
/** How long the animals nearest the start are, at least, in centimetres */
const FIRST_FIND = 28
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

  /** What takes the bait, how long it is, and how soon. It's always one their rod can land. */
  async function biting(player: string, where: Where, note: Hooked) {
    const spot = spotOf(where, note)
    if (!spot || !['river', 'surf', 'shoal'].includes(spot.kind)) return
    const { at, cast, rod } = note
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
    return {
      animal,
      cm: Math.max(3, Math.round((animal.cm * size) / 100)),
      wait: 1600 + ((luck[6] ?? 0) % 2800),
    }
  }

  /** The fish they're holding up, if they still can be by `now` */
  async function landed(player: string, where: Where, note: Landed, now: number) {
    if (!note || note.at > now || now - note.at > NOTE_LASTS + CATCH_LASTS) return
    if (!Array.isArray(note.held) || !note.held.every(Number.isFinite)) return
    const bite = await biting(player, where, note)
    return bite && { animal: bite.animal, cm: bite.cm, cast: note.cast, at: note.held }
  }

  return { guide, placeOf, kindsOn, momentOf, movesOn, whatsAt, stillAt, biting, landed }
}
