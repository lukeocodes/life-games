import { describe, expect, it } from 'vitest'
import { gameData, readSeeds } from '../seeds/read'
import { ACROSS, TILE } from '../world/land'
import { guideTo, landAt, whereIs } from './data'
import { boxAt, livesAt, type Member, membersOf, tierOf, type When } from './meet'
import { counts, jobsOn, newSave, progressOf, ruleFrom } from './save'
import { bonusOf, fullShare, judge } from './score'
import { type SpotKind, spotsOn, walkable } from './spots'

const guide = guideTo(gameData(readSeeds()))
const everywhere = [...guide.maps.keys(), ...guide.towns.keys()].flatMap((id) => {
  const where = whereIs(guide, id)
  return where ? [where] : []
})
const lands = new Map(everywhere.map((where) => [where.id, landAt(guide, where)]))
const spots = new Map(
  everywhere.map((where) => [where.id, spotsOn(where, lands.get(where.id) as never)]),
)

describe('spots', () => {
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

it('never hides an animal behind a tree, so a good photo of it is always possible', () => {
  const hidden: string[] = []
  for (const where of everywhere) {
    const land = lands.get(where.id) as ReturnType<typeof landAt>
    const animals = guide.animalsIn(guide.placeOf(where.id))
    for (const spot of spots.get(where.id) ?? []) {
      if (['river', 'surf', 'shoal'].includes(spot.kind)) continue
      for (const animal of livesAt(animals, where, spot.kind, 'day', 190).slice(0, 3)) {
        const members = membersOf(animal, spot, 7, land)
        const [left, top, right, bottom] = boxAt(members[0] as Member, animal.colours)
        const w = Math.max(20, (right - left) / fullShare(animal.cm))
        const frame = { x: (left + right) / 2, y: (top + bottom) / 2, w }
        if (!judge(frame, [{ animal, members }], land, where.grows).length)
          hidden.push(`${where.id} ${spot.kind} ${animal.id}`)
      }
    }
  }
  expect(hidden).toEqual([])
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
  const lion = guide.animals.get('lion')
  if (!lion) throw new Error('No lion')
  const flat = { size: ACROSS.small, solid: new Uint8Array(64 * 64), things: [] as never[] }
  const members = membersOf(lion, { kind: 'open', x: 1000, y: 1000 }, 5, flat).slice(0, 1)
  const shot = (w: number, dx = 0) =>
    judge({ x: 1000 + dx, y: 975, w }, [{ animal: lion, members }], flat as never, 'savanna')

  it('gives more the closer it is', () => {
    const [close, far] = [shot(130)[0], shot(700)[0]]
    expect(close).toMatchObject({ id: 'lion', points: lion.points, stars: 3 })
    expect(far?.points).toBeLessThan((close?.points ?? 0) / 2)
    expect(shot(1100)).toEqual([])
  })

  it('needs the animal to be in it, and not behind a tree', () => {
    expect(shot(200, 400)).toEqual([])
    const tree = { kind: 'tree', look: 0, x: 1000, y: 1090, scale: 100 }
    const hidden = { ...flat, things: [tree] }
    expect(
      judge({ x: 1000, y: 975, w: 130 }, [{ animal: lion, members }], hidden as never, 'broadleaf'),
    ).toEqual([])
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
    ]
    const save = newSave({}, 'GB-ENG-T1', 0)
    for (const { id, rule } of [...guide.world.jobs, ...guide.world.achievements]) {
      const parsed = ruleFrom(rule)
      expect(known, id).toContain(parsed.what)
      expect(parsed.times, id).toBeGreaterThan(0)
      for (const each of parsed.of) expect(guide.animals.has(each), `${id} ${each}`).toBe(true)
      expect(progressOf({ id, rule }, save, guide.animals)[0], id).toBeLessThan(parsed.times)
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
    }
    expect(counts(ruleFrom('photo group=Bird'), facts)).toBe(true)
    expect(counts(ruleFrom('photo group=Bird stars=3'), facts)).toBe(false)
    expect(counts(ruleFrom('photo new=1 when=day'), facts)).toBe(true)
    expect(counts(ruleFrom('photo film=1'), facts)).toBe(false)
  })
})
