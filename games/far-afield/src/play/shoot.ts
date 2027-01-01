import { seasonOf } from '../art/palette.ts'
import type { AnimalSeed } from '../seeds/types.ts'
import type { Moment } from '../world/clock.ts'
import type { Land } from '../world/land.ts'
import { frameFor, isCloseUp, widthAt, zoomOf } from './camera.ts'
import { awayFrom, judgeCatch, poseOf } from './catch.ts'
import { type Guide, type Where, whereIs } from './data.ts'
import { membersOf, whenAt } from './meet.ts'
import type { Facts, Photo, Save } from './save.ts'
import { bonusOf, judge } from './score.ts'
import type { Spot } from './spots.ts'

/**
 * Taking a photo. The page does this to show it straight away, and the server does it again from
 * its own notes before anything counts.
 */

/** Where the camera was, and how it was held */
export type Aim = {
  x: number
  y: number
  /** The middle of the picture, how far away that is, and the zoom */
  cx: number
  cy: number
  away: number
  mm: number
  portrait: boolean
}
export type Subject = {
  animal: AnimalSeed
  spot: Pick<Spot, 'kind' | 'x' | 'y' | 'i'>
  seed: number
}
/** A fish they're holding up */
export type Caught = { animal: AnimalSeed; cm: number; cast: number; at: [x: number, y: number] }

export type Scene = {
  guide: Guide
  save: Pick<Save, 'camera' | 'lens' | 'looks'>
  where: Where
  land: Land
  moment: Moment
  now: number
}

/** The photo that would come out, before it has a number. Nothing if there's no animal in it. */
export function compose(
  { guide, save, where, land, moment, now }: Scene,
  aim: Aim,
  found: Subject[],
  held?: Caught,
): Omit<Photo, 'n'> | undefined {
  const pose = held && poseOf(held.animal, held.cm, ...held.at)
  const subjects = found.map(({ animal, spot, seed }) => ({
    spot,
    seed,
    tag: `${spot.i}.${seed}`,
    animal,
    members: membersOf(animal, spot, seed, land),
  }))
  // The lens can't do more than it can, however close they say they are
  const [short, long] = zoomOf(guide.kit, guide.kit.get(save.camera)?.id ?? '', save.lens)
  const mm = Math.max(short, Math.min(long, aim.mm))
  const nearest = Math.min(
    1000,
    ...subjects.flatMap(({ members }) =>
      members.map((each) => Math.hypot(each.x - aim.x, each.y - aim.y)),
    ),
  )
  const away = pose ? awayFrom(pose) : Math.max(aim.away, subjects.length ? nearest - 40 : 0)
  const { portrait } = aim
  const frame = {
    x: aim.cx,
    y: aim.cy,
    ...frameFor(widthAt(away, mm, isCloseUp(save.lens)), portrait),
  }
  const seen =
    held && pose
      ? judgeCatch(frame, pose, held.animal, held.cm)
      : judge(frame, subjects, land, { x: aim.x, y: aim.y })
  if (!seen.length) return

  const film = save.camera === 'film-camera'
  const sum = seen.reduce((total, each) => total + each.points, 0)
  // The same animals again count once, at their best
  const who = `${where.id}:${
    held
      ? `fish.${held.cast}`
      : seen
          .flatMap((each) => each.who ?? [])
          .sort()
          .join()
  }`
  return {
    at: now,
    map: where.id,
    ...(where.edition && { land: where.edition }),
    day: moment.day,
    hour: Math.round(moment.hour * 100) / 100,
    x: Math.round(frame.x * 10) / 10,
    y: Math.round(frame.y * 10) / 10,
    w: Math.round(frame.w * 10) / 10,
    ...(portrait ? { portrait } : {}),
    from: [Math.round(aim.x), Math.round(aim.y)],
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
    points: Math.round(sum * (1 + bonusOf(seen.length, film))),
    ...(held ? { fish: { cm: held.cm, looks: save.looks, at: held.at } } : {}),
  }
}

/** What's true of a photo, for jobs, quests and achievements to look at */
export function factsOf(guide: Guide, photo: Omit<Photo, 'n'>, best: Save['best']): Facts {
  const where = whereIs(guide, photo.map) as Where
  const first = photo.seen[0]?.spot
  return {
    seen: photo.seen.map(({ id, stars }) => {
      const animal = guide.animals.get(id)
      if (!animal) throw new Error(`Nobody knows what ${id} is`)
      return { animal, stars, isNew: !best[id], cm: photo.fish?.cm ?? animal.cm }
    }),
    when: whenAt(photo, where.at),
    home: where.kind === 'map' ? (first?.[0] ?? '') : where.kind,
    season: seasonOf(photo.day, where.at[1]),
    film: photo.film,
    place: photo.map,
  }
}
