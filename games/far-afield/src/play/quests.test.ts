import { expect, it } from 'vitest'
import { gameData, readSeeds } from '../seeds/read'
import { guideTo, landAt, type Where, whereIs } from './data'
import {
  type Asking,
  advance,
  canFinish,
  follow,
  leadsFor,
  lureOf,
  opening,
  type Quest,
} from './quests'
import { newSave, ruleFrom, type Save } from './save'
import { type SpotKind, spotsOn } from './spots'
import { waysFrom, wayWords } from './ways'

const guide = guideTo(gameData(readSeeds()))
const kinds = new Map<string, ReturnType<typeof spotsOn>>()
const spots = (id: string) => {
  const where = whereIs(guide, id) as Where
  const known = kinds.get(id) ?? spotsOn(where, landAt(guide, where))
  kinds.set(id, known)
  return known
}
const kindsOn = (id: string) => new Set<SpotKind>(spots(id).map(({ kind }) => kind))
const START = Date.UTC(2026, 5, 1)

/** Play a line of quests to the end, doing each step as it asks and spending nothing. */
function playOut(player: string, town: string, many: number, choose: (from: Quest[]) => number) {
  const save: Save = newSave({}, town, START)
  const asking: Asking = { guide, save, player, kindsOn }
  save.quest.now = opening(asking)
  const been: string[] = []
  const told: Quest[] = []
  while (save.quest.done < many) {
    if (!save.quest.now) {
      const { offers } = save.quest
      expect(offers.length).toBeGreaterThan(1)
      expect(new Set(offers.map(({ theme }) => theme)).size).toBe(offers.length)
      expect(follow(save, offers[choose(offers) % offers.length]?.id ?? '')).toBe(true)
      advance(asking, {}, START)
      continue
    }
    const quest: Quest = save.quest.now
    if (told.at(-1) !== quest) told.push(quest)
    const step = quest.steps[quest.step]
    if (!step) throw new Error(quest.title)
    // Get there with the tickets it came with, and nothing else
    const way = waysFrom(guide, save.place, save).get(step.place)
    expect(way, `${save.place} to ${step.place}`).toBeDefined()
    for (const { to, price } of way?.legs ?? []) {
      if (price) expect(save.quest.tickets, quest.title).toContain(`${save.place}>${to}`)
      if (guide.placeOf(to) !== guide.placeOf(save.place)) expect(save.kit).toContain('passport')
      save.place = to
      if (!guide.towns.has(to) && !guide.seas.has(to) && !save.maps.includes(to)) save.maps.push(to)
      been.push(to)
    }
    if (step.target) {
      const lure = lureOf(guide, save, spots(step.place))
      expect(lure?.animal.id, `${step.target} on ${step.place}`).toBe(step.target)
    }
    const { needs } = ruleFrom(step.rule)
    const id =
      needs.id ?? guide.animalsIn(guide.placeOf(save.place)).find((a) => !save.best[a.id])?.id
    const animal = guide.animals.get(id ?? '')
    const at = quest.step
    const seen = animal
      ? [{ animal, stars: Number(needs.stars ?? 1), isNew: !save.best[animal.id], cm: animal.cm }]
      : []
    advance(
      asking,
      step.rule === 'sell'
        ? { sold: true }
        : step.rule.startsWith('photo')
          ? {
              photo: {
                seen,
                when: (needs.when ?? 'day') as 'day',
                home: '',
                season: '',
                film: false,
                place: save.place,
              },
            }
          : {},
      START,
    )
    if (animal) save.best[animal.id] ??= { points: 1, stars: 1, times: 1, n: 1 }
    expect(save.quest.now !== quest || quest.step > at, step.words).toBe(true)
  }
  return { been, told, save }
}

it('gives everyone their own way through, that never costs them anything', () => {
  const towns = guide.world.towns.map(({ id }) => id)
  const lines = Array.from({ length: 12 }, (_, n) => {
    let turn = n
    return playOut(`player-${n}`, towns[n % towns.length] ?? '', 14, () => turn++)
  })
  const routes = lines.map(({ been }) => been.join())
  expect(new Set(routes).size).toBe(lines.length)
  // They don't all end up in the same place
  expect(new Set(lines.map(({ save }) => save.place)).size).toBeGreaterThan(6)
  for (const { told } of lines) {
    // No deliveries, and never several of one thing
    for (const { steps, story } of told) {
      expect(story).not.toMatch(/undefined|deliver|\bfoxs\b/)
      for (const { rule, words } of steps) {
        expect(rule).not.toContain('times=')
        expect(words).not.toMatch(/undefined|NaN/)
      }
    }
    expect(new Set(told.map(({ theme }) => theme)).size).toBeGreaterThan(5)
  }
})

it('starts two players in the same town on different roads', () => {
  const [a, b] = ['one', 'two'].map((player) => playOut(player, 'GB-ENG-T1', 5, () => 1))
  expect(a?.been).not.toEqual(b?.been)
  expect(a?.told[1]?.title).not.toBe(b?.told[1]?.title)
})

it('takes anyone who says yes to it round every open country, and home again', () => {
  const abroad = (from: Quest[]) =>
    Math.max(
      0,
      from.findIndex(({ theme }) => theme === 'abroad'),
    )
  for (const town of ['GB-SCT-T2', 'KE-T2']) {
    const { save, been } = playOut('far', town, 8, abroad)
    const countries = been.map(guide.placeOf)
    expect(new Set(countries).size).toBe(guide.world.places.filter(({ open }) => open).length)
    expect(save.coins).toBeGreaterThan(300)
  }
})

it('offers different leads after some are turned down', () => {
  const save = newSave({}, 'KE-T1', START)
  const asking = { guide, save, player: 'x', kindsOn }
  const first = leadsFor(asking).map(({ title }) => title)
  save.quest.tries++
  expect(leadsFor(asking).map(({ title }) => title)).not.toEqual(first)
})

it('says how to get anywhere', () => {
  const ways = waysFrom(guide, 'GB-ENG-T1', { maps: [], kit: [] })
  for (const id of guide.maps.keys()) expect(ways.get(id), id).toBeDefined()
  expect(wayWords(guide, ways.get('GB-WLS-04') as never)).toBe(
    'Bus to Cardiff, then bus to Bannau Brycheiniog',
  )
})

it('knows when a quest was for an animal that has moved away', () => {
  const save = newSave({}, 'GB-ENG-T1', START)
  const asking: Asking = { guide, save, player: 'one', kindsOn }
  const quest = opening(asking)
  expect(canFinish(asking, quest)).toBe(true)
  const after = (target: string, place: string, step = 0) =>
    canFinish(asking, { ...quest, step, steps: [{ rule: 'photo', words: '', place, target }] })
  expect(after('red-fox', 'GB-ENG-07')).toBe(true)
  expect(after('lion', 'GB-ENG-07')).toBe(false)
  expect(after('red-fox', 'GB-ENG-99')).toBe(false)
  // What they've done already can't spoil it
  expect(after('lion', 'GB-ENG-07', 1)).toBe(true)
})
