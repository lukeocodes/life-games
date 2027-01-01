import { foldedTile, type Land, TILE } from '../world/land.ts'
import { at, roll } from '../world/random.ts'
import { drawLow, drawWaterside } from './low.ts'
import type { Season } from './palette.ts'
import type { Palette } from './pen.ts'

/** Tiles across each piece of ground that's drawn in one go */
export const PIECE = 16
const STEP = 16

/**
 * Draw one square piece of ground. Everything here lies flat, so nothing on it has a shadow. Past the
 * edge of the map it's the map again, as in a mirror, for a view that goes over the edge.
 */
export function drawGround(
  context: CanvasRenderingContext2D,
  land: Land,
  seed: number,
  palette: Palette,
  season: Season,
  px: number,
  py: number,
  /** How deep the snow is, from 0 to 1 */
  deep = 0,
  /** How many of the small plants to draw, out of 100 */
  lush = 100,
) {
  const colour = (name: string) => palette[name] ?? '#f0f'
  const long = PIECE * TILE
  const left = px * long
  const top = py * long
  context.fillStyle = colour('g2')
  context.fillRect(left, top, long, long)
  const layer = (field: ArrayLike<number>, limit: number, name: string) => {
    const shape = contour(land, field, limit, left, top, long)
    if (!shape) return
    context.fillStyle = colour(name)
    context.fill(shape)
  }
  layer(land.patches[0], 146, 'g1')
  layer(land.patches[1], 158, 'g3')

  const { paved, size } = land
  /** Streets go straight on past the edge, or a mirror would show a square with no buildings */
  const isPaved = (x: number, y: number) => {
    const keep = (n: number) => Math.max(0, Math.min(size - 1, n))
    return paved?.[keep(y) * size + keep(x)]
  }
  if (paved)
    for (const [x, y] of tilesIn(land, px, py, 0)) {
      if (!isPaved(x, y)) continue
      context.fillStyle = colour('pave')
      context.fillRect(x * TILE, y * TILE, TILE + 0.6, TILE + 0.6)
      context.fillStyle = colour('paveL')
      // Slabs, laid like bricks
      for (let row = 0; row < 2; row++) {
        const shift = row ? 8 : 0
        for (let slab = 0; slab < 2; slab++)
          if (roll(seed + 97, x * 2 + slab, y * 2 + row, 5) < 2)
            context.fillRect(x * TILE + slab * 16 + shift / 2, y * TILE + row * 16, 15, 15)
      }
      context.fillStyle = colour('paveS')
      for (const [side, dx, dy] of [
        ['down', 0, 1],
        ['up', 0, -1],
      ] as const)
        if (!isPaved(x + dx, y + dy))
          context.fillRect(x * TILE, side === 'down' ? (y + 1) * TILE - 5 : y * TILE, TILE + 0.6, 5)
    }

  // Deep snow buries most of what's small
  const isBare = (x: number, y: number) => roll(seed + 89, x, y, 100) >= lush
  const buried = (x: number, y: number) => roll(seed + 99, x, y, 100) < deep * 85
  for (const [x, y, tile] of tilesIn(land, px, py, 1)) {
    if (land.path[tile] || isPaved(x, y) || buried(x, y)) continue
    const kind = roll(seed + 90, x, y, 100)
    // Rocks stay, whatever grows
    if (kind < 14 && isBare(x, y)) continue
    const tx = x * TILE + roll(seed + 91, x, y, TILE)
    const ty = y * TILE + roll(seed + 92, x, y, TILE)
    if (kind < 12) tuft(context, tx, ty, at(seed + 93, x, y), colour(kind < 6 ? 'g4' : 'g3'))
    else if (kind < 14) {
      context.fillStyle = colour('flower')
      for (let i = 0; i < 5; i++) {
        const spin = roll(seed + 94, tx + i, ty, 628) / 100
        const far = 4 + roll(seed + 95, tx + i, ty, 11)
        context.beginPath()
        context.arc(tx + Math.cos(spin) * far, ty + Math.sin(spin) * far * 0.7, 2, 0, 7)
        context.fill()
      }
    } else if (kind < 17) {
      context.fillStyle = colour('rock')
      context.beginPath()
      context.ellipse(tx, ty, 5, 3.4, 0, 0, 7)
      context.fill()
    }
  }

  const open = [...tilesIn(land, px, py, 1)].filter(
    ([x, y]) => !isPaved(x, y) && !buried(x, y) && !isBare(x, y),
  )
  drawLow(context, land, seed, season, open, colour('g3'))

  const trails = trailsOf(land)
  context.lineCap = 'round'
  context.lineJoin = 'round'
  for (const [name, width] of [
    ['g3', 37],
    ['path', 32],
  ] as const) {
    context.strokeStyle = colour(name)
    context.lineWidth = width
    context.stroke(trails.path)
  }

  layer(land.wet, -14, 'path')
  layer(land.wet, -4, 'g4')
  layer(land.wet, 0, 'waterL')
  layer(land.wet, 5, 'water')
  if (palette.deep) {
    layer(land.wet, 40, 'deep')
    ripples(context, land, seed, px, py, colour('waterL'))
  }
  drawWaterside(context, land, seed, season, tilesIn(land, px, py, 2))

  // Boards wherever a path crosses water
  for (const [name, width] of [
    ['plankS', 42],
    ['plank', 34],
  ] as const) {
    context.strokeStyle = colour(name)
    context.lineWidth = width
    context.stroke(trails.bridges)
  }
  context.strokeStyle = colour('plankS')
  context.lineWidth = 2
  context.stroke(trails.boards)
}

/** Short lines of light on open water */
function ripples(
  context: CanvasRenderingContext2D,
  land: Land,
  seed: number,
  px: number,
  py: number,
  colour: string,
) {
  context.strokeStyle = colour
  context.lineWidth = 2.5
  context.lineCap = 'round'
  context.globalAlpha = 0.5
  context.beginPath()
  for (const [x, y] of tilesIn(land, px, py, 1)) {
    if (roll(seed + 98, x, y, 5)) continue
    const [left, top] = [x * TILE + roll(seed + 99, x, y, 20), y * TILE + 16]
    const long = 14 + roll(seed + 96, x, y, 22)
    context.moveTo(left, top)
    context.quadraticCurveTo(left + long / 4, top - 5, left + long / 2, top)
    context.quadraticCurveTo(left + (long * 3) / 4, top + 5, left + long, top)
  }
  context.stroke()
  context.globalAlpha = 1
}

/** Each tile's place, and which of the map's tiles is there */
function* tilesIn(land: Land, px: number, py: number, over: number) {
  const { size } = land
  for (let y = py * PIECE - over; y < (py + 1) * PIECE + over; y++)
    for (let x = px * PIECE - over; x < (px + 1) * PIECE + over; x++)
      yield [x, y, foldedTile(y, size) * size + foldedTile(x, size)] as const
}

function tuft(c: CanvasRenderingContext2D, x: number, y: number, n: number, colour: string) {
  c.strokeStyle = colour
  c.lineWidth = 2.4
  c.lineCap = 'round'
  c.beginPath()
  for (let i = -2; i <= 2; i++) {
    c.moveTo(x + i * 3, y)
    c.lineTo(x + i * 5.5, y - 9 - ((n >>> (i * 3 + 6)) & 7))
  }
  c.stroke()
}

type Trails = { path: Path2D; bridges: Path2D; boards: Path2D }
const kept = new WeakMap<Land, Trails>()

/** Every path on a map as smooth lines. */
function trailsOf(land: Land): Trails {
  const already = kept.get(land)
  if (already) return already
  const { size, wet } = land
  const trails = { path: new Path2D(), bridges: new Path2D(), boards: new Path2D() }
  const spot = (tile: number): [number, number] => [
    ((tile % size) + 0.5) * TILE,
    (Math.trunc(tile / size) + 0.5) * TILE,
  ]
  const isWet = (tile: number) => {
    const i = Math.trunc(tile / size) * (size + 1) + (tile % size)
    const corners = [wet[i], wet[i + 1], wet[i + size + 1], wet[i + size + 2]]
    return corners.some((depth) => (depth ?? 0) > -3)
  }
  land.trails.forEach((inside, n) => {
    const way = land.ways[n]
    // Run on past the edge of the map, as the ground does
    const beyond = way ? inside.slice(-PIECE).reverse() : []
    const trail = [...inside, ...beyond]
    // Round off the corners, keeping both ends where they are
    let points = inside.map(spot)
    for (let pass = 0; pass < 3; pass++)
      points = points.map((point, i) => {
        const [a, b] = [points[i - 1], points[i + 1]]
        return a && b ? [(a[0] + 2 * point[0] + b[0]) / 4, (a[1] + 2 * point[1] + b[1]) / 4] : point
      })
    const long = size * TILE
    for (const [x, y] of points.slice(points.length - beyond.length).reverse())
      points.push([
        way?.side === 'W' ? -x : way?.side === 'E' ? 2 * long - x : x,
        way?.side === 'N' ? -y : way?.side === 'S' ? 2 * long - y : y,
      ])
    points.forEach(([x, y], i) => {
      const next = points[i + 1]
      if (i === 0) trails.path.moveTo(x, y)
      if (next) trails.path.quadraticCurveTo(x, y, (x + next[0]) / 2, (y + next[1]) / 2)
      else trails.path.lineTo(x, y)
      const tile = trail[i]
      const following = trail[i + 1]
      if (!next || tile === undefined || following === undefined) return
      if (!isWet(tile) && !isWet(following)) return
      trails.bridges.moveTo(x, y)
      trails.bridges.lineTo(...next)
      const length = Math.hypot(next[0] - x, next[1] - y) || 1
      const [dx, dy] = [(next[0] - x) / length, (next[1] - y) / length]
      for (let along = 0; along < length; along += 8) {
        trails.boards.moveTo(x + dx * along - dy * 16, y + dy * along + dx * 16)
        trails.boards.lineTo(x + dx * along + dy * 16, y + dy * along - dx * 16)
      }
    })
  })
  kept.set(land, trails)
  return trails
}

/** Which of the map's corners is at a place past its edge */
const folded = (n: number, size: number) => (n < 0 ? -n : n > size ? 2 * size - n : n)

/** The shape of everywhere in a square that's over a limit, with smooth edges. */
function contour(
  land: Land,
  field: ArrayLike<number>,
  limit: number,
  left: number,
  top: number,
  long: number,
): Path2D | undefined {
  const { size } = land
  const corner = (x: number, y: number) =>
    field[folded(y, size) * (size + 1) + folded(x, size)] as number
  const weights = (t: number) => [
    (1 - t) ** 3 / 6,
    (3 * t ** 3 - 6 * t * t + 4) / 6,
    (-3 * t ** 3 + 3 * t * t + 3 * t + 1) / 6,
    t ** 3 / 6,
  ]
  const n = long / STEP + 1
  const per = TILE / STEP
  const values = new Float32Array(n * n)
  let over = false
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const x = left / TILE + Math.floor(i / per)
      const y = top / TILE + Math.floor(j / per)
      const across = weights((i % per) / per)
      const down = weights((j % per) / per)
      let sum = 0
      for (let b = 0; b < 4; b++)
        for (let a = 0; a < 4; a++)
          sum += corner(x + a - 1, y + b - 1) * (across[a] as number) * (down[b] as number)
      values[j * n + i] = sum - limit
      over ||= sum > limit
    }
  if (!over) return
  const shape = new Path2D()
  const around = [
    [0, 0],
    [1, 0],
    [1, 1],
    [0, 1],
  ] as const
  for (let j = 0; j < n - 1; j++) {
    // Cells that are completely inside join into one long box
    let inside = -1
    for (let i = 0; i < n; i++) {
      const v = i < n - 1 ? around.map(([a, b]) => values[(j + b) * n + i + a] as number) : []
      const full = v.length > 0 && v.every((value) => value > 0)
      if (full && inside < 0) inside = i
      if (!full && inside >= 0) {
        shape.rect(left + inside * STEP, top + j * STEP, (i - inside) * STEP + 0.6, STEP + 0.6)
        inside = -1
      }
      if (full || !v.some((value) => value > 0)) continue
      let begun = false
      const add = (x: number, y: number) => {
        const [px, py] = [left + (i + x) * STEP, top + (j + y) * STEP]
        if (begun) shape.lineTo(px, py)
        else shape.moveTo(px, py)
        begun = true
      }
      for (let k = 0; k < 4; k++) {
        const [a, b] = [v[k] as number, v[(k + 1) % 4] as number]
        const [p, q] = [around[k], around[(k + 1) % 4]]
        if (!p || !q) continue
        if (a > 0) add(p[0], p[1])
        if (a > 0 !== b > 0) {
          const t = a / (a - b)
          add(p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t)
        }
      }
      shape.closePath()
    }
  }
  return shape
}

/** The whole map from above, one dot for each tile. */
export function overhead(land: Land, palette: Palette): HTMLCanvasElement {
  const { size, wet } = land
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const context = canvas.getContext('2d') as CanvasRenderingContext2D
  const dot = (name: string, x: number, y: number) => {
    context.fillStyle = palette[name] ?? '#f0f'
    context.fillRect(x, y, 1, 1)
  }
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const i = y * (size + 1) + x
      const depth = wet[i] ?? 0
      const name = land.paved?.[y * size + x]
        ? 'pave'
        : land.path[y * size + x]
          ? 'path'
          : depth > 0
            ? palette.deep && depth > 40
              ? 'deep'
              : 'water'
            : depth > -12
              ? 'waterL'
              : (land.patches[0][i] ?? 0) > 146
                ? 'g1'
                : 'g2'
      dot(name, x, y)
    }
  for (const thing of land.things)
    if (thing.kind === 'tree') dot('leafS', Math.trunc(thing.x / TILE), Math.trunc(thing.y / TILE))
  for (const door of land.doors ?? [])
    for (let i = -3; i <= 3; i++)
      for (let j = -4; j < 0; j++)
        dot('sign', Math.trunc(door.x / TILE) + i, Math.trunc(door.y / TILE) + j)
  return canvas
}
