import type { Guide } from './data.ts'
import { placeName } from './words.ts'

/** One leg of a journey */
export type Leg = {
  to: string
  by: 'walk' | 'bus' | 'flight' | 'train' | 'boat' | 'port'
  price: number
}
export type Way = { legs: Leg[]; price: number }

type Knows = { maps: string[]; kit: string[] }

/** Coins that are worth going one leg further to save */
const LEG = 25

/** The best way from one place to everywhere they could get to, cheapest first and then shortest. */
export function waysFrom(guide: Guide, from: string, { maps, kit }: Knows): Map<string, Way> {
  const known = new Set(maps)
  const boat = Math.max(0, ...kit.map((id) => strengthOf(guide, id, 'boat')))
  const ways = new Map<string, Way>([[from, { legs: [], price: 0 }]])
  const costs = new Map([[from, 0]])
  const waiting = new Set([from])
  while (waiting.size) {
    let here = ''
    for (const id of waiting) if (!here || (costs.get(id) ?? 0) < (costs.get(here) ?? 0)) here = id
    waiting.delete(here)
    const way = ways.get(here) as Way
    for (const leg of legsFrom(guide, here, known, boat)) {
      const cost = (costs.get(here) ?? 0) + LEG + leg.price
      if (cost >= (costs.get(leg.to) ?? Infinity)) continue
      costs.set(leg.to, cost)
      ways.set(leg.to, { legs: [...way.legs, leg], price: way.price + leg.price })
      waiting.add(leg.to)
    }
  }
  return ways
}

const strengthOf = (guide: Guide, id: string, kind: string) => {
  const item = guide.kit.get(id)
  return item?.kind === kind ? item.strength : 0
}

function legsFrom(guide: Guide, id: string, known: Set<string>, boat: number): Leg[] {
  const { world } = guide
  const free = (to: string, by: Leg['by']): Leg => ({ to, by, price: 0 })
  const sea = guide.seas.get(id)
  if (sea) return [free(sea.town, 'port')]
  const town = guide.towns.get(id)
  const map = guide.maps.get(town?.map ?? id)
  if (!map) return []
  const next = map.nextTo.filter(({ to }) => guide.maps.has(to)).map(({ to }) => to)
  const legs = town
    ? [free(town.map, 'walk')]
    : [...next, ...guide.townsOn(id).map((each) => each.id)].map((to) => free(to, 'walk'))
  for (const each of world.towns)
    if (each.id !== id && each.map !== id && guide.overland(each.map, map.id))
      legs.push(free(each.id, 'bus'))
  if (!town) return legs
  for (const to of guide.maps.keys())
    if (to !== map.id && !guide.seas.has(to) && guide.overland(to, map.id))
      if (known.has(to) || next.includes(to)) legs.push(free(to, 'bus'))
  for (const { to, kind, price } of guide.routesFrom(id)) legs.push({ to: to.id, by: kind, price })
  for (const each of guide.seasFrom(id))
    legs.push({
      to: each.id,
      by: 'boat',
      price: boat >= each.boat ? 0 : (world.prices[`hire-${each.boat}`] ?? 0),
    })
  return legs
}

const BY: Record<Leg['by'], string> = {
  walk: 'walk to',
  bus: 'bus to',
  flight: 'fly to',
  train: 'train to',
  boat: 'sail to',
  port: 'back to',
}

/** `Bus to Cardiff, then walk to Pembrokeshire` */
export function wayWords(guide: Guide, { legs }: Way): string {
  const name = (id: string) => (guide.towns.get(id) ?? guide.maps.get(id))?.name ?? id
  const words = legs.map(({ to, by }) => `${BY[by]} ${placeName(name(to))}`)
  const line = words.join(', then ')
  return line && line.charAt(0).toUpperCase() + line.slice(1)
}
