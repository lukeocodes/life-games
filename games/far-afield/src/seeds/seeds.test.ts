import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { guideTo, type Where, whereIs } from '../play/data'
import { livesOn } from '../play/meet'
import type { SpotKind } from '../play/spots'
import { filesFrom } from './plugin'
import { gameData, nextTo, parseCsv, placeFile, readSeeds, worldFile } from './read'

const seeds = readSeeds()
const KINDS = 'open grass flowers tree water song town inshore offshore'.split(' ') as SpotKind[]
const ids = (rows: Record<string, string>[]) => rows.map((row) => row.id ?? '')
const maps = new Map(seeds.maps.map((map) => [map.id ?? '', map]))
const neighbours = (map?: Record<string, string>) => nextTo(map?.next_to).map((way) => way.to)
const words = (text = '') => text.split(' ').filter(Boolean)

it('reads commas and quotes inside a cell', () => {
  expect(parseCsv('a,b\n"x, ""y""",\n,z\n')).toEqual([
    { a: 'x, "y"', b: '' },
    { a: '', b: 'z' },
  ])
})

describe('the world', () => {
  it('has every place on the ISO list, once', () => {
    expect(seeds.places).toHaveLength(249)
    expect(new Set(ids(seeds.places)).size).toBe(249)
  })

  it('opens only the UK and Kenya', () => {
    const open = seeds.places.filter((place) => place.released === 'yes')
    expect(ids(open)).toEqual(['GB', 'KE'])
  })

  it('has maps and an outline for every place', () => {
    for (const id of ids(seeds.places)) {
      const own = seeds.maps.filter((map) => map.place === id)
      expect(own.length, id).toBeGreaterThan(0)
      const drawn = seeds.outlines[id]?.objects.shapes.geometries.map((shape) => shape.id)
      expect(drawn?.toSorted(), id).toEqual(ids(own).toSorted())
    }
  })

  it('gives each nation of the UK its own maps, and Kenya 19', () => {
    const size = (part: string) => ids(seeds.maps).filter((id) => id.startsWith(part)).length
    expect(['GB-ENG', 'GB-SCT', 'GB-WLS', 'GB-NIR', 'KE'].map(size)).toEqual([27, 13, 7, 6, 19])
  })

  it('uses each id once and only names things that exist', () => {
    expect(maps.size).toBe(seeds.maps.length)
    const places = new Set(ids(seeds.places))
    const biomes = new Set(ids(seeds.biomes))
    const parts = new Set([...ids(seeds.nations), ...ids(seeds.regions), ''])
    for (const map of seeds.maps) {
      expect(biomes, map.id).toContain(map.biome)
      expect(parts, map.id).toContain(map.part)
    }
    for (const animal of seeds.animals) {
      for (const biome of words(animal.biomes)) expect(biomes, animal.id).toContain(biome)
      for (const place of words(animal.places)) expect(places, animal.id).toContain(place)
    }
    for (const row of seeds.decisions)
      if (row.shown_in) expect(places, row.id).toContain(row.shown_in)
  })

  it('lets you walk back the way you came', () => {
    for (const [id, map] of maps)
      for (const next of neighbours(map))
        expect(neighbours(maps.get(next)), `${id} to ${next}`).toContain(id)
  })

  it('never puts a way out in the sea', () => {
    for (const map of seeds.maps)
      for (const { to, side, along } of nextTo(map.next_to)) {
        expect(map.sea, `${map.id} to ${to}`).not.toContain(side)
        expect(along).toBeGreaterThanOrEqual(10)
        expect(along).toBeLessThanOrEqual(90)
      }
  })

  it('lets you walk between Northern Ireland and Ireland, but not from Great Britain', () => {
    const abroad = (part: string) =>
      seeds.maps
        .filter((map) => map.id?.startsWith(part))
        .flatMap(neighbours)
        .some((id) => id.startsWith('IE'))
    expect(abroad('GB-NIR')).toBe(true)
    expect(['GB-ENG', 'GB-SCT', 'GB-WLS'].some(abroad)).toBe(false)
  })
})

describe('towns and routes', () => {
  it('puts a town on a map in its own place', () => {
    for (const town of seeds.towns) {
      const home = maps.get(town.map ?? '')
      expect(home, town.id).toBeDefined()
      expect(town.id?.slice(0, 2), town.id).toBe(home?.place)
    }
  })

  it('has a town in every place, and none in Jerusalem', () => {
    const with_ = new Set(ids(seeds.towns).map((id) => id.slice(0, 2)))
    expect(with_.size).toBe(249)
    expect(seeds.towns.map((town) => town.name)).not.toContain('Jerusalem')
  })

  it('can reach every open town from any other', () => {
    const file = worldFile(seeds)
    const reached = new Set([file.towns[0]?.id])
    for (let before = -1; before !== reached.size; ) {
      before = reached.size
      for (const { from, to } of file.routes)
        if (reached.has(from) || reached.has(to)) reached.add(from).add(to)
    }
    expect(reached.size).toBe(file.towns.length)
  })
})

it('has a picture of every open town and sea, of animals that live there', () => {
  const data = gameData(seeds)
  const guide = guideTo(data)
  const { views, towns, seas } = data.world
  expect(views.map(({ id }) => id).toSorted()).toEqual(ids([...towns, ...seas] as never).toSorted())
  for (const { id, map, animals } of views) {
    const where = whereIs(guide, map)
    const here = livesOn(guide.animalsIn(guide.placeOf(id)), where as Where, KINDS)
    for (const animal of animals) expect(ids(here as never), `${id} on ${map}`).toContain(animal.id)
  }
})

describe('what the page can see', () => {
  it('leaves everything but the outline out of a locked place', () => {
    expect(Object.keys(placeFile(seeds, 'FR'))).toEqual(['open', 'outline'])
    expect(placeFile(seeds, 'FR').open).toBe(false)
    expect(placeFile(seeds, 'KE')).toMatchObject({ open: true })
  })

  it('names no town or map in a locked place', () => {
    const { towns } = worldFile(seeds)
    expect([...new Set(towns.map((town) => town.id.slice(0, 2)))]).toEqual(['GB', 'KE'])
  })

  it('stays small enough to load quickly', () => {
    for (const [name, file] of filesFrom(seeds)) expect(file.length, name).toBeLessThan(300_000)
  })
})

it('draws the parts of each body the same way round, so none cuts a hole in another', () => {
  const file = new URL('../../seeds/base/drawings.json', import.meta.url)
  const { parts, drawings } = JSON.parse(readFileSync(file, 'utf8'))
  /** Above 0 when a shape's drawn one way round, and below 0 for the other */
  const turn = (d: string) => {
    const n = (d.match(/-?[\d.]+/g) ?? []).map(Number)
    let sum = 0
    for (let i = 0; i < n.length; i += 2) {
      const [x = 0, y = 0] = [n[i], n[i + 1]]
      const [nextX = 0, nextY = 0] = [n[(i + 2) % n.length], n[(i + 3) % n.length]]
      sum += x * nextY - nextX * y
    }
    return Math.sign(sum)
  }
  const holed: string[] = []
  const look = (name: string, mark: unknown) => {
    if (!mark || typeof mark !== 'object') return
    const { body } = mark as { body?: string[] }
    if (body && new Set(body.map((d) => turn(parts[d] ?? d))).size > 1) holed.push(name)
    for (const inside of Object.values(mark)) look(name, inside)
  }
  for (const [name, marks] of Object.entries(drawings)) look(name, marks)
  expect(holed).toEqual([])
})
