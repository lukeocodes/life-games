import type { AchievementSeed, AnimalSeed, JobSeed, KitSeed } from '../seeds/types.ts'
import { at, hashOf } from '../world/random.ts'
import { clothesBefore, countClothes } from './clothes.ts'
import type { When } from './meet.ts'
import type { Quest } from './quests.ts'
import type { Seen } from './score.ts'
import { newTrips, type Trips } from './trips.ts'

/**
 * How someone looks, and what they're wearing. Each is a choice from `CHOICES` in
 * `src/art/person.ts`, or several with spaces between them.
 */
export type Looks = Record<string, string>

/** An animal in a saved photo, with enough to draw it again */
export type Snapped = Omit<Seen, 'who'> & { seed: number; spot: [string, number, number] }

/** A photo in the album. It never changes, and it's drawn again each time someone looks at it. */
export type Photo = {
  n: number
  /** When it was taken, in real time */
  at: number
  map: string
  /** The edition of the map it was taken on, if it wasn't the first */
  land?: number
  day: number
  hour: number
  x: number
  y: number
  /** How wide it is. It's a quarter less high, or a third more if it's portrait */
  w: number
  portrait?: true
  /** Where they stood, because whatever they were under or behind is drawn faintly */
  from?: [x: number, y: number]
  camera: string
  film: boolean
  seen: Snapped[]
  points: number
  /** Exactly which animals are in it. The same ones again don't count again. */
  who?: string
  /** For a catch: how long it was, who's holding it, and where they stood */
  fish?: { cm: number; looks: Looks; at?: [x: number, y: number] }
}

/**
 * A photo at the picture desk: its points for each species, how much of the first-capture bonus
 * each gets from 0 to 1, and what it earns on top
 */
export type Unsold = {
  n: number
  seen: [id: string, points: number, first?: number][]
  bonus: number
}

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
  /** Everything they own, clothes too */
  kit: string[]
  /** What they had on before clothes were things to own. It's empty for anyone who started since */
  clothes: Looks
  camera: string
  lens: string
  /** Photos left on the roll in the film camera, and rolls not used yet */
  film: { left: number; rolls: number; shots: Photo[] }
  best: Record<string, Best>
  /** Species they've seen but not photographed yet */
  met: string[]
  maps: string[]
  towns: string[]
  stamps: string[]
  /** The lines on their world map */
  trips: Trips
  unsold: Unsold[]
  /** What starts again each real day */
  today: { day: number; sold: Record<string, number>; jobs: Record<string, number> }
  /** How far along each achievement is, and when each was earned */
  tally: Record<string, number>
  done: Record<string, number>
  counts: Record<'photos' | 'flights' | 'hours' | 'jobs' | 'rolls' | 'casts', number>
  /** Bought since they came into this shop, so it can all go back */
  receipt: string[]
  /** What each numbered slot holds, or nothing */
  slots: string[]
  /** Things they own but have put away, such as a torch that's off */
  off: string[]
  /** The photos taken lately: who was in each, its number, and its points */
  taken: [who: string, n: number, points: number][]
  quest: Quests
  /** How many fish they've caught at each spot lately, such as `GB-ENG-07:58`, and when the last was */
  fished: Record<string, [many: number, at: number]>
  /** When their last photo was taken */
  last: number
}

/** The lead they're following, or the ones they can choose from, and those they've finished */
export type Quests = {
  done: number
  /** Changes each time they turn some leads down, so that the next ones are different */
  tries: number
  now?: Quest | undefined
  offers: Quest[]
  log: { title: string; theme: string; place: string; at: number }[]
  /** Journeys already paid for: `from>to` */
  tickets: string[]
}

export const SLOTS = 8
/** Things that go on and off, and what can go in a slot */
export const SWITCHED = ['red-torch', 'bicycle', 'hide']
export const fitsSlot = ({ id, kind }: { id: string; kind: string }) =>
  kind === 'camera' ||
  kind === 'lens' ||
  kind === 'rod' ||
  id === 'binoculars' ||
  SWITCHED.includes(id)

export const START_COINS = 100
/** Paid at the picture desk for the first photo of each species */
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
    kit: ['first-camera', 'glasses'],
    clothes: {},
    camera: 'first-camera',
    lens: '',
    film: { left: 0, rolls: 0, shots: [] },
    best: {},
    met: [],
    maps: [],
    towns: [town],
    stamps: [town.slice(0, 2)],
    trips: newTrips(town),
    unsold: [],
    today: { day: dayOf(now), sold: {}, jobs: {} },
    tally: {},
    done: {},
    counts: { photos: 0, flights: 0, hours: 0, jobs: 0, rolls: 0, casts: 0 },
    receipt: [],
    slots: ['first-camera', ...Array(SLOTS - 1).fill('')],
    off: [],
    taken: [],
    quest: { done: 0, tries: 0, offers: [], log: [], tickets: [] },
    fished: {},
    last: 0,
  }
}

/** Bring a save from an older version up to date. */
export function migrate(save: Save): Save {
  const old = save as Partial<Save> & { steps?: string[] }
  if (!old.slots) {
    const own = save.kit.filter((id) => SWITCHED.includes(id) || /camera|lens|rod|binoc/.test(id))
    save.slots = Array.from({ length: SLOTS }, (_, i) => own[i] ?? '')
    // They worked without being worn before, so put them on
    if (save.kit.includes('quiet-boots')) save.looks.feet = 'quiet-boots'
    if (save.kit.includes('camouflage')) save.looks.coat = 'camouflage-jacket'
  }
  if (!old.clothes) {
    save.clothes = clothesBefore(save.looks)
    save.kit.push('glasses')
    // Scarves and beads had the same colour as a hat
    if (save.looks.hatColour) save.looks.scarfColour ??= save.looks.hatColour
  }
  save.off ??= []
  save.taken ??= []
  save.met ??= []
  save.fished ??= {}
  save.quest ??= { done: 0, tries: 0, offers: [], log: [], tickets: [] }
  // Earlier journeys weren't kept, so their lines start from the town they're in now, if they're in one
  save.trips ??= newTrips(save.towns.includes(save.place) ? save.place : '')
  delete old.steps
  return save
}

/** How far through a job they are today, and how far it goes */
export function progressOfJob(
  { id, rule }: Pick<JobSeed, 'id' | 'rule'>,
  today: Save['today'],
): [done: number, all: number] {
  const { times } = ruleFrom(rule)
  return [Math.min(times, today.jobs[id] ?? 0), times]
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
  /** The map, town or sea it was taken on */
  place: string
}

const words = (text: string) => text.replaceAll('-', ' ')

/** Whether one photo counts towards a rule. */
export function counts({ what, needs }: Rule, facts: Facts): boolean {
  if (what !== 'photo') return false
  const { many, when, home, season, film, at: place, ...own } = needs
  if (many && facts.seen.length < Number(many)) return false
  if (when && facts.when !== when) return false
  if (home && facts.home !== home) return false
  if (season && facts.season !== season) return false
  if (film && !facts.film) return false
  if (place && facts.place !== place) return false
  return facts.seen.some(
    ({ animal, stars, isNew, cm }) =>
      (!own.id || animal.id === own.id) &&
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
  { animals, kit }: Pick<Rules, 'animals' | 'kit'>,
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
    clothes: () => countClothes(save, kit),
  }[what]
  return [Math.min(times, n?.() ?? save.counts[what as keyof Save['counts']] ?? 0), times]
}

/** Something to tell the player about */
export type News = {
  kind: 'job' | 'achievement' | 'quest' | 'step' | 'tenth'
  id: string
  pay: number
  /** Clothes that came with it */
  gift?: string
}

export type Rules = {
  jobs: JobSeed[]
  achievements: AchievementSeed[]
  animals: Map<string, AnimalSeed>
  kit: Map<string, KitSeed>
}

export function pay(save: Save, coins: number) {
  save.coins += coins
  save.earned += coins
}

/** How a photo compares with those already taken of exactly the same animals. */
export function againOf(
  save: Pick<Save, 'taken'>,
  who: string | undefined,
  points: number,
): 'new' | 'better' | 'same' {
  const before = who && save.taken.find(([each]) => each === who)
  return !before ? 'new' : points > before[2] ? 'better' : 'same'
}

/** Remembers this many photos. Animals move on long before anyone takes that many. */
const REMEMBERS = 160

/**
 * Count a photo towards jobs and achievements, and keep it if it's the best of its species. Each
 * animal, and each group of them, counts once. A better photo of the same ones takes the place of
 * the first, and earns nothing on top.
 */
export function record(save: Save, photo: Photo, facts: Omit<Facts, 'film'>, rules: Rules): News[] {
  const news: News[] = []
  const all: Facts = { ...facts, film: photo.film }
  const again = againOf(save, photo.who, photo.points)
  if (again !== 'new') {
    const before = save.taken.find(([who]) => who === photo.who)
    if (again === 'same' || !before) return news
    const unsold = save.unsold.find(({ n }) => n === before[1])
    if (unsold) {
      const first = new Map(unsold.seen.map(([id, , share]) => [id, share]))
      unsold.n = photo.n
      unsold.seen = photo.seen.map(({ id, points }) => [id, points, first.get(id) ?? 0])
      unsold.bonus = bonusIn(photo)
    }
    before[1] = photo.n
    before[2] = photo.points
    for (const each of photo.seen) keepBest(save, photo, each, 0)
    return news
  }
  if (photo.who) {
    save.taken.push([photo.who, photo.n, photo.points])
    save.taken.splice(0, save.taken.length - REMEMBERS)
  }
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

  // The bonus for a first capture is halved when others share the photo
  const firsts = new Map(
    photo.seen.map(({ id }) => [id, save.best[id] ? 0 : photo.seen.length > 1 ? 0.5 : 1]),
  )
  for (const each of photo.seen) {
    const { id } = each
    const before = save.best[id]
    save.met = save.met.filter((each) => each !== id)
    keepBest(save, photo, each, 1)
    if (before || Object.keys(save.best).length % 10) continue
    pay(save, TENTH_PAY)
    news.push({ kind: 'tenth', id: String(Object.keys(save.best).length), pay: TENTH_PAY })
  }
  save.unsold.push({
    n: photo.n,
    seen: photo.seen.map(({ id, points }) => [id, points, firsts.get(id) ?? 0]),
    bonus: bonusIn(photo),
  })
  save.unsold.splice(0, save.unsold.length - MOST_UNSOLD)
  return news
}

/** What a photo earns on top, for company or for being on film */
const bonusIn = (photo: Photo) =>
  photo.points /
    Math.max(
      1,
      photo.seen.reduce((sum, each) => sum + each.points, 0),
    ) -
  1

function keepBest(save: Save, photo: Photo, { id, points, stars }: Snapped, more: number) {
  const before = save.best[id]
  const cm = photo.fish?.cm
  save.score += Math.max(0, points - (before?.points ?? 0))
  save.best[id] = {
    points: Math.max(points, before?.points ?? 0),
    stars: Math.max(stars, before?.stars ?? 0),
    times: (before?.times ?? 0) + more,
    n: before && before.points >= points ? before.n : photo.n,
    ...(cm ? { cm: Math.max(cm, before?.cm ?? 0) } : {}),
  }
}

/** Give any achievements that are now complete. Call it after anything changes. */
export function award(save: Save, rules: Rules, now: number): News[] {
  const news: News[] = []
  for (const each of rules.achievements) {
    if (save.done[each.id]) continue
    const [n, times] = progressOf(each, save, rules)
    if (n < times) continue
    save.done[each.id] = now
    delete save.tally[each.id]
    const gift = giveGift(save, each)
    news.push({ kind: 'achievement', id: each.id, pay: 0, ...(gift ? { gift } : {}) })
  }
  return news
}

/** Give them the clothes that come with an achievement, if there are any they haven't got. */
export function giveGift(save: Save, { id, gift }: AchievementSeed): string | undefined {
  if (!gift || !save.done[id] || save.kit.includes(gift)) return
  save.kit.push(gift)
  return gift
}

/** A species someone has already caught on camera earns this share of its points. */
export const AFTER = 0.3
/** After this many of a species in a day, the picture desk has seen enough of them. */
const PLENTY = 5

export type Price = {
  coins: number
  /** What it would earn if nothing in it was on the desk's list, and wasn't new either */
  base: number
  /** Coins on top for first photos */
  first: number
}

/**
 * What some photos earn now, in the order they were taken. `times` says how much more than its
 * ordinary value the picture desk is paying for a species.
 */
export function worthOf(
  { unsold, today }: Pick<Save, 'unsold' | 'today'>,
  times: (id: string) => number = () => 1,
): { prices: Price[]; total: number; sold: Record<string, number> } {
  const sold = { ...today.sold }
  const prices = unsold.map(({ seen, bonus }) => {
    let [sum, base, first] = [0, 0, 0]
    for (const [id, points, share = 1] of seen) {
      const after = (sold[id] ?? 0) < PLENTY ? AFTER : AFTER / 3
      const value = points * (after + (1 - after) * share)
      base += value
      sum += value * times(id)
      first += NEW_PAY * share
      sold[id] = (sold[id] ?? 0) + 1
    }
    const whole = (n: number) => Math.max(1, Math.round(n * (1 + bonus)))
    return { coins: whole(sum) + first, base: whole(base), first }
  })
  return { prices, total: prices.reduce((all, { coins }) => all + coins, 0), sold }
}
