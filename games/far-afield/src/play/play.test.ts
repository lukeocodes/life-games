import { describe, expect, it } from 'vitest'
import { gameData, readSeeds } from '../seeds/read'
import { ACROSS, blocked, TILE } from '../world/land'
import { frameFor } from './camera'
import { judgeCatch, middleOf, poseOf } from './catch'
import { guideTo, landAt, whereIs } from './data'
import { timesFor, wantsAt } from './desk'
import { boxAt, livesAt, livesOn, type Member, membersOf, tierOf, type When } from './meet'
import { createPlay } from './play'
import { counts, jobsOn, newSave, progressOf, record, ruleFrom, worthOf } from './save'
import { bonusOf, fullShare, judge, shownOf } from './score'
import { isWater, type SpotKind, spotsOn, walkable } from './spots'

const data = gameData(readSeeds())
const guide = guideTo(data)
const everywhere = [...guide.maps.keys(), ...guide.towns.keys()].flatMap((id) => {
  const where = whereIs(guide, id)
  return where ? [where] : []
})
const lands = new Map(everywhere.map((where) => [where.id, landAt(guide, where)]))
const spots = new Map(
  everywhere.map((where) => [where.id, spotsOn(where, lands.get(where.id) as never)]),
)

describe('birds', () => {
  const wild = everywhere.filter(({ kind }) => kind === 'map')
  it('sing near where people arrive, on most maps', () => {
    const near = wild.filter(({ id }) => {
      const start = lands.get(id)?.start ?? { x: 0, y: 0 }
      return spots
        .get(id)
        ?.some(({ kind, x, y }) => kind === 'song' && Math.hypot(x - start.x, y - start.y) < 640)
    })
    expect(near.length / wild.length).toBeGreaterThan(0.85)
  })
  it('can be found on the ground without binoculars, everywhere', () => {
    for (const where of wild)
      for (const day of [20, 200]) {
        const all = livesAt(guide.animalsIn(guide.placeOf(where.id)), where, 'open', 'day', day)
        expect(all.filter(({ group }) => group === 'Bird').length, where.id).toBeGreaterThan(2)
      }
  })
})

describe('spots', () => {
  it('has more water than there are fish for, in most places', () => {
    const many = everywhere
      .filter(({ kind }) => kind !== 'town')
      .map(({ id }) => spots.get(id)?.filter(({ kind }) => isWater(kind)).length ?? 0)
    expect(many.filter((each) => each > 5).length / many.length).toBeGreaterThan(0.8)
  })

  it('has plenty on every map, in every town and at sea', () => {
    for (const where of everywhere) {
      const all = spots.get(where.id) ?? []
      expect(all.length, where.id).toBeGreaterThan(where.kind === 'town' ? 7 : 14)
      expect(new Set(all.map(({ i }) => i)).size, where.id).toBe(all.length)
      if (where.kind === 'map')
        for (const kind of ['grass', 'open', 'tree', 'flowers', 'song'])
          expect(
            all.filter((spot) => spot.kind === kind).length,
            `${where.id} ${kind}`,
          ).toBeGreaterThan(0)
      const fishing = all.some(({ kind }) => ['river', 'surf', 'shoal'].includes(kind))
      if (where.kind !== 'town') expect(fishing, where.id).toBe(true)
    }
  })

  it('puts something to find a short walk from the start', () => {
    for (const where of everywhere) {
      const { start } = lands.get(where.id) as { start: { x: number; y: number } }
      const near = Math.min(
        ...(spots.get(where.id) ?? []).map((spot) =>
          Math.hypot(spot.x - start.x, spot.y - start.y),
        ),
      )
      expect(near, where.id).toBeLessThan(420)
    }
  })
})

it('gives every animal in the UK and Kenya somewhere to be found', () => {
  const found = new Set<string>()
  for (const where of everywhere) {
    const place = guide.placeOf(where.id)
    const kinds = new Set(spots.get(where.id)?.map(({ kind }) => kind))
    for (const kind of kinds)
      for (const when of ['day', 'night', 'dusk'] as When[])
        for (const day of [10, 190])
          for (const { id } of livesAt(guide.animalsIn(place), where, kind as SpotKind, when, day))
            found.add(`${place} ${id}`)
  }
  const missing = ['GB', 'KE'].flatMap((place) =>
    guide
      .animalsIn(place)
      .flatMap(({ id }) => (found.has(`${place} ${id}`) ? [] : [`${place} ${id}`])),
  )
  expect(missing).toEqual([])
})

it('never leaves a kind of spot with nothing to live there, but for flowers in winter', () => {
  const empty: string[] = []
  for (const where of everywhere) {
    const animals = guide.animalsIn(guide.placeOf(where.id))
    for (const kind of new Set(spots.get(where.id)?.map(({ kind }) => kind)))
      for (const day of kind === 'flowers' ? [190] : [10, 190])
        if (
          !(['day', 'night', 'dusk'] as When[]).some(
            (when) => livesAt(animals, where, kind, when, day).length,
          )
        )
          empty.push(`${where.id} ${kind} ${day}`)
  }
  expect(empty).toEqual([])
})

// A test for each place, as all of them in one can take too long on a slow machine
describe('animals can always be photographed well by someone who gets close, whatever they’re under or behind', () => {
  it.each(everywhere)('$kind $id', (where) => {
    const hidden: string[] = []
    const land = lands.get(where.id) as ReturnType<typeof landAt>
    const animals = guide.animalsIn(guide.placeOf(where.id))
    for (const spot of spots.get(where.id) ?? []) {
      if (['river', 'surf', 'shoal'].includes(spot.kind)) continue
      for (const animal of livesAt(animals, where, spot.kind, 'day', 190).slice(0, 3)) {
        const members = membersOf(animal, spot, 7, land)
        const [left, top, right, bottom] = boxAt(members[0] as Member, animal.colours)
        const w = Math.max(20, (right - left) / fullShare(animal.cm))
        const frame = { x: (left + right) / 2, y: (top + bottom) / 2, w, h: w }
        const standing = [0, 30, -30, 60, -60, 90, -90].flatMap((dx) =>
          [0, -30, 30, -60, 60, 90].map((dy) => ({ x: spot.x + dx, y: spot.y + dy })),
        )
        if (
          !standing.some(
            (from) =>
              !blocked(land, from.x, from.y) &&
              judge(frame, [{ animal, members }], land, from)[0]?.stars === 3,
          )
        )
          hidden.push(`${where.id} ${spot.kind} ${animal.id}`)
      }
    }
    expect(hidden).toEqual([])
  })
})

describe('towns', () => {
  it('has every door and the way out in reach', () => {
    for (const where of everywhere) {
      if (where.kind !== 'town') continue
      const land = lands.get(where.id) as NonNullable<ReturnType<typeof landAt>>
      const seen = walkable(land)
      const at = (x: number, y: number) =>
        seen[Math.floor(y / TILE) * land.size + Math.floor(x / TILE)]
      expect(land.doors?.map(({ id }) => id)).toEqual(
        expect.arrayContaining(['picture', 'camera', 'outdoor', 'home', 'passport', 'airport']),
      )
      for (const door of land.doors ?? [])
        expect(at(door.x, door.y), `${where.id} ${door.id}`).toBe(1)
      for (const way of land.ways) expect(seen[way.y * land.size + way.x], where.id).toBe(1)
    }
  })
})

it('has nothing in a town that the island it’s on hasn’t got', () => {
  const ids = (id: string) => {
    const where = everywhere.find((each) => each.id === id)
    return where && livesOn(guide.animalsIn('GB'), where, ['town', 'tree']).map((each) => each.id)
  }
  expect(ids('GB-ENG-T1')).toContain('red-fox')
  expect(ids('GB-SCT-T2')).not.toContain('red-fox')
  expect(ids('GB-SCT-T2')?.length).toBeGreaterThan(0)
})

it('makes most animals common, and a few very rare', () => {
  const many: Record<string, number> = {}
  for (let n = 0; n < 10_000; n++) many[tierOf(n)] = (many[tierOf(n)] ?? 0) + 1
  expect(many).toEqual({
    'Once in a lifetime': 15,
    'Very rare': 260,
    Rare: 1100,
    Uncommon: 2600,
    Common: 6025,
  })
})

describe('judging a photo', () => {
  const plant = { look: 'tree leaves=round' }
  const lion = guide.animals.get('lion')
  if (!lion) throw new Error('No lion')
  const flat = { size: ACROSS.small, solid: new Uint8Array(64 * 64), things: [] as never[] }
  const members = membersOf(lion, { kind: 'open', x: 1000, y: 1000 }, 5, flat).slice(0, 1)
  const shot = (w: number, dx = 0) =>
    judge({ x: 1000 + dx, y: 975, w, h: w * 0.75 }, [{ animal: lion, members }], flat as never)

  it('gives more the closer it is', () => {
    const [close, far] = [shot(130)[0], shot(700)[0]]
    expect(close).toMatchObject({ id: 'lion', points: lion.points, stars: 3 })
    expect(far?.points).toBeLessThan((close?.points ?? 0) / 2)
    expect(shot(1500)).toEqual([])
  })

  it('needs the animal to be in it, and not behind a tree', () => {
    expect(shot(200, 400)).toEqual([])
    const tree = { kind: 'tree', plant, look: 0, x: 1000, y: 1090, scale: 100 }
    const hidden = { ...flat, things: [tree] }
    const from = (me?: { x: number; y: number }) =>
      judge({ x: 1000, y: 975, w: 130, h: 100 }, [{ animal: lion, members }], hidden as never, me)
    expect(from()).toEqual([])
    expect(from({ x: 700, y: 1000 })).toEqual([])
    // Unless they're under it too
    expect(from({ x: 1050, y: 1040 })[0]?.stars).toBe(3)
  })

  it('doesn’t count one that’s mostly hidden, or mark one down for a few leaves', () => {
    const buffalo = guide.animals.get('african-buffalo')
    if (!buffalo) throw new Error('No buffalo')
    const [first] = membersOf(buffalo, { kind: 'open', x: 1000, y: 1000 }, 5, flat)
    if (!first) throw new Error('None')
    // The leaves of a fig tree in front, over the back of one and nearly all of the other
    const [one, other] = [first, { ...first, x: 1150, y: 940 }]
    const [left, top, right, bottom] = boxAt(one, buffalo.colours)
    const tree = { kind: 'tree', plant, look: 0, x: other.x, y: 1034, scale: 100 }
    const near = { ...tree, x: left - 30, y: top + 125 }
    const land = { ...flat, things: [tree, near] } as never
    const [x, y, w] = [(left + right) / 2, (top + bottom) / 2, 250]
    const photo = { x: x + 30, y, w, h: w * 0.75 }
    const subject = [{ animal: buffalo, members: [one, other] }]
    const shown = shownOf(photo, [left, top, right, bottom], one.y, land)
    expect(shown).toBeGreaterThan(0.6)
    expect(shown).toBeLessThan(0.9)
    expect(judge(photo, subject, land)[0]).toMatchObject({ many: 1, stars: 3 })
    // From under both trees, both are in it
    const under = { x: 1080, y: 960 }
    expect(judge(photo, subject, land, under)[0]?.many).toBe(2)
  })

  it('pays extra for more species together', () => {
    expect([1, 2, 3, 4, 7].map((n) => bonusOf(n, false))).toEqual([0, 0.25, 0.5, 1, 1])
    expect(bonusOf(1, true)).toBe(0.25)
  })
})

describe('jobs and achievements', () => {
  it('can all be understood', () => {
    const known = [
      'photo',
      'species',
      'each',
      'maps',
      'towns',
      'nations',
      'flights',
      'hours',
      'jobs',
      'earned',
      'rolls',
      'stamps',
      'clothes',
    ]
    const save = newSave({}, 'GB-ENG-T1', 0)
    for (const { id, rule } of [...guide.world.jobs, ...guide.world.achievements]) {
      const parsed = ruleFrom(rule)
      expect(known, id).toContain(parsed.what)
      expect(parsed.times, id).toBeGreaterThan(0)
      for (const each of parsed.of) expect(guide.animals.has(each), `${id} ${each}`).toBe(true)
      expect(progressOf({ id, rule }, save, guide)[0], id).toBeLessThan(parsed.times)
    }
  })

  it('never sets a job without the kit for it', () => {
    for (let day = 0; day < 200; day++) {
      const jobs = jobsOn(day, guide.world.jobs, ['first-camera'])
      expect(new Set(jobs).size).toBe(3)
      for (const { rule } of jobs) expect(rule).not.toMatch(/Fish|film/)
    }
  })

  it('counts a photo only when all of a rule is true', () => {
    const robin = guide.animals.get('european-robin')
    if (!robin) throw new Error('No robin')
    const facts = {
      seen: [{ animal: robin, stars: 2, isNew: true, cm: 14 }],
      when: 'day' as const,
      home: 'tree',
      season: 'summer',
      film: false,
      place: 'GB-ENG-07',
    }
    expect(counts(ruleFrom('photo id=european-robin at=GB-ENG-07'), facts)).toBe(true)
    expect(counts(ruleFrom('photo at=GB-ENG-06'), facts)).toBe(false)
    expect(counts(ruleFrom('photo group=Bird'), facts)).toBe(true)
    expect(counts(ruleFrom('photo group=Bird stars=3'), facts)).toBe(false)
    expect(counts(ruleFrom('photo new=1 when=day'), facts)).toBe(true)
    expect(counts(ruleFrom('photo film=1'), facts)).toBe(false)
  })
})

describe('spots', () => {
  it('puts the first one near the start of every place, with nothing in front of it', () => {
    for (const id of [...guide.towns.keys(), ...guide.maps.keys()]) {
      const where = whereIs(guide, id)
      if (!where) throw new Error(id)
      const land = landAt(guide, where)
      const [first] = spotsOn(where, land)
      if (!first) throw new Error(id)
      expect(Math.hypot(first.x - land.start.x, first.y - land.start.y), id).toBeLessThan(420)
      if (where.kind === 'sea') continue
      // Someone with only a first camera can find something there in daylight
      const animals = livesAt(guide.animalsIn(guide.placeOf(id)), where, first.kind, 'day', 180)
      expect(
        animals.some(({ seen, cm }) => seen === 'walk' && cm >= 28),
        id,
      ).toBe(true)
    }
  })
})

describe('photos of a catch', () => {
  const fish = [...guide.animals.values()].find(({ home }) => /river/.test(String(home)))
  if (!fish) throw new Error('No fish')
  /** The best stars at each width, with a photo aimed at the middle of them both */
  const starsAt = (cm: number, w: number, portrait = false) => {
    const pose = poseOf(fish, cm, 1000, 1000)
    const frame = { ...middleOf(pose.all), ...frameFor(w, portrait) }
    return judgeCatch(frame, pose, fish, cm)[0]?.stars ?? 0
  }

  it('can earn three stars with all of them in it, whatever the fish’s size', () => {
    for (const cm of [4, 20, 60, 140, 160, 300, 600]) {
      const { all } = poseOf(fish, cm, 1000, 1000)
      const [wide, tall] = [all[2] - all[0], all[3] - all[1]]
      const upright = Math.max(tall, wide / 0.75) * 1.1
      expect(starsAt(cm, upright, true), `${cm} portrait`).toBe(3)
      const across = Math.max(wide, tall / 0.75) * 1.1
      expect(starsAt(cm, across), `${cm} landscape`).toBe(3)
      // Not by just pressing the button from far off
      expect(starsAt(cm, across * 3), `${cm} far off`).toBeLessThan(3)
    }
  })

  it('pays more for a bigger fish, in the same sort of photo', () => {
    const worth = [20, 100, 320].map((cm) => {
      const pose = poseOf(fish, cm, 0, 0)
      const w = (pose.all[3] - pose.all[1]) * 1.5
      return judgeCatch({ ...middleOf(pose.all), w, h: w }, pose, fish, cm)[0]?.points ?? 0
    })
    expect(worth[1]).toBeGreaterThan(worth[0] as number)
    expect(worth[2]).toBeGreaterThan(worth[1] as number)
  })

  it('needs the fish in it', () => {
    const pose = poseOf(fish, 60, 0, 0)
    expect(judgeCatch({ x: 300, y: 0, w: 100, h: 75 }, pose, fish, 60)).toEqual([])
  })
})

describe('taking the same animals again', () => {
  const rules = { jobs: [], achievements: [], animals: guide.animals, kit: guide.kit }
  const facts = { seen: [], when: 'day' as const, home: '', season: '', place: '' }
  /** Take some photos, each of some animals worth 100, and sell them all. */
  function earn(...photos: string[]) {
    const save = newSave({}, 'GB-ENG-T1', 0)
    photos.forEach((who, i) => {
      const seen = [...new Set(who.split('+').map((each) => each.replace(/\d/, '')))].map((id) => ({
        id,
        many: 1,
        points: 100,
        stars: 3 as const,
        seed: 0,
        spot: ['grass', 0, 0] as [string, number, number],
      }))
      const points = seen.length * 100 * (seen.length > 1 ? 1.25 : 1)
      const at = { at: 0, map: '', day: 1, hour: 9, x: 0, y: 0, w: 1, camera: '', film: false }
      record(save, { ...at, n: i + 1, who, seen, points }, facts, rules)
    })
    return save.earned + worthOf(save).total
  }

  it('pays a bonus for the first, less for others, and nothing for the very same', () => {
    const fox = earn('fox1')
    expect(earn('fox1', 'fox1')).toBe(fox)
    expect(earn('fox1', 'fox2') - fox).toBe(30)
    // A group counts as well as each animal in it, and the group again doesn't
    expect(earn('fox1', 'fox2', 'fox1+fox2') - earn('fox1', 'fox2')).toBe(30)
    expect(earn('fox1+owl1', 'fox1+owl1')).toBe(earn('fox1+owl1'))
  })

  it('pays more for what the picture desk wants, on top of the same ordinary value', () => {
    const save = newSave({}, 'GB-ENG-T1', 0)
    save.unsold = [
      { n: 1, seen: [['fox', 100, 1]], bonus: 0 },
      { n: 2, seen: [['owl', 100, 0]], bonus: 0 },
    ]
    const wanted = worthOf(save, (id) => (id === 'fox' ? 3 : 1))
    expect(wanted.prices).toEqual([
      { coins: 310, base: 100, first: 10 },
      { coins: 30, base: 30, first: 0 },
    ])
    expect(wanted.total).toBe(340)
  })

  it('pays more for the risk of taking each one alone first', () => {
    expect(earn('fox1', 'owl1', 'fox1+owl1')).toBeGreaterThan(earn('fox1+owl1', 'fox1', 'owl1'))
    expect(earn('fox1+owl1')).toBeGreaterThan(earn('fox1'))
  })
})

describe('what the picture desk wants', () => {
  const day = 24 * 60_000
  const british = guide.animalsIn('GB')
  const on = (list: number, place = 'GB') =>
    wantsAt(list * day + 5, 24, place, guide.animalsIn(place))

  it('keeps to one list all day, then has another', () => {
    expect(wantsAt(100 * day, 24, 'GB', british)).toEqual(wantsAt(101 * day - 1, 24, 'GB', british))
    expect(on(100).until).toBe(101 * day)
    expect(on(101).species).not.toEqual(on(100).species)
    expect(on(100, 'KE').species).not.toEqual(on(100).species)
  })

  it('always wants something anyone could find, and gets round to every group', () => {
    const groups = new Set<string>()
    for (let list = 0; list < 200; list++)
      for (const place of ['GB', 'KE']) {
        const { species, group } = on(list, place)
        expect(new Set(species).size).toBe(3)
        const easy = guide.animals.get(species[0] ?? '')
        expect(easy?.seen).toBe('walk')
        expect(['Common', 'Uncommon']).toContain(easy?.rarity)
        groups.add(group)
      }
    expect(groups).toContain('Bird')
    expect(groups).toContain('Mammal')
    expect(groups.size).toBeGreaterThan(3)
  })

  it('pays most for a species on the list, then its group, then everything else', () => {
    const wants = { list: 0, until: 0, species: ['red-fox'], group: 'Bird' }
    expect(timesFor(wants, { id: 'red-fox', group: 'Mammal' })).toBe(3)
    expect(timesFor(wants, { id: 'robin', group: 'Bird' })).toBe(1.5)
    expect(timesFor(wants, { id: 'badger', group: 'Mammal' })).toBe(1)
  })
})

it('sends nobody after an animal that’s moved away, and lets them keep their tickets', () => {
  const play = createPlay(data)
  const save = newSave({}, 'GB-ENG-T1', 0)
  play.ready(save, 'one', 1000)
  const quest = save.quest.now as NonNullable<typeof save.quest.now>
  play.ready(save, 'one', 2000)
  expect(save.quest.now).toBe(quest)
  const gone = { rule: 'photo id=lion at=GB-ENG-07', words: '', place: 'GB-ENG-07', target: 'lion' }
  save.quest.now = { ...quest, id: 'old', steps: [gone] }
  save.quest.tickets = ['GB-ENG-T1>GB-SCT-T2']
  play.ready(save, 'one', 3000)
  expect(save.quest.now?.id).not.toBe('old')
  expect(save.quest.tickets).toEqual(['GB-ENG-T1>GB-SCT-T2'])
})

describe('a map that’s been redrawn', () => {
  it('is still there as it was, for the photos that were taken on it', () => {
    const now = whereIs(guide, 'GB-ENG-06')
    const then = whereIs(guide, 'GB-ENG-06', 1)
    expect([now?.biome, then?.biome]).toEqual(['fen', 'broadleaf'])
    expect(whereIs(guide, 'GB-ENG-06', now?.edition)).toEqual(now)
    // These have only ever been drawn once
    for (const id of ['KE-15', 'GB-ENG-10'])
      expect(whereIs(guide, id, 1)).toEqual(whereIs(guide, id))
  })
  it('is the same for a town, which had the same streets as the rest at first', () => {
    const [now, then] = [whereIs(guide, 'GB-ENG-T1'), whereIs(guide, 'GB-ENG-T1', 1)]
    expect([now?.plan, then?.plan]).toEqual(['london', undefined])
    expect(whereIs(guide, 'GB-ENG-T1', now?.edition)).toEqual(now)
  })
  it('has every animal that old photos were taken of', () => {
    for (const map of data.places.GB?.before ?? [])
      expect(guide.maps.has(map.id), map.id).toBe(true)
  })
})
