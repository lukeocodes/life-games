import type { AchievementSeed, AnimalSeed, JobSeed } from '../seeds/types.ts'
import { at, hashOf } from '../world/random.ts'
import type { When } from './meet.ts'
import type { Seen } from './score.ts'

/** How someone looks. Each is a choice from `CHOICES` in `src/art/person.ts`. */
export type Looks = Record<string, string>

/** An animal in a saved photo, with enough to draw it again */
export type Snapped = Seen & { seed: number; spot: [string, number, number] }

/** A photo in the album. It never changes, and it's drawn again each time someone looks at it. */
export type Photo = {
  n: number
  /** When it was taken, in real time */
  at: number
  map: string
  day: number
  hour: number
  x: number
  y: number
  w: number
  camera: string
  film: boolean
  seen: Snapped[]
  points: number
  /** For a catch: how long it was, and who's holding it */
  fish?: { cm: number; looks: Looks }
}

/** A photo at the picture desk: its points for each species, and what it earns on top */
export type Unsold = { n: number; seen: [string, number][]; bonus: number }

export type Best = { points: number; stars: number; times: number; n: number; cm?: number }

export type Save = {
  v: 1
  began: number
  looks: Looks
  /** The town they started in */
  home: string
  /** The town, map or sea they're in, and where they last were on it */
  place: string
  spot: [x: number, y: number, at: number]
  coins: number
  earned: number
  /** The total of their best photo of each species */
  score: number
  /** Hours they've waited, on top of the clock everyone shares */
  waited: number
  kit: string[]
  camera: string
  lens: string
  /** Photos left on the roll in the film camera, and rolls not used yet */
  film: { left: number; rolls: number; shots: Photo[] }
  best: Record<string, Best>
  maps: string[]
  towns: string[]
  stamps: string[]
  unsold: Unsold[]
  /** What starts again each real day */
  today: { day: number; sold: Record<string, number>; jobs: Record<string, number> }
  /** How far along each achievement is, and when each was earned */
  tally: Record<string, number>
  done: Record<string, number>
  counts: Record<'photos' | 'flights' | 'hours' | 'jobs' | 'rolls' | 'casts', number>
  /** Bought since they came into this shop, so it can all go back */
  receipt: string[]
  steps: string[]
  /** When their last photo was taken */
  last: number
}

export const START_COINS = 100
/** The first things to do, and what they earn when they're all done */
export const STEPS = ['out', 'find', 'photo', 'sell'] as const
export const STEPS_PAY = 100
/** For the first photo of each species */
export const NEW_PAY = 10
/** A bonus at every tenth species */
export const TENTH_PAY = 100
export const MOST_UNSOLD = 300

export const dayOf = (now: number) => Math.floor(now / 86_400_000)

export function newSave(looks: Looks, town: string, now: number): Save {
  return {
    v: 1,
    began: now,
    looks,
    home: town,
    place: town,
    spot: [0, 0, 0],
    coins: START_COINS,
    earned: 0,
    score: 0,
    waited: 0,
    kit: ['first-camera'],
    camera: 'first-camera',
    lens: '',
    film: { left: 0, rolls: 0, shots: [] },
    best: {},
    maps: [],
    towns: [town],
    stamps: [town.slice(0, 2)],
    unsold: [],
    today: { day: dayOf(now), sold: {}, jobs: {} },
    tally: {},
    done: {},
    counts: { photos: 0, flights: 0, hours: 0, jobs: 0, rolls: 0, casts: 0 },
    receipt: [],
    steps: [],
    last: 0,
  }
}

/** Three jobs for a real day, the same for everybody with the kit to do them. */
export function jobsOn(day: number, jobs: JobSeed[], kit: string[]): JobSeed[] {
  const able = jobs.filter(
    ({ rule }) =>
      (!rule.includes('group=Fish') || kit.some((id) => id.endsWith('-rod'))) &&
      (!rule.includes('film=') || kit.includes('film-camera')),
  )
  const seed = hashOf('jobs')
  return able.sort((a, b) => at(seed, day, hashOf(a.id)) - at(seed, day, hashOf(b.id))).slice(0, 3)
}

// Rules, as jobs and achievements write them: `photo group=Bird stars=3 times=10`

export type Rule = { what: string; of: string[]; needs: Record<string, string>; times: number }
export function ruleFrom(text: string): Rule {
  const [what = '', ...parts] = text.split(' ')
  const needs: Record<string, string> = {}
  const of: string[] = []
  for (const part of parts) {
    const [name = '', value] = part.split('=')
    if (value === undefined) of.push(name)
    else needs[name] = value
  }
  const { times = '1', ...rest } = needs
  return { what, of, needs: rest, times: what === 'each' ? of.length : Number(times) }
}

/** What's true of a photo, for rules to look at */
export type Facts = {
  seen: { animal: AnimalSeed; stars: number; isNew: boolean; cm: number }[]
  when: When
  home: string
  season: string
  film: boolean
}

const words = (text: string) => text.replaceAll('-', ' ')

/** Whether one photo counts towards a rule. */
export function counts({ what, needs }: Rule, facts: Facts): boolean {
  if (what !== 'photo') return false
  const { many, when, home, season, film, ...own } = needs
  if (many && facts.seen.length < Number(many)) return false
  if (when && facts.when !== when) return false
  if (home && facts.home !== home) return false
  if (season && facts.season !== season) return false
  if (film && !facts.film) return false
  return facts.seen.some(
    ({ animal, stars, isNew, cm }) =>
      (!own.group || animal.group === own.group) &&
      (!own.rarity || animal.rarity === words(own.rarity)) &&
      (!own.stars || stars >= Number(own.stars)) &&
      (!own.new || isNew) &&
      (!own.cm || cm >= Number(own.cm)),
  )
}

/** How far along an achievement is, from everything saved so far. */
export function progressOf(
  { id, rule }: Pick<AchievementSeed, 'id' | 'rule'>,
  save: Save,
  animals: Map<string, AnimalSeed>,
): [number, number] {
  const parsed = ruleFrom(rule)
  const { what, of, needs, times } = parsed
  const own = Object.keys(save.best)
  const n = {
    photo: () => save.tally[id] ?? 0,
    each: () => of.filter((each) => save.best[each]).length,
    species: () =>
      own.filter((each) => {
        const animal = animals.get(each)
        if (!animal) return false
        const named = new RegExp(`\\b(${needs.word})s?\\b`, 'i')
        return (
          (!needs.group || animal.group === needs.group) &&
          (!needs.word || named.test(animal.name.replaceAll('-', ' ')))
        )
      }).length,
    maps: () => save.maps.length,
    towns: () => save.towns.length,
    nations: () =>
      new Set(save.maps.filter((map) => map.startsWith('GB-')).map((map) => map.slice(0, 6))).size,
    stamps: () => Number(save.stamps.includes(needs.of ?? '')),
    earned: () => save.earned,
  }[what]
  return [Math.min(times, n?.() ?? save.counts[what as keyof Save['counts']] ?? 0), times]
}

/** Something to tell the player about */
export type News = { kind: 'job' | 'achievement' | 'steps' | 'tenth'; id: string; pay: number }

export type Rules = {
  jobs: JobSeed[]
  achievements: AchievementSeed[]
  animals: Map<string, AnimalSeed>
}

export function pay(save: Save, coins: number) {
  save.coins += coins
  save.earned += coins
}

/** Count a photo towards jobs and achievements, and keep it if it's the best of its species. */
export function record(save: Save, photo: Photo, facts: Omit<Facts, 'film'>, rules: Rules): News[] {
  const news: News[] = []
  const all: Facts = { ...facts, film: photo.film }
  for (const job of jobsOn(save.today.day, rules.jobs, save.kit)) {
    const rule = ruleFrom(job.rule)
    const before = save.today.jobs[job.id] ?? 0
    if (before >= rule.times || !counts(rule, all)) continue
    save.today.jobs[job.id] = before + 1
    if (before + 1 < rule.times) continue
    save.counts.jobs++
    pay(save, job.pay)
    news.push({ kind: 'job', id: job.id, pay: job.pay })
  }
  for (const { id, rule } of rules.achievements)
    if (!save.done[id] && counts(ruleFrom(rule), all)) save.tally[id] = (save.tally[id] ?? 0) + 1

  for (const { id, points, stars } of photo.seen) {
    const before = save.best[id]
    const cm = photo.fish?.cm
    save.score += Math.max(0, points - (before?.points ?? 0))
    save.best[id] = {
      points: Math.max(points, before?.points ?? 0),
      stars: Math.max(stars, before?.stars ?? 0),
      times: (before?.times ?? 0) + 1,
      n: before && before.points >= points ? before.n : photo.n,
      ...(cm ? { cm: Math.max(cm, before?.cm ?? 0) } : {}),
    }
    if (!before) pay(save, NEW_PAY)
    if (before || Object.keys(save.best).length % 10) continue
    pay(save, TENTH_PAY)
    news.push({ kind: 'tenth', id: String(Object.keys(save.best).length), pay: TENTH_PAY })
  }
  save.unsold.push({
    n: photo.n,
    seen: photo.seen.map(({ id, points }) => [id, points]),
    bonus:
      photo.points /
        Math.max(
          1,
          photo.seen.reduce((sum, each) => sum + each.points, 0),
        ) -
      1,
  })
  save.unsold.splice(0, save.unsold.length - MOST_UNSOLD)
  return news
}

/** Give any achievements that are now complete. Call it after anything changes. */
export function award(save: Save, rules: Rules, now: number): News[] {
  const news: News[] = []
  for (const each of rules.achievements) {
    if (save.done[each.id]) continue
    const [n, times] = progressOf(each, save, rules.animals)
    if (n < times) continue
    save.done[each.id] = now
    delete save.tally[each.id]
    news.push({ kind: 'achievement', id: each.id, pay: 0 })
  }
  return news
}

/** Tick off one of the first steps. */
export function step(save: Save, id: (typeof STEPS)[number]): News[] {
  if (save.steps.includes(id)) return []
  save.steps.push(id)
  if (save.steps.length < STEPS.length) return []
  pay(save, STEPS_PAY)
  return [{ kind: 'steps', id: 'steps', pay: STEPS_PAY }]
}

/** The picture desk pays less for each photo of the same species in a day. */
const AGAIN = [1, 0.5, 0.25]

/** What every unsold photo earns now, in the order they were taken. */
export function worthOf(save: Pick<Save, 'unsold' | 'today'>): {
  coins: number[]
  sold: Record<string, number>
} {
  const sold = { ...save.today.sold }
  const coins = save.unsold.map(({ seen, bonus }) => {
    let sum = 0
    for (const [id, points] of seen) {
      sum += points * (AGAIN[sold[id] ?? 0] ?? 0.1)
      sold[id] = (sold[id] ?? 0) + 1
    }
    return Math.max(1, Math.round(sum * (1 + bonus)))
  })
  return { coins, sold }
}
