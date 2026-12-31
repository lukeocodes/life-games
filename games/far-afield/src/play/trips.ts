import type { WorldFile } from '../seeds/types.ts'
import type { Leg } from './ways.ts'

/** By air, by land or by sea */
export type Mode = 'a' | 'l' | 's'

/** Everywhere someone's travelled, for drawing on the world map. It only grows when they go somewhere new. */
export type Trips = {
  /** Each town and sea they've been to or through, once. Where they are comes from the seeds */
  dots: string[]
  /** Each line between two of them, once, however often they've been back and forth */
  lines: [a: number, b: number, by: Mode][]
  /** The last one they were at, for when they walk from town to town */
  last: string
}

export const newTrips = (last: string): Trips => ({ dots: last ? [last] : [], lines: [], last })

const MODES: Record<Leg['by'], Mode> = {
  walk: 'l',
  bus: 'l',
  train: 'l',
  flight: 'a',
  boat: 's',
  port: 's',
}

/** Remember arriving in a town or at sea. Going the same way again changes nothing. */
export function travelled(trips: Trips, to: string, by: Leg['by']) {
  const { dots, lines, last } = trips
  trips.last = to
  const dot = (id: string) => {
    const i = dots.indexOf(id)
    return i < 0 ? dots.push(id) - 1 : i
  }
  const b = dot(to)
  if (!last || last === to) return
  const a = dot(last)
  const line = lines.find(([x, y]) => (x === a && y === b) || (x === b && y === a))
  // There's one line between two places, in the colour of the way they went last
  if (line) line[2] = MODES[by]
  else lines.push([a, b, MODES[by]])
}

type Dot = { id: string; name: string; at: [number, number]; stopped: boolean }

/** The lines and dots to draw. A line is dotted until they've stopped at both of its ends. */
export function drawnFrom(world: Pick<WorldFile, 'towns' | 'seas'>, trips: Trips, towns: string[]) {
  const places = new Map([...world.towns, ...world.seas].map((each) => [each.id, each]))
  const seas = new Set(world.seas.map(({ id }) => id))
  const dots = trips.dots.map((id): Dot | undefined => {
    const place = places.get(id)
    const stopped = seas.has(id) || towns.includes(id)
    return place && { id, name: place.name, at: place.at, stopped }
  })
  return {
    dots: dots.filter((dot) => dot !== undefined),
    lines: trips.lines.flatMap(([a, b, by]) => {
      const [from, to] = [dots[a], dots[b]]
      return from && to ? [{ from, to, by, dotted: !from.stopped || !to.stopped }] : []
    }),
  }
}
export type Drawn = ReturnType<typeof drawnFrom>
