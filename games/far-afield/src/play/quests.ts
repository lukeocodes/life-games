import type { AnimalSeed } from '../seeds/types.ts'
import { at as chance, hashOf } from '../world/random.ts'
import { type Guide, whereIs } from './data.ts'
import { livesOn } from './meet.ts'
import { isQuarry } from './nature.ts'
import { counts, type Facts, type News, pay, ruleFrom, type Save } from './save.ts'
import { isSong, type SpotKind } from './spots.ts'
import { type Way, waysFrom } from './ways.ts'
import { aNamed, many, placeName, plain, sizeWords, whereWords } from './words.ts'

/**
 * Everybody's own line of quests. A quest, or a lead, is made up on the spot from where someone
 * is, what they carry and what they've photographed. There's never a delivery, and never ten of
 * anything: each step is somewhere to go or something to see once. When one ends they choose from
 * a few more, so no two lines go the same way, and any journey that costs money is already paid
 * for. New countries join in by themselves when they open.
 */

export type QuestStep = {
  /** `at place`, `sell`, or a photo rule like the ones for jobs */
  rule: string
  words: string
  /** Where to go for it */
  place: string
  /** The species that will be there for them */
  target?: string
}
export type Quest = {
  id: string
  theme: string
  title: string
  story: string
  steps: QuestStep[]
  /** The step they're on */
  step: number
  pay: number
  /** Journeys it pays for: `from>to` */
  tickets: string[]
  passport?: boolean
}

type Draft = Pick<Quest, 'title' | 'story' | 'steps'> & { bonus?: number }
export type Asking = {
  guide: Guide
  save: Save
  player: string
  /** The kinds of spot there are on a map */
  kindsOn: (place: string) => Set<SpotKind>
}
type Making = Asking & {
  ways: Map<string, Way>
  roll: (limit: number) => number
  pick: <T>(from: T[]) => T | undefined
}

/** How many leads they choose from */
export const CHOICE = 3
/** Finished quests before a lead can take them to another country */
const ABROAD_AFTER = 2

const nameOf = (guide: Guide, id: string) => placeName(whereIs(guide, id)?.name ?? id)
const strength = (guide: Guide, kit: string[], kind: string) =>
  Math.max(
    0,
    ...kit.map((id) => (guide.kit.get(id)?.kind === kind ? (guide.kit.get(id)?.strength ?? 0) : 0)),
  )

/** Everything on a map that they could find and photograph with what they have */
function within(
  { guide, save, kindsOn }: Making,
  place: string,
  test: (animal: AnimalSeed) => boolean,
): AnimalSeed[] {
  const where = whereIs(guide, place)
  if (!where) return []
  const { kit } = save
  const kinds = [...kindsOn(place)]
  const rod = strength(guide, kit, 'rod')
  return livesOn(guide.animalsIn(guide.placeOf(place)), where, kinds).filter((animal) => {
    const { seen, cm, fight } = animal
    if (!isQuarry(animal)) return false
    if (seen === 'rod' ? fight > rod : cm < (kit.includes('close-lens') ? 2 : 28)) return false
    if (seen === 'binoculars' && !kit.includes('binoculars')) return false
    return test(animal)
  })
}

/** Every map they could get to, the fewest legs away first */
const nearest = ({ guide, ways }: Making, from: string): string[] => {
  const beside = new Set(guide.maps.get(from)?.nextTo.map(({ to }) => to))
  const far = (id: string) => (beside.has(id) ? 0 : (ways.get(id)?.legs.length ?? 99))
  return [...guide.maps.keys()]
    .filter((id) => !guide.seas.has(id) && guide.placeOf(id) === guide.placeOf(from))
    .sort((a, b) => far(a) - far(b))
}

const go = (guide: Guide, place: string): QuestStep => ({
  rule: `at ${place}`,
  words: `Go to ${nameOf(guide, place)}`,
  place,
})
const find = (animal: AnimalSeed, place: string, words: string, more = ''): QuestStep => ({
  rule: `photo id=${animal.id} at=${place}${more}`,
  words,
  place,
  target: animal.id,
})
const BONUS: Record<string, number> = { Uncommon: 40, Rare: 120 }
const last = (name: string) => name.toLowerCase().split(/[ -]/).at(-1) ?? ''

type Theme = (making: Making, place: string) => Draft | undefined
const THEMES: Record<string, Theme> = {
  /** Somewhere after sunset, when different things are about */
  dark(making, place) {
    const { guide, save, pick, roll } = making
    const animal = pick(
      within(making, place, (each) => each.active.includes('night') && !save.best[each.id]),
    )
    if (!animal) return
    const where = nameOf(guide, place)
    return {
      title: ['The night shift', 'After the last bus', 'Lights out'][roll(3)] ?? '',
      story: `Most people have only ever seen ${where} by day. Something ${sizeWords(animal)} comes out once the light has gone, ${whereWords({ ...animal, active: [] })}. Stay up and find it.`,
      steps: [
        go(guide, place),
        find(animal, place, `After dark, photograph ${aNamed(animal.name)}`, ' when=night'),
      ],
      bonus: BONUS[animal.rarity] ?? 0,
    }
  },

  /** The hour either side of the sun */
  dawn(making, place) {
    const { guide, save, pick, roll } = making
    const animal = pick(
      within(making, place, (each) => {
        const { active } = each
        return (active.includes('dusk') || active.includes('any')) && !save.best[each.id]
      }),
    )
    if (!animal) return
    return {
      title: ['First light', 'The golden hour', 'Long shadows'][roll(3)] ?? '',
      story: `Photographers love the hour when the sun sits on the horizon, and so do plenty of animals. Catch ${aNamed(animal.name)} in it, at dawn or at dusk.`,
      steps: [
        go(guide, place),
        find(animal, place, `At dawn or dusk, photograph ${aNamed(animal.name)}`, ' when=dusk'),
      ],
      bonus: BONUS[animal.rarity] ?? 0,
    }
  },

  /** Something unusual, and only a description of it */
  rumour(making, place) {
    const { guide, save, pick, roll } = making
    const animal = pick(
      within(making, place, (each) => each.rarity !== 'Common' && !save.best[each.id]),
    )
    if (!animal) return
    const where = nameOf(guide, place)
    return {
      title: ['Nobody believes them', 'A blurry photograph', 'What was that?'][roll(3)] ?? '',
      story: `Someone came back from ${where} with a blurry photo and a good story. They saw it ${whereWords(animal)}. It was ${sizeWords(animal)}, about ${sizeOf(animal.cm)} long, and gone in a second. Go and find out what it was.`,
      steps: [
        go(guide, place),
        find(animal, place, `Look ${whereWords(animal)}, and photograph what they saw`),
      ],
      bonus: BONUS[animal.rarity] ?? 0,
    }
  },

  /** Two relatives that live apart */
  family(making, place) {
    const { save, pick, ways } = making
    const near = within(making, place, () => true)
    const others = nearest(making, place).filter((id) => id !== place && ways.has(id))
    for (const id of others.slice(0, 5)) {
      const pairs = within(making, id, (each) => !save.best[each.id]).flatMap((b) =>
        near
          .filter((a) => a.id !== b.id && a.group === b.group && last(a.name) === last(b.name))
          .map((a) => [a, b] as const),
      )
      const pair = pick(pairs)
      if (!pair) continue
      const [a, b] = pair
      const kind = last(a.name)
      return {
        title: `Meet the ${many(kind)}`,
        story: `The ${plain(a.name)} and the ${plain(b.name)} are both ${many(kind)}, but they live their own way. Photograph one of each, a map apart, and look at them side by side in your album.`,
        steps: [
          find(a, place, `Photograph ${aNamed(a.name)}`),
          find(b, id, `Photograph ${aNamed(b.name)}, its relative`),
        ],
        bonus: 40,
      }
    }
    return
  },

  /** One they've met, done properly this time */
  portrait(making, place) {
    const { guide, save, pick } = making
    const longer = save.kit.includes('long-lens')
    const animal = pick(
      within(making, place, ({ id, cm }) => {
        const stars = save.best[id]?.stars ?? 3
        return stars < 2 || (stars < 3 && (longer || cm > 70))
      }),
    )
    if (!animal) return
    const stars = (save.best[animal.id]?.stars ?? 1) + 1
    return {
      title: `Portrait of ${aNamed(animal.name)}`,
      story: `You’ve met ${aNamed(animal.name)}, but your best photo of one only has ${stars === 2 ? 'one star' : 'two stars'}. A good portrait takes patience: keep the wind in your face, creep in, and wait until it stands clear.`,
      steps: [
        find(
          animal,
          place,
          `Take a photo of ${aNamed(animal.name)} with ${stars === 2 ? 'two stars' : 'three stars'}. You’ll find them in ${nameOf(guide, place)}`,
          ` stars=${stars}`,
        ),
      ],
      bonus: 30,
    }
  },

  /** A map they've never set foot on */
  ground(making, place) {
    const { guide, save, pick, roll } = making
    if (save.maps.includes(place)) return
    const fresh = within(making, place, ({ id }) => !save.best[id])
    if (fresh.length < 8) return
    const animal = pick(fresh)
    if (!animal) return
    const where = nameOf(guide, place)
    return {
      title: ['Off the page', 'A blank on the map', 'New ground'][roll(3)] ?? '',
      story: `Your map has nothing on it for ${where}. ${fresh.length} species you’ve never photographed live there. Find any one of them, then the one everybody asks about.`,
      steps: [
        go(guide, place),
        {
          rule: `photo new=1 at=${place}`,
          words: 'Photograph anything there that’s new to you',
          place,
        },
        find(animal, place, `Photograph ${aNamed(animal.name)}. Look ${whereWords(animal)}`),
      ],
      bonus: 40,
    }
  },

  /** On foot from one map to the next, to see what changes */
  trail(making, place) {
    const { guide, save, pick } = making
    const next = guide.maps
      .get(place)
      ?.nextTo.map(({ to }) => to)
      .filter((id) => guide.maps.has(id))
    const to = pick(next ?? [])
    if (!to) return
    const a = pick(within(making, place, ({ id }) => !save.best[id]))
    const b = pick(within(making, to, ({ id }) => id !== a?.id && !save.best[id]))
    if (!a || !b) return
    return {
      title: `The road to ${nameOf(guide, to)}`,
      story: `Set out from ${nameOf(guide, place)} and keep walking until you’re in ${nameOf(guide, to)}. Take one good photo on the way, and another when you get there.`,
      steps: [
        go(guide, place),
        find(a, place, `Before you leave, photograph ${aNamed(a.name)}`),
        go(guide, to),
        find(b, to, `Now find ${aNamed(b.name)}. Look ${whereWords(b)}`),
      ],
      bonus: 50,
    }
  },

  /** Birds, for anyone with binoculars */
  wings(making, place) {
    const { guide, save, pick, roll } = making
    if (!save.kit.includes('binoculars')) return
    const animal = pick(
      within(making, place, ({ id, seen }) => seen === 'binoculars' && !save.best[id]),
    )
    if (!animal) return
    return {
      title: ['A song with no singer', 'Heard, not seen', 'Up there somewhere'][roll(3)] ?? '',
      story: `Everyone who walks through ${nameOf(guide, place)} hears it, and hardly anyone sees what’s singing. Follow the notes, find ${aNamed(animal.name)}, and get it on camera before it flies.`,
      steps: [
        go(guide, place),
        find(animal, place, `Spot ${aNamed(animal.name)} with binoculars, then photograph it`),
      ],
      bonus: 30 + (BONUS[animal.rarity] ?? 0),
    }
  },

  /** Something under the water, for anyone with a rod */
  line(making, place) {
    const { guide, save, pick, roll } = making
    if (!strength(guide, save.kit, 'rod')) return
    const animal = pick(within(making, place, ({ id, seen }) => seen === 'rod' && !save.best[id]))
    if (!animal) return
    return {
      title: ['Under the surface', 'Something in the water', 'A patient morning'][roll(3)] ?? '',
      story: `You can’t photograph a ${last(animal.name)} from the bank. There’s ${plain(animal.name)} in ${nameOf(guide, place)}, ${whereWords(animal)}. Land one and have your picture taken with it.`,
      steps: [go(guide, place), find(animal, place, `Catch ${aNamed(animal.name)}`)],
      bonus: 30 + (BONUS[animal.rarity] ?? 0),
    }
  },

  /** Out to sea, in a boat that's paid for */
  sea(making, place) {
    const { guide, save, pick, ways } = making
    const towns = guide.world.towns.filter(({ map, id }) => map === place && ways.has(id))
    const seas = towns.flatMap(({ id }) => guide.seasFrom(id))
    const sea = pick(seas.filter(({ reach }) => reach === 'inshore' || save.maps.length > 8))
    if (!sea) return
    const animal = pick(within(making, sea.id, ({ id, seen }) => seen === 'boat' && !save.best[id]))
    if (!animal) return
    return {
      title: `Out past ${nameOf(guide, sea.town)} harbour`,
      story: `A boat’s waiting for you at ${nameOf(guide, sea.town)}, and it’s paid for. Go where you can’t see the bottom, watch the surface, and see what comes up to look at you.`,
      steps: [
        {
          ...go(guide, sea.id),
          words: `Sail to ${nameOf(guide, sea.id)} from ${nameOf(guide, sea.town)}`,
        },
        find(animal, sea.id, `Photograph ${aNamed(animal.name)} at sea`),
      ],
      bonus: 60 + (BONUS[animal.rarity] ?? 0),
    }
  },

  /** The same kind of animal, a world away */
  abroad(making, place) {
    const { guide, save, pick, roll } = making
    const met = new Map(
      Object.keys(save.best).flatMap((id) => {
        const animal = guide.animals.get(id)
        return animal ? [[`${animal.group} ${last(animal.name)}`, animal] as const] : []
      }),
    )
    const all = within(making, place, ({ id }) => !save.best[id])
    const kin = pick(all.filter(({ name, group }) => met.has(`${group} ${last(name)}`)))
    const animal = kin ?? pick(all)
    if (!animal) return
    const home = met.get(`${animal.group} ${last(animal.name)}`)
    const called = guide.world.places.find(({ id }) => id === guide.placeOf(place))?.name ?? ''
    const country = /^(United|Netherlands|Bahamas|Gambia|Philippines|Maldives|Seychelles)/.test(
      called,
    )
      ? `the ${called}`
      : called
    const where = nameOf(guide, place)
    return {
      title: kin
        ? `Another ${last(animal.name)}, another country`
        : (['A long way from home', 'One ticket'][roll(2)] ?? ''),
      story: kin
        ? `You’ve photographed ${aNamed(home?.name ?? '')}. ${country.replace(/^t/, 'T')} has its own: the ${plain(animal.name)}. Your ticket’s paid for, there and back. Go and see how the other one lives.`
        : `There’s a ticket to ${country} with your name on it, there and back. Get to ${where} and find ${aNamed(animal.name)}. After that, stay as long as you like.`,
      steps: [
        go(guide, place),
        find(animal, place, `Photograph ${aNamed(animal.name)}. Look ${whereWords(animal)}`),
      ],
      bonus: 150,
    }
  },
}

const sizeOf = (cm: number) =>
  cm < 100 ? `${Math.round(cm)} cm` : `${(Math.round(cm / 10) / 10).toLocaleString('en-GB')} m`

/** The first thing anyone does, wherever they start */
export function opening({ guide, save }: Asking): Quest {
  const town = guide.towns.get(save.place) ?? guide.towns.get(save.home)
  const map = town?.map ?? save.place
  return {
    id: 'opening',
    theme: 'opening',
    title: 'Your first picture',
    story: `You’ve just arrived in ${nameOf(guide, town?.id ?? map)} with one simple camera. Every photographer starts with whatever’s nearest, so look about you.`,
    steps: [
      {
        rule: 'photo',
        words: 'Follow the arrow to an animal in the street, and photograph it',
        place: town?.id ?? map,
      },
      { rule: 'sell', words: 'Sell your photo at the picture desk', place: town?.id ?? map },
      {
        ...go(guide, map),
        words: `Walk west out of the ${town?.kind ?? 'town'}, into ${nameOf(guide, map)}`,
      },
      {
        rule: `photo new=1 at=${map}`,
        words: 'Photograph something wild',
        place: map,
      },
    ],
    step: 0,
    pay: 100,
    tickets: [],
  }
}

/** A few leads to choose from: one close by, one further off, and one a long way away. */
export function leadsFor(asking: Asking): Quest[] {
  const { guide, save, player } = asking
  const { done, tries, log } = save.quest
  const seed = hashOf(`quest:${player}:${save.began}:${done}:${tries}`)
  let n = 0
  const roll = (limit: number) => chance(seed, n++, 3) % limit
  const making: Making = {
    ...asking,
    ways: waysFrom(guide, save.place, save),
    roll,
    pick: (from) => from[roll(Math.max(1, from.length))],
  }
  const here = guide.placeOf(save.place)
  const seen = new Set(log.map(({ place }) => place))
  const maps = [...guide.maps.keys()].filter((id) => !guide.seas.has(id) && making.ways.has(id))
  // Where they've been matters: places that are new to them come up more often
  const shuffled = maps
    .map((id) => ({
      id,
      order: roll(1000) + (save.maps.includes(id) ? 500 : 0) + (seen.has(id) ? 700 : 0),
      way: making.ways.get(id) as Way,
      home: guide.placeOf(id) === here,
    }))
    .sort((a, b) => a.order - b.order)
  const close = shuffled.filter(({ home, way }) => home && !way.price && way.legs.length < 3)
  const far = shuffled.filter(({ home, way }) => home && (way.price || way.legs.length > 1))
  const abroad = shuffled.filter(({ home }) => !home)
  const offers: Quest[] = []
  const lately = log.slice(-3).map(({ theme }) => theme)
  const add = (places: typeof shuffled, only?: string) => {
    const used = offers.flatMap(({ steps }) => steps.map(({ place }) => place))
    const themes = only
      ? [only]
      : Object.keys(THEMES)
          .filter((theme) => theme !== 'abroad' && !offers.some((each) => each.theme === theme))
          .map((theme) => ({ theme, order: roll(1000) + (lately.includes(theme) ? 1000 : 0) }))
          .sort((a, b) => a.order - b.order)
          .map(({ theme }) => theme)
    for (const theme of themes)
      for (const { id } of places.filter((each) => !used.includes(each.id)).slice(0, 6)) {
        const draft = THEMES[theme]?.(making, id)
        if (!draft) continue
        offers.push(finish(making, theme, draft, `${seed.toString(36)}${offers.length}`))
        return
      }
  }
  add(close)
  add(far.length ? far : close)
  if (done >= ABROAD_AFTER && abroad.length) add(abroad, 'abroad')
  while (offers.length < CHOICE) {
    const before = offers.length
    add(shuffled.filter(({ home }) => home))
    if (offers.length === before) break
  }
  return offers
}

/** Work out what it pays, and which journeys it covers. */
function finish({ guide, save, ways }: Making, theme: string, draft: Draft, id: string): Quest {
  const tickets = new Set<string>()
  let longest = 0
  for (const { place } of draft.steps) {
    const legs = ways.get(place)?.legs ?? []
    longest = Math.max(longest, legs.length)
    let from = save.place
    for (const { to, by, price } of legs) {
      if (price) tickets.add(`${from}>${to}`)
      if (price && by !== 'boat') tickets.add(`${to}>${from}`)
      from = to
    }
  }
  const { bonus = 0, ...rest } = draft
  const passport = draft.steps.some(
    ({ place }) => guide.placeOf(place) !== guide.placeOf(save.place),
  )
  return {
    id,
    theme,
    ...rest,
    step: 0,
    pay: 60 + 15 * draft.steps.length + 15 * Math.min(6, longest) + bonus,
    tickets: [...tickets],
    ...(passport && !save.kit.includes('passport') ? { passport } : {}),
  }
}

/** Whether everything that's left of a quest can still be done, now that maps and animals may have changed */
export function canFinish({ guide, kindsOn }: Asking, { steps, step }: Quest): boolean {
  return steps.slice(step).every(({ place, target }) => {
    const where = whereIs(guide, place)
    if (!where || !target) return !!where
    return livesOn(guide.animalsIn(guide.placeOf(place)), where, [...kindsOn(place)]).some(
      (animal) => animal.id === target && isQuarry(animal),
    )
  })
}

/** Follow one of the leads. */
export function follow(save: Save, id: string): boolean {
  const { quest } = save
  const chosen = quest.offers.find((each) => each.id === id)
  if (!chosen || quest.now) return false
  quest.now = chosen
  quest.offers = []
  // Tickets they haven't used yet, such as the way home, are still good
  quest.tickets = [...new Set([...quest.tickets, ...chosen.tickets])].slice(-12)
  if (chosen.passport && !save.kit.includes('passport')) save.kit.push('passport')
  return true
}

export type Happened = { sold?: true; photo?: Facts }

/** See whether what just happened finishes a step, or the whole quest. */
export function advance(asking: Asking, { sold, photo }: Happened, now: number): News[] {
  const { save } = asking
  const { quest } = save
  const { now: lead } = quest
  if (!lead) return []
  // One photo or one sale is worth one step
  let left = true
  const before = lead.step
  for (let step = lead.steps[lead.step]; step; step = lead.steps[lead.step]) {
    const rule = ruleFrom(step.rule)
    if (rule.what === 'at') {
      if (save.place !== rule.of[0]) break
    } else {
      const fits = rule.what === 'sell' ? sold : photo && counts(rule, photo)
      if (!fits || !left) break
      left = false
    }
    lead.step++
  }
  if (lead.step === before) return []
  if (lead.step < lead.steps.length)
    return [{ kind: 'step', id: lead.steps[lead.step]?.words ?? '', pay: 0 }]
  pay(save, lead.pay)
  quest.now = undefined
  quest.done++
  quest.tries = 0
  // The way home stays paid for, so nobody is stuck abroad
  quest.log.push({
    title: lead.title,
    theme: lead.theme,
    place: lead.steps.at(-1)?.place ?? save.place,
    at: now,
  })
  quest.log.splice(0, quest.log.length - 60)
  quest.offers = leadsFor(asking)
  return [{ kind: 'quest', id: lead.title, pay: lead.pay }]
}

/** The spot where a lead's animal waits for them, if they're on the right map for it. */
export function lureOf(
  guide: Guide,
  { quest, place }: Pick<Save, 'quest' | 'place'>,
  spots: { i: number; kind: SpotKind }[],
): { spot: number; animal: AnimalSeed } | undefined {
  const step = quest.now?.steps[quest.now.step]
  if (!step?.target || step.place !== place) return
  const animal = guide.animalsIn(guide.placeOf(place)).find(({ id }) => id === step.target)
  if (!animal) return
  const home = spots.filter(
    ({ kind }) => animal.home.includes(kind) && isSong(kind) === (animal.seen === 'binoculars'),
  )
  const spot = home[hashOf(`${quest.now?.id}:${quest.now?.step}`) % Math.max(1, home.length)]
  return spot && { spot: spot.i, animal }
}
