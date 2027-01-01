import type { Guide } from '../play/data.ts'
import type { Found, Nature } from '../play/nature.ts'
import { aimFrom, FASTEST } from '../play/play.ts'
import type { Proof } from '../play/proof.ts'
import { Refusal } from '../play/refusal.ts'
import { compose } from '../play/shoot.ts'

/**
 * Keeps leaderboards honest. A device says what each photo was made from, and this makes the photo
 * again: whether that animal was there for that player at that time, whether anyone could have
 * taken it, and what it's worth. The score is the sum of what comes out.
 *
 * It catches any change to a save, made-up photos and someone else's. It can't tell a person from a
 * program that plays by the rules and never misses, because all of the rules run on the device.
 */

/** What's been checked for one player */
export type Checked = {
  /** The best that's been checked for each species */
  best: Record<string, number>
  /** When the newest photo in there was taken, so that none can be slipped in before it */
  last: number
  /** When each of the last few new species was photographed */
  lately: number[]
}
export const nothingChecked = (): Checked => ({ best: {}, last: 0, lately: [] })
export const scoreOf = ({ best }: Checked) => Object.values(best).reduce((sum, n) => sum + n, 0)

/** A device's clock can be this far ahead of ours */
const AHEAD = 2 * 60_000
/** How long someone can have played before we first hear from them */
const BEFORE_US = 14 * 24 * 3_600_000
/** The server won't believe two photos closer together than this, as the game won't take them */
const APART = 900
/** Nobody finds this many new species in an hour. A program that never rests or misses finds 105 */
export const PACE = 180
const HOUR = 3_600_000
/** Quests put animals within reach, so one from a quest takes up more of the hour */
const LURED = 4

export async function check(
  player: string,
  before: Checked,
  proofs: Proof[],
  now: number,
  /** The world as it was in a release of the base data, if there was one */
  natureOf: (base: string | undefined) => Promise<Nature | undefined>,
): Promise<Checked> {
  const best = { ...before.best }
  const lately = [...before.lately]
  let { last } = before
  let stood: { place: string; x: number; y: number; at: number } | undefined
  for (const proof of inOrder(proofs)) {
    const { at, place } = proof
    if (at <= last || at > now + AHEAD) continue
    if (!before.last && at < now - BEFORE_US) continue
    if (stood && at - stood.at < APART) continue
    const nature = await natureOf(proof.base)
    const made = nature && (await remake(nature, player, proof))
    if (!made) continue
    const { x, y } = made.aim
    if (stood?.place === place) {
      const could = ((at - stood.at) / 1000) * FASTEST + 500
      if (Math.hypot(x - stood.x, y - stood.y) > could) continue
    }
    stood = { place, x, y, at }
    last = at
    for (const { id, points } of made.seen) {
      if (points <= (best[id] ?? 0)) continue
      if (best[id] === undefined) {
        const cost = made.lured.includes(id) ? LURED : 1
        const inHour = lately.filter((each) => at - each < HOUR).length
        if (inHour + cost > PACE) continue
        for (let i = 0; i < cost; i++) lately.push(at)
        lately.splice(0, lately.length - PACE)
      }
      best[id] = points
    }
  }
  return { best, last, lately }
}

const inOrder = (proofs: Proof[]) =>
  proofs
    .filter((each) => each && typeof each === 'object' && Number.isFinite(each.at))
    .sort((a, b) => a.at - b.at)

/** Take the photo again, from nothing but where they were, when, and how they held the camera. */
async function remake(nature: Nature, player: string, proof: Proof) {
  const { at, landed } = proof
  const { guide, placeOf, momentOf } = nature
  try {
    const { where, land } = placeOf(String(proof.place))
    const own = kitOf(guide, proof)
    if (!own) return
    const held = landed && (await nature.landed(player, where, landed, at))
    if (landed && !(held && guide.world.kit.some(isRod(landed.rod)))) return
    const aim = aimFrom({ ...proof.aim }, !!held)
    const found = new Map<number, Found>()
    for (const note of Array.isArray(proof.notes) && !held ? proof.notes.slice(0, 8) : []) {
      const each = await nature.stillAt(player, where, note, at)
      if (each) found.set(each.spot.i, each)
    }
    const photo = compose(
      // It's judged the same whatever they're wearing and whatever the hour
      {
        guide,
        save: { ...own, looks: {} },
        where,
        land,
        moment: momentOf(at, { waited: 0 }, where),
        now: at,
      },
      aim,
      [...found.values()],
      held,
    )
    if (!photo) return
    const lures = [...(proof.notes ?? []), landed].map((note) => note?.lure)
    return {
      aim,
      seen: photo.seen,
      lured: photo.seen.map(({ id }) => id).filter((id) => lures.includes(id)),
    }
  } catch (error) {
    if (error instanceof Refusal) return
    throw error
  }
}

const isRod =
  (strength: number) =>
  ({ kind, strength: has }: { kind: string; strength: number }) =>
    kind === 'rod' && has === strength

/** The camera and lens, if there are such things */
function kitOf({ kit }: Guide, { camera, lens }: Proof) {
  const is = (id: string, kind: string) => kit.get(id)?.kind === kind
  return is(camera, 'camera') && (lens === '' || is(lens, 'lens')) ? { camera, lens } : undefined
}
