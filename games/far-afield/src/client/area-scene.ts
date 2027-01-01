import type { Drawings } from '../art/beasts.ts'
import { dice } from '../art/pen.ts'
import { type Guide, type Where, whereIs } from '../play/data.ts'
import { type Spot, spotsOn } from '../play/spots.ts'
import type { AnimalSeed } from '../seeds/types.ts'
import { type Land, TILE } from '../world/land.ts'
import { hashOf } from '../world/random.ts'
import { BUILDINGS, landmarkSize } from '../world/town.ts'
import { cutOut } from './cut-out.ts'
import { el } from './dom.ts'
import { sceneOf } from './photo.ts'

/** Noon on a day when the trees are out, wherever it is */
const FINE = { day: 150, hour: 12 }
/** How big an animal's space is, in pixels, and how big that is on the map */
const SPACE = [44, 112] as const
const LAND_EACH = 92
/** What a corner of the page covers, in rems */
const CORNER = 3.6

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
function viewOf(
  spots: Spot[],
  land: Land,
  wide: number,
  tall: number,
  water: number,
  /** How much of its top has words over it */
  hidden: number,
) {
  const across = land.size * TILE
  const trees = land.things.filter(({ kind }) => kind === 'tree')
  const keep = (at: number, size: number) => Math.min(across - size / 2, Math.max(size / 2, at))
  let best = { x: across / 2, y: across / 2, score: -Infinity }
  for (const spot of spots) {
    const [x, y] = [keep(spot.x, wide), keep(spot.y, tall)]
    let wet = 0
    for (let i = 0; i < 120; i++) {
      const [right, down] = [
        (i % 12) / 11 - 0.5,
        hidden + (Math.floor(i / 12) / 9) * (1 - hidden) - 0.5,
      ]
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

type Placed = { animal: AnimalSeed; side: 0 | 1; x: number; y: number }
type Layout = { placed: Placed[]; each: number; k: number; left: number; top: number }

/** How well somewhere on a map suits an animal. Nobody would believe a fish in a tree */
function suits(animal: AnimalSeed, land: Land, trees: Land['things'], x: number, y: number) {
  const wetAt = (dx: number, dy: number) => Number(depthAt(land, x + dx, y + dy) > 0)
  let round = 0
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2
    round += wetAt(Math.cos(angle) * 46, Math.sin(angle) * 34) / 8
  }
  const wet = wetAt(0, 0)
  // Trees stand up from their feet, and hide whatever's behind them
  const crown = Math.min(...trees.map((tree) => Math.hypot(tree.x - x, tree.y - 90 - y)), 999)
  const need = thirst(animal)
  if (need === 2) return wet * 9 + round * 6 - Number(crown < 110) * 6
  if (need === 1) return 5 - wet * 3 - Math.abs(round - 0.4) * 14 - Number(crown < 110) * 4
  const dry = -wet * 20 - round * 5
  return isIn(animal, IN_TREES)
    ? dry + 4 - Math.min(crown, 400) / 50
    : dry - Number(crown < 130) * 5
}

/**
 * What an area's known for, each somewhere it could really be. It's across two pages, or all on
 * one where that's all there's room to see. Each is only a
 * shape until they've a photo of it, and opens its own page.
 */
export function areaScene(
  guide: Guide,
  drawings: Drawings,
  id: string,
  animals: AnimalSeed[],
  {
    pages,
    plaque,
    isFound,
    open,
  }: {
    pages: 1 | 2
    plaque: HTMLElement
    isFound: (id: string) => boolean
    open: (animal: AnimalSeed, side: number) => void
  },
): [HTMLElement, HTMLElement | undefined] {
  const scene = sceneOf(guide, id)
  const { land } = scene
  const spots = spotsOn(whereIs(guide, id) as Where, land)
  const trees = land.things.filter(({ kind }) => kind === 'tree')
  // Fish need water to be in, but whoever's beside it only needs its edge
  const needs = [0, 0.25, 1]
  const thirsty =
    animals.reduce((sum, each) => sum + (needs[thirst(each)] ?? 0), 0) / Math.max(1, animals.length)
  const sides = pages > 1 ? ([0, 1] as const) : ([0] as const)
  const layouts = new Map<string, Layout>()

  function layout(width: number, height: number): Layout {
    const key = `${width}x${height}`
    const before = layouts.get(key)
    if (before) return before
    const rem = Number.parseFloat(getComputedStyle(document.documentElement).fontSize) || 16
    const name = [plaque.offsetLeft + plaque.offsetWidth, plaque.offsetTop + plaque.offsetHeight]
    const [named = 0, under = 0] = name
    // Beside the name there's only room for animals when there are two pages
    const hidden = pages > 1 ? 0 : under / height
    const room = width * height * pages * (1 - hidden)
    const fair = Math.sqrt(room / Math.max(1, animals.length)) * (pages > 1 ? 0.62 : 0.72)
    const each = Math.min(SPACE[1], Math.max(SPACE[0], fair))
    // Never past the edge of the map
    const k = Math.max(each / LAND_EACH, (width * pages) / (land.size * TILE))
    const view = viewOf(
      spots,
      land,
      (width * pages) / k,
      height / k,
      Math.min(0.5, thirsty),
      hidden,
    )
    const [left, top] = [view.x - (width * pages) / k / 2, view.y - height / k / 2]
    const roll = dice(hashOf(id))
    const spare: { side: 0 | 1; x: number; y: number; luck: number }[] = []
    const edge = each * 0.55
    for (const side of sides)
      for (let y = edge; y <= height - edge; y += 18)
        for (let x = edge; x <= width - edge; x += 18) {
          const covered = !side && x - edge < named && y - edge < under
          const folded = pages > 1 && (side ? width - x : x) + height - y < CORNER * rem + edge
          if (!covered && !folded) spare.push({ side, x, y, luck: roll() * 1.5 })
        }
    const placed: Placed[] = []
    // Whoever's fussiest first
    for (const animal of animals.toSorted((a, b) => thirst(b) - thirst(a))) {
      let best: { side: 0 | 1; x: number; y: number; score: number } | undefined
      for (const { side, x, y, luck } of spare) {
        const near = Math.min(
          ...placed.map((other) =>
            Math.hypot(other.x + other.side * width - x - side * width, other.y - y),
          ),
          each * 2,
        )
        // Room to breathe, and never on top of each other
        const crowd = near < each ? 40 + (each - near) : (2 - near / each) * 3
        const score =
          suits(animal, land, trees, left + (x + side * width) / k, top + y / k) + luck - crowd
        if (!best || score > best.score) best = { side, x, y, score }
      }
      if (best) placed.push({ animal, side: best.side, x: best.x, y: best.y })
    }
    // Whoever's lowest on the page is in front
    placed.sort((a, b) => a.y - b.y)
    const made = { placed, each, k, left, top }
    layouts.set(key, made)
    return made
  }

  const half = (side: 0 | 1) => {
    const ground = el('canvas', { className: 'land' })
    ground.setAttribute('aria-hidden', 'true')
    const page = el('section', { className: 'page scene' }, ground, !side && plaque)
    let drawn = ''
    const draw = () => {
      const { clientWidth: width, clientHeight: height } = page
      // Turning a page moves it about, which isn't a reason to draw it again
      if (!width || !height || drawn === `${width}x${height}`) return
      drawn = `${width}x${height}`
      const { placed, each, k, left, top } = layout(width, height)
      const dots = Math.min(2, devicePixelRatio)
      ground.width = width * dots
      ground.height = height * dots
      const view = { x: left + (side * width) / k, y: top, wide: width / k, tall: height / k }
      const brush = ground.getContext('2d') as CanvasRenderingContext2D
      brush.setTransform(k * dots, 0, 0, k * dots, -view.x * k * dots, -view.y * k * dots)
      scene.draw(brush, view, k * dots, FINE, [], { weather: false })
      for (const old of page.querySelectorAll('.lives')) old.remove()
      page.append(
        ...placed
          .filter((one) => one.side === side)
          .map(({ animal, x, y }) => {
            // A shrew is drawn smaller than an elephant, but never too small to make out
            const size = each * Math.min(1.3, 0.6 + 0.3 * Math.log10(Math.max(5, animal.cm) / 5))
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
                onclick: () => open(animal, side),
              },
              picture,
            )
            // Keep all of it on the page
            const inside = (at: number, most: number) =>
              Math.min(most - size / 2, Math.max(size / 2, at))
            press.style.cssText = `width:${each}px;height:${each}px;left:${inside(x, width)}px;top:${inside(y, height)}px`
            return press
          }),
      )
    }
    new ResizeObserver(draw).observe(page)
    return page
  }
  return [half(0), pages > 1 ? half(1) : undefined]
}

/** A pale edge, so that it shows up against dark leaves. A filter would be drawn again at each turn */
function glow(canvas: HTMLCanvasElement, dots: number) {
  const brush = canvas.getContext('2d') as CanvasRenderingContext2D
  brush.globalCompositeOperation = 'destination-over'
  brush.shadowColor = 'rgb(255 250 240 / 0.95)'
  brush.shadowBlur = 3 * dots
  brush.drawImage(canvas, 0, 0)
}

/** A view of an area as it is in the game, for when there's no photo of it. Or else, of its landmark */
export function drawArea(canvas: HTMLCanvasElement, guide: Guide, id: string, landmark = false) {
  const scene = sceneOf(guide, id)
  const { size, things } = scene.land
  const famous = landmark && things.find(({ kind }) => BUILDINGS[kind]?.high)
  const [high, half] = famous ? landmarkSize(famous) : [0, 0]
  const shape = canvas.height / canvas.width
  const wide = famous ? Math.max(half * 2 + 60, (high + 90) / shape) : 520
  const tall = wide * shape
  const start = famous ? { x: famous.x, y: famous.y + 40 - tall / 2 } : scene.land.start
  const keep = (at: number, far: number) => Math.max(0, Math.min(size * TILE - far, at - far / 2))
  const view = { x: keep(start.x, wide), y: keep(start.y, tall), wide, tall }
  const k = canvas.width / wide
  const brush = canvas.getContext('2d') as CanvasRenderingContext2D
  brush.setTransform(k, 0, 0, k, -view.x * k, -view.y * k)
  scene.draw(brush, view, k, FINE, [], { weather: false })
}
