import type { Drawings } from '../art/beasts.ts'
import { dice } from '../art/pen.ts'
import { type Guide, type Where, whereIs } from '../play/data.ts'
import { type Spot, spotsOn } from '../play/spots.ts'
import type { AnimalSeed } from '../seeds/types.ts'
import { type Land, TILE } from '../world/land.ts'
import { hashOf } from '../world/random.ts'
import { cutOut } from './cut-out.ts'
import { el } from './dom.ts'
import { sceneOf } from './photo.ts'

/** Noon on a day when the trees are out, wherever it is */
const FINE = { day: 150, hour: 12 }
/** How much room each animal has, in pixels. The pages scroll before it's any less */
export const ROOM = [48, 150] as const
/** How much of the map it takes to hold one animal, so that trees are the right size beside them */
const LAND_EACH = 62
/** What the name of the place and a corner of the page cover, in rems */
const PLAQUE = [18, 8] as const
const CORNER = 3.6

/** Somewhere for an animal, in pixels from the top left of its page */
type Cell = { side: 0 | 1; x: number; y: number }

/** Room for this many animals over two pages, each as big as will fit, and how tall that makes them */
export function cellsFor(
  many: number,
  width: number,
  height: number,
  rem = 16,
): { cells: Cell[]; each: number; tall: number } {
  const fill = (each: number, rows: number, tall: number): Cell[] => {
    const columns = Math.max(1, Math.floor(width / each))
    const [across, down] = [width / columns, tall / rows]
    return Array.from({ length: rows * columns * 2 }, (_, i): Cell => {
      const row = Math.floor(i / (columns * 2))
      const at = i % (columns * 2)
      const column = at % columns
      return { side: at < columns ? 0 : 1, x: (column + 0.5) * across, y: (row + 0.5) * down }
    }).filter(({ side, x, y }) => {
      const half = each / 2
      const named = !side && x - half < PLAQUE[0] * rem && y - half < PLAQUE[1] * rem
      const fromEdge = side ? width - x : x
      // The corner's folded over, so it's a triangle
      return !named && fromEdge + tall - y > CORNER * rem * 1.2
    })
  }
  const [least, most] = ROOM
  for (let each = most; each >= least; each -= 2) {
    const cells = fill(each, Math.max(1, Math.floor(height / each)), height)
    if (cells.length >= many) return { cells, each, tall: height }
  }
  for (let rows = Math.ceil(height / least); ; rows++) {
    const cells = fill(least, rows, rows * least)
    if (cells.length >= many) return { cells, each: least, tall: rows * least }
  }
}

const WET = ['river', 'surf', 'shoal', 'inshore', 'offshore']
const BY_WATER = ['water', 'shore']
const IN_TREES = ['song', 'tree']
const isIn = ({ home }: AnimalSeed, kinds: string[]) => home.some((each) => kinds.includes(each))
/** How much an animal wants to be near water */
const thirst = (animal: AnimalSeed) =>
  animal.seen === 'rod' || isIn(animal, WET) ? 2 : isIn(animal, BY_WATER) ? 1 : 0

/** How deep the water is somewhere on a map. Below nothing is dry land */
const depthAt = ({ wet, size }: Land, x: number, y: number) =>
  wet[Math.floor(y / TILE) * (size + 1) + Math.floor(x / TILE)] ?? 0

/** The best view of a map: plenty of kinds of places to live, and about as much water as they need */
function viewOf(spots: Spot[], land: Land, wide: number, tall: number, water: number) {
  const across = land.size * TILE
  const trees = land.things.filter(({ kind }) => kind === 'tree')
  const keep = (at: number, size: number) => Math.min(across - size / 2, Math.max(size / 2, at))
  let best = { x: across / 2, y: across / 2, score: -Infinity }
  for (const spot of spots) {
    const [x, y] = [keep(spot.x, wide), keep(spot.y, tall)]
    let wet = 0
    for (let i = 0; i < 120; i++) {
      const [right, down] = [(i % 12) / 11 - 0.5, Math.floor(i / 12) / 9 - 0.5]
      if (depthAt(land, x + right * wide, y + down * tall) > 0) wet++
    }
    const near = (each: { x: number; y: number }) =>
      Math.abs(each.x - x) < wide / 2 && Math.abs(each.y - y) < tall / 2
    const kinds = new Set(spots.filter(near).map(({ kind }) => kind)).size
    const score = kinds * 3 - Math.abs(wet / 120 - water) * 60 - trees.filter(near).length * 0.8
    if (score > best.score) best = { x, y, score }
  }
  return best
}

type Placed = Cell & { animal: AnimalSeed }
type Layout = { placed: Placed[]; each: number; tall: number; k: number; left: number; top: number }

/** Give every animal a cell: swimmers the wettest, then whatever keeps to trees the leafiest */
function place(animals: AnimalSeed[], cells: Cell[], land: Land, at: (cell: Cell) => number[]) {
  const trees = land.things.filter(({ kind }) => kind === 'tree')
  const spare = cells.map((cell) => {
    const [x = 0, y = 0] = at(cell)
    let wet = depthAt(land, x, y) > 0 ? 9 : 0
    for (let i = 0; i < 8; i++) {
      const angle = (i / 8) * Math.PI * 2
      if (depthAt(land, x + Math.cos(angle) * 90, y + Math.sin(angle) * 90) > 0) wet++
    }
    const leaf = Math.min(...trees.map((tree) => Math.hypot(tree.x - x, tree.y - 50 - y)), 9999)
    return { cell, wet, leaf }
  })
  const placed: Placed[] = []
  const settle = (
    some: AnimalSeed[],
    by: (a: (typeof spare)[0], b: (typeof spare)[0]) => number,
  ) => {
    spare.sort(by)
    for (const animal of some) {
      const next = spare.shift()
      if (next) placed.push({ ...next.cell, animal })
    }
  }
  const swim = animals.filter((animal) => thirst(animal) === 2)
  const wade = animals.filter((animal) => thirst(animal) === 1)
  const dry = animals.filter((animal) => !thirst(animal))
  settle(swim, (a, b) => b.wet - a.wet)
  settle(wade, (a, b) => b.wet - a.wet)
  settle(
    dry.filter((animal) => isIn(animal, IN_TREES)),
    (a, b) => a.wet - b.wet || a.leaf - b.leaf,
  )
  settle(
    dry.filter((animal) => !isIn(animal, IN_TREES)),
    (a, b) => a.wet - b.wet,
  )
  // Whoever's lowest on the page is in front, and keys go along each row
  return placed.sort((a, b) => a.y - b.y || a.x - b.x)
}

/** Where someone had got to on an area's pages */
export type Left = { side: number; scroll: number }

/**
 * An area across two pages, with everything that could ever be there in it. Each one is only a
 * shape until they've a photo of it, and opens its own page.
 */
export function areaScene(
  guide: Guide,
  drawings: Drawings,
  id: string,
  animals: AnimalSeed[],
  {
    plaque,
    isFound,
    open,
    left: last,
  }: {
    plaque: HTMLElement
    isFound: (id: string) => boolean
    open: (animal: AnimalSeed, left: Left) => void
    left: Left | undefined
  },
): [HTMLElement, HTMLElement] {
  const scene = sceneOf(guide, id)
  const { land } = scene
  const spots = spotsOn(whereIs(guide, id) as Where, land)
  const roll = dice(hashOf(id))
  const mixed = animals
    .map((animal) => ({ animal, luck: roll() }))
    .sort((a, b) => a.luck - b.luck)
    .map(({ animal }) => animal)
  const thirsty = mixed.filter(thirst).length / Math.max(1, mixed.length)
  const layouts = new Map<string, Layout>()

  function layout(width: number, height: number): Layout {
    const key = `${width}x${height}`
    const before = layouts.get(key)
    if (before) return before
    const rem = Number.parseFloat(getComputedStyle(document.documentElement).fontSize) || 16
    const { cells, each, tall } = cellsFor(mixed.length, width, height, rem)
    const across = land.size * TILE
    // Never past the edge of the map
    const k = Math.max(each / LAND_EACH, (width * 2) / across, tall / across)
    const view = viewOf(spots, land, (width * 2) / k, tall / k, thirsty * 0.5)
    const [left, top] = [view.x - width / k, view.y - tall / k / 2]
    // With room to spare, leave gaps all over and not only at the end
    const some = cells
      .map((cell) => ({ cell, luck: roll() }))
      .sort((a, b) => a.luck - b.luck)
      .slice(0, mixed.length)
      .map(({ cell }) => cell)
    const nudge = () => (roll() - 0.5) * each * 0.4
    const placed = place(mixed, some, land, ({ side, x, y }) => [
      left + (x + side * width) / k,
      top + y / k,
    ]).map((one) => ({ ...one, x: one.x + nudge(), y: one.y + nudge() }))
    const made = { placed, each, tall, k, left, top }
    layouts.set(key, made)
    return made
  }

  const half = (side: 0 | 1) => {
    const ground = el('canvas', { className: 'land' })
    ground.setAttribute('aria-hidden', 'true')
    const all = el('div', { className: 'living' }, ground)
    if (!side) all.append(plaque)
    const page = el('section', { className: 'page scene' }, all)
    let drawn = ''
    const draw = () => {
      const { clientWidth: width, clientHeight: height } = page
      if (!width || !height) return
      // Turning a page moves it about, which isn't a reason to draw it again
      if (drawn !== `${width}x${height}`) {
        drawn = `${width}x${height}`
        paintPage(width, height)
      }
      if (last) page.scrollTop = last.scroll
    }
    function paintPage(width: number, height: number) {
      const { placed, each, tall, k, left, top } = layout(width, height)
      const dots = Math.min(2, devicePixelRatio)
      all.style.height = `${tall}px`
      ground.width = width * dots
      ground.height = tall * dots
      const view = { x: left + (side * width) / k, y: top, wide: width / k, tall: tall / k }
      const brush = ground.getContext('2d') as CanvasRenderingContext2D
      brush.setTransform(k * dots, 0, 0, k * dots, -view.x * k * dots, -view.y * k * dots)
      scene.draw(brush, view, k * dots, FINE, [], { weather: false })
      for (const old of all.querySelectorAll('.lives')) old.remove()
      all.append(
        ...placed
          .filter((one) => one.side === side)
          .map(({ animal, x, y }) => {
            // A shrew is drawn smaller than an elephant, but never too small to make out
            const size = each * Math.min(1.35, 0.66 + 0.33 * Math.log10(Math.max(5, animal.cm) / 5))
            const picture = el('canvas', { width: size * dots, height: size * dots })
            const found = isFound(animal.id)
            cutOut(picture, animal, drawings, found ? undefined : '#1c2a22')
            glow(picture, dots)
            picture.style.width = `${size}px`
            const press = el(
              'button',
              {
                type: 'button',
                className: 'lives',
                ariaLabel: `${animal.name}${found ? '' : ', not photographed yet'}`,
                title: animal.name,
                onclick: () => open(animal, { side, scroll: page.scrollTop }),
              },
              picture,
            )
            // Keep all of it on the page
            const inside = (at: number, most: number) =>
              Math.min(most - size / 2, Math.max(size / 2, at))
            press.style.cssText = `width:${each}px;height:${each}px;left:${inside(x, width)}px;top:${inside(y, tall)}px`
            return press
          }),
      )
    }
    new ResizeObserver(draw).observe(page)
    return page
  }
  const pages: [HTMLElement, HTMLElement] = [half(0), half(1)]
  // Both pages are one picture, so they move together
  for (const [i, page] of pages.entries())
    page.addEventListener(
      'scroll',
      () => {
        const other = pages[1 - i]
        if (other && Math.abs(other.scrollTop - page.scrollTop) > 1)
          other.scrollTop = page.scrollTop
      },
      { passive: true },
    )
  return pages
}

/** A pale edge, so that it shows up against dark leaves. A filter would be drawn again at each turn */
function glow(canvas: HTMLCanvasElement, dots: number) {
  const brush = canvas.getContext('2d') as CanvasRenderingContext2D
  brush.globalCompositeOperation = 'destination-over'
  brush.shadowColor = 'rgb(255 250 240 / 0.95)'
  brush.shadowBlur = 3 * dots
  brush.drawImage(canvas, 0, 0)
}

/** A view of an area as it is in the game, for when there's no photo of it */
export function drawArea(canvas: HTMLCanvasElement, guide: Guide, id: string) {
  const scene = sceneOf(guide, id)
  const { start, size } = scene.land
  const wide = 520
  const tall = (wide * canvas.height) / canvas.width
  const keep = (at: number, far: number) => Math.max(0, Math.min(size * TILE - far, at - far / 2))
  const view = { x: keep(start.x, wide), y: keep(start.y, tall), wide, tall }
  const k = canvas.width / wide
  const brush = canvas.getContext('2d') as CanvasRenderingContext2D
  brush.setTransform(k, 0, 0, k, -view.x * k, -view.y * k)
  scene.draw(brush, view, k, FINE, [], { weather: false })
}
