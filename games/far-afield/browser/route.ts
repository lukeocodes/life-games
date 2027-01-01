import { blocked, type Land, TILE } from '../src/world/land.ts'

export type Place = { x: number; y: number }

/** A map where nobody can push through anything */
const openOnly = (land: Land): Land => ({ ...land, soft: new Uint8Array(0) })

/** How to walk to a point without going through anything. Goes as near as it can. */
export function routeTo(land: Land, from: Place, to: Place): Place[] {
  const { size, solid } = land
  if (!blocked(openOnly(land), to.x, to.y) && clear(land, from, to)) return [to]
  const tileAt = ({ x, y }: Place) => {
    const keep = (n: number) => Math.max(0, Math.min(size - 1, Math.floor(n / TILE)))
    return keep(y) * size + keep(x)
  }
  const middle = (tile: number): Place => ({
    x: ((tile % size) + 0.5) * TILE,
    y: (Math.floor(tile / size) + 0.5) * TILE,
  })
  const goal = tileAt(to)
  const away = (tile: number) =>
    Math.hypot((tile % size) - (goal % size), Math.floor(tile / size) - Math.floor(goal / size))
  const start = tileAt(from)
  const before = new Map([[start, start]])
  let best = start
  for (const tile of before.keys()) {
    if (away(tile) < away(best)) best = tile
    if (tile === goal) break
    const x = tile % size
    const next = [x > 0 ? tile - 1 : -1, x < size - 1 ? tile + 1 : -1, tile - size, tile + size]
    for (const other of next)
      if (other >= 0 && other < size * size && !solid[other] && !before.has(other))
        before.set(other, tile)
  }
  const steps: Place[] = []
  for (let tile = best; tile !== start; tile = before.get(tile) as number) steps.push(middle(tile))
  steps.push(middle(start))
  steps.reverse()
  // Cut the corners off, going straight to the furthest step in reach
  const route: Place[] = []
  let here = from
  for (let i = 0; i < steps.length; ) {
    let far = i
    for (let j = Math.min(steps.length - 1, i + 24); j > i; j--)
      if (clear(land, here, steps[j] as Place)) {
        far = j
        break
      }
    here = steps[far] as Place
    route.push(here)
    i = far + 1
  }
  return route
}

/** Whether someone can walk straight from one point to another, without a shrub or water to slow them. */
function clear(land: Land, a: Place, b: Place): boolean {
  const steps = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 6)
  if (steps > 200) return false
  const dry = openOnly(land)
  for (let i = 1; i <= steps; i++)
    if (blocked(dry, a.x + ((b.x - a.x) * i) / steps, a.y + ((b.y - a.y) * i) / steps)) return false
  return true
}
