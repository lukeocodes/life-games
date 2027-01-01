import type { Drawings } from '../art/beasts.ts'
import { dice } from '../art/pen.ts'
import type { Chapter } from '../play/chapters.ts'
import { type Guide, type Where, whereIs } from '../play/data.ts'
import { isWater, type Spot, spotsOn } from '../play/spots.ts'
import type { AnimalSeed } from '../seeds/types.ts'
import { type Land, TILE } from '../world/land.ts'
import { hashOf } from '../world/random.ts'
import { cutOut } from './cut-out.ts'
import { el } from './dom.ts'
import { sceneOf } from './photo.ts'

/** How much of the map both pages show together, from top to bottom */
const TALL = 640
const WIDE = 1100
/** Noon on a day when the trees are out, wherever it is */
const FINE = { day: 150, hour: 12 }
const MOST = 14

type Placed = { animal: AnimalSeed; x: number; y: number; size: number }

/** The best view on a map: plenty of kinds of places to live, and not too many trees in the way */
function viewOf(
  spots: Spot[],
  { size, things, wet }: Land,
): { x: number; y: number; near: Spot[] } {
  const across = size * TILE
  /** How much of a view is water, from 0 to 1 */
  const wetness = (x: number, y: number) => {
    let n = 0
    for (let i = 0; i < 80; i++) {
      const tx = Math.floor((x + ((i % 10) / 9 - 0.5) * WIDE) / TILE)
      const ty = Math.floor((y + (Math.floor(i / 10) / 7 - 0.5) * TALL) / TILE)
      n += (wet[ty * (size + 1) + tx] ?? 0) > 0 ? 1 : 0
    }
    return n / 80
  }
  const trees = things.filter(({ kind }) => kind === 'tree')
  // Nobody would see a fish through a treetop
  const clear = spots.filter(
    ({ kind, x, y }) =>
      kind === 'tree' ||
      kind === 'song' ||
      !trees.some((tree) => Math.abs(tree.x - x) < 80 && tree.y > y && tree.y - y < 170),
  )
  let best = { x: across / 2, y: across / 2, near: [] as Spot[], score: -Infinity }
  for (const { x: sx, y: sy } of clear) {
    // Nothing past the edge of the map
    const x = Math.min(across - WIDE / 2, Math.max(WIDE / 2, sx))
    const y = Math.min(across - TALL / 2, Math.max(TALL / 2, sy))
    const near = clear.filter(
      (spot) =>
        Math.abs(spot.x - x) < WIDE / 2 - 50 &&
        spot.y - y > 70 - TALL / 2 &&
        spot.y - y < TALL / 2 - 30 &&
        // Nobody can see what's in the fold, or under the name of the place
        Math.abs(spot.x - x) > 60 &&
        (spot.x - x > 380 - WIDE / 2 || spot.y - y > 260 - TALL / 2),
    )
    const hidden = trees.filter(
      (tree) => Math.abs(tree.x - x) < WIDE / 2 && Math.abs(tree.y - y - 40) < TALL / 2,
    ).length
    const score =
      new Set(near.map(({ kind }) => kind)).size * 3 +
      near.length -
      hidden * 0.7 -
      Math.max(0, wetness(x, y) - 0.25) * 30
    if (score > best.score) best = { x, y, near, score }
  }
  return best
}

/** Which animals to show, each somewhere it could really be */
function cast(chapter: Chapter, near: Spot[], known: (id: string) => number, seed: number) {
  const roll = dice(seed)
  const left = chapter.animals
    // What a habitat's known for, which is mostly what's big, and not what's only by its sea
    .filter(({ land }) => !land.length || land.includes(chapter.id))
    .map((animal) => ({ animal, luck: roll() - Math.min(300, animal.cm) / 300 }))
    .sort((a, b) => known(b.animal.id) - known(a.animal.id) || a.luck - b.luck)
    .map(({ animal }) => animal)
  const placed: Placed[] = []
  const shown = new Map<string, number>()
  // Two to a spot, side by side, once every spot has one
  const beside = near
    .filter(({ kind }) => !isWater(kind))
    .map((spot, i) => ({
      ...spot,
      x: spot.x + (i % 2 ? 78 : -78),
      y: spot.y + 16,
    }))
  for (const { kind, x, y } of [...near, ...beside]) {
    if (placed.length >= MOST) break
    const homes: string[] =
      kind === 'town' ? ['town', 'grass', 'open'] : kind === 'shoal' ? [chapter.id] : [kind]
    // Those they know first, then not the same group each time if there's a choice
    const [next] = left
      .filter(({ home }) => home.some((each) => homes.includes(each)))
      .sort(
        (a, b) =>
          known(b.id) - known(a.id) || (shown.get(a.group) ?? 0) - (shown.get(b.group) ?? 0),
      )
    if (!next) continue
    shown.set(next.group, (shown.get(next.group) ?? 0) + 1)
    left.splice(left.indexOf(next), 1)
    // Small ones are drawn bigger than they are, or nobody could find them to press
    placed.push({ animal: next, x, y, size: Math.min(130, 46 + next.cm * 0.6) })
  }
  return placed
}

/** A habitat across two pages, with what lives there in it. Each one opens its own page. */
export function habitatScene(
  guide: Guide,
  drawings: Drawings,
  chapter: Chapter,
  map: string,
  known: (id: string) => number,
  open: (animal: AnimalSeed) => void,
): [HTMLElement, HTMLElement] {
  const scene = sceneOf(guide, map)
  const spots = spotsOn(whereIs(guide, map) as Where, scene.land)
  const view = viewOf(spots, scene.land)
  const placed = cast(chapter, view.near, known, hashOf(map))

  const half = (side: 0 | 1) => {
    const canvas = el('canvas', { className: 'land' })
    canvas.setAttribute('aria-hidden', 'true')
    const page = el('section', { className: 'page scene' }, canvas)
    const draw = () => {
      const { clientWidth: width, clientHeight: height } = page
      if (!width || !height) return
      const dots = Math.min(2, devicePixelRatio)
      canvas.width = width * dots
      canvas.height = height * dots
      // Wide enough for everything, and as tall as that makes it
      const wide = Math.max(WIDE / 2, (TALL * width) / height)
      const tall = (wide * height) / width
      const [x, y] = [side ? view.x : view.x - wide, view.y - tall / 2]
      const k = (width * dots) / wide
      const brush = canvas.getContext('2d') as CanvasRenderingContext2D
      brush.setTransform(k, 0, 0, k, -x * k, -y * k)
      scene.draw(brush, { x, y, wide, tall }, k, FINE, [], { weather: false })
      for (const old of page.querySelectorAll('.lives')) old.remove()
      const here = placed.filter((each) => each.x >= view.x === Boolean(side))
      page.append(
        ...here.map(({ animal, x: ax, y: ay, size }) => {
          const across = Math.max(44, (size * width) / wide)
          const picture = el('canvas', { width: across * dots, height: across * dots })
          // Only its shape, until they've a photo of it
          const found = known(animal.id) === 2
          cutOut(picture, animal, drawings, found ? undefined : '#1c2a22')
          const button = el(
            'button',
            { type: 'button', className: 'lives', onclick: () => open(animal) },
            picture,
          )
          button.style.width = `${across}px`
          button.classList.toggle('outline', !found)
          button.ariaLabel = animal.name
          button.title = animal.name
          button.style.left = `${((ax - x) / wide) * 100}%`
          button.style.top = `${((ay - y) / tall) * 100}%`
          return button
        }),
      )
    }
    new ResizeObserver(draw).observe(page)
    return page
  }
  return [half(0), half(1)]
}
