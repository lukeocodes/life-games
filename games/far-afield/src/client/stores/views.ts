import { type Drawings, scaleOf } from '../../art/beasts.ts'
import { TOWN_REACH, townThing } from '../../art/buildings.ts'
import { paletteFor } from '../../art/palette.ts'
import { type Mark, type Palette, paint } from '../../art/pen.ts'
import { boat, person } from '../../art/person.ts'
import { kitPicture, wearPicture } from '../../art/things.ts'
import { piecesIn } from '../../play/clothes.ts'
import type { Photo } from '../../play/save.ts'
import type { AnimalSeed, KitSeed, ViewSeed } from '../../seeds/types.ts'
import { type Land, TILE } from '../../world/land.ts'
import type { Context } from '../context.ts'
import { cutOut } from '../cut-out.ts'
import { el } from '../dom.ts'
import { drawPhoto, sceneOf } from '../photo.ts'
import { animalItem, sailorItem } from '../scene.ts'

type Draw = (canvas: HTMLCanvasElement) => void

/** Pictures that have been drawn, by what's in them and their size. Shops redraw a lot. */
const drawn = new Map<string, HTMLCanvasElement>()
const KEPT = 80
const waiting: (() => void)[] = []

/** Some take a moment, so there's only one for each frame. */
function soon(act: () => void) {
  if (waiting.push(act) > 1) return
  const next = () => {
    waiting[0]?.()
    waiting.shift()
    if (waiting.length) requestAnimationFrame(next)
  }
  requestAnimationFrame(next)
}

/** A picture that fills whatever it's put in. With no words, nobody has it read out. */
function picture(key: string, words: string, draw: Draw): HTMLCanvasElement {
  const canvas = el('canvas', { className: 'art' })
  if (words) {
    canvas.setAttribute('role', 'img')
    canvas.setAttribute('aria-label', words)
  } else canvas.setAttribute('aria-hidden', 'true')
  const sized = new ResizeObserver(() => {
    const dots = Math.min(2, devicePixelRatio || 1)
    const [w, h] = [Math.round(canvas.clientWidth * dots), Math.round(canvas.clientHeight * dots)]
    if (!w || !h || (canvas.width === w && canvas.height === h)) return
    canvas.width = w
    canvas.height = h
    const name = `${key}|${w}|${h}`
    const show = (from: HTMLCanvasElement) => {
      // It could have changed size while it waited
      if (canvas.width === w && canvas.height === h) canvas.getContext('2d')?.drawImage(from, 0, 0)
    }
    const kept = drawn.get(name)
    if (kept) return show(kept)
    soon(() => {
      if (!canvas.isConnected) return
      const made = drawn.get(name) ?? el('canvas', { width: w, height: h })
      if (!drawn.has(name)) draw(made)
      drawn.set(name, made)
      for (const old of drawn.keys()) {
        if (drawn.size <= KEPT) break
        drawn.delete(old)
      }
      show(made)
    })
  })
  sized.observe(canvas)
  return canvas
}

type Box = [left: number, top: number, right: number, bottom: number]
/** Draw some marks as big as they fit, standing on the bottom edge. */
function stand(canvas: HTMLCanvasElement, marks: Mark[], palette: Palette, box: Box) {
  const [left, top, right, bottom] = box
  const k = Math.min(canvas.width / (right - left), canvas.height / (bottom - top))
  const context = canvas.getContext('2d') as CanvasRenderingContext2D
  context.setTransform(
    k,
    0,
    0,
    k,
    canvas.width / 2 - ((left + right) / 2) * k,
    canvas.height - bottom * k,
  )
  paint(context, marks, palette)
}

/** The front of a shop, as it looks from the street */
export function front(kind: string): HTMLCanvasElement {
  const [left, up, right, down] = TOWN_REACH[kind] ?? [100, 200, 100, 0]
  const canvas = picture(`front ${kind}`, '', (made) =>
    stand(made, townThing(kind, 0) ?? [], paletteFor('broadleaf', 'summer'), [
      -left,
      -up,
      right,
      down - 6,
    ]),
  )
  canvas.classList.add('front')
  return canvas
}

export const goods = (id: string) =>
  picture(`kit ${id}`, '', (made) => {
    // In the middle, whatever shape it's in
    const spare = Math.max(0, made.height / made.width - 1) * 32
    stand(made, kitPicture(id), {}, [0, -spare, 64, 64 + spare])
  })

/** Something for sale: an outfit on someone, or one thing by itself */
export function ware(context: Context, item: KitSeed): HTMLCanvasElement {
  const [piece, ...others] = piecesIn(item.wear)
  if (!piece) return goods(item.id)
  if (others.length) return tried(context, item)
  return picture(`ware ${item.id}`, '', (made) => {
    const spare = Math.max(0, made.height / made.width - 1) * 32
    const { part, looks } = piece
    stand(made, wearPicture(part, looks[part] ?? '', looks), {}, [0, -spare, 64, 64 + spare])
  })
}

/** Them, in something they're thinking of buying */
export function tried(context: Context, item: KitSeed): HTMLCanvasElement {
  // A whole outfit comes without the hat they have on now
  const bare = piecesIn(item.wear).length > 1 ? { hat: 'none', coat: 'none', glasses: 'none' } : {}
  const looks = { ...context.me.looks, ...bare, ...item.wear }
  return picture(`tried ${JSON.stringify(looks)}`, '', (made) => {
    const facing = item.wear.bag && Object.keys(item.wear).length < 3 ? 'NW' : 'SE'
    const { marks, palette } = person(looks, { facing })
    stand(made, marks, palette, [-50, -142, 50, 10])
  })
}

/** A boat side on, at the same scale as the others */
export const afloat = (size: number) =>
  picture(`boat ${size}`, '', (made) => stand(made, boat(size), {}, [-160, -120, 176, 14]))

export const animal = (each: AnimalSeed, drawings: Drawings, outline = '') =>
  picture(`animal ${each.id} ${outline}`, '', (made) =>
    cutOut(made, each, drawings, outline || undefined),
  )

/** Their passport photo */
export const face = (context: Context) =>
  picture(`face ${JSON.stringify(context.me.looks)}`, 'You, as you look now', (made) => {
    const { marks, palette } = person(context.me.looks, { facing: 'S' })
    stand(made, marks, palette, [-38, -140, 38, -46])
  })

/** One of their photos, all of it, on dark card if it isn't the shape of the frame */
export const photo = (context: Context, each: Photo, words: string) =>
  picture(`photo ${each.n} ${each.at}`, words, (made) => {
    const whole = el('canvas')
    drawPhoto(whole, each, context.guide, context.drawings, Math.max(made.width, made.height))
    const k = Math.min(made.width / whole.width, made.height / whole.height)
    const [w, h] = [whole.width * k, whole.height * k]
    const brush = made.getContext('2d') as CanvasRenderingContext2D
    brush.fillStyle = '#2a322d'
    brush.fillRect(0, 0, made.width, made.height)
    brush.drawImage(whole, (made.width - w) / 2, (made.height - h) / 2, w, h)
  })

/** Open ground with room all round it, and nothing tall in front */
function openSpot(land: Land, room: number): { x: number; y: number } {
  const size = land.size * TILE
  const tall = land.things.filter(({ kind, plant }) => plant || /tree|bush|rock|house/.test(kind))
  let best = { ...land.start, near: 0 }
  for (let y = room; y < size - room; y += 64)
    for (let x = room; x < size - room; x += 64) {
      const tile = Math.floor(y / TILE) * land.size + Math.floor(x / TILE)
      const corner = Math.floor(y / TILE) * (land.size + 1) + Math.floor(x / TILE)
      if (land.solid[tile] || (land.wet[corner] ?? 0) > -30) continue
      let near = Number.POSITIVE_INFINITY
      for (const each of tall) {
        const down = (each.y - y) * (each.y > y ? 0.6 : 1.6)
        near = Math.min(near, Math.hypot(each.x - x, down))
        if (near <= best.near) break
      }
      if (near > best.near) best = { x, y, near }
    }
  return best
}

/** Draw part of a map with some animals on it, showing at least what it has to. */
function drawView(
  made: HTMLCanvasElement,
  context: Context,
  view: Pick<ViewSeed, 'map' | 'day' | 'hour' | 'wide' | 'tall' | 'animals'>,
  /** How far down its middle is */
  down = 0.62,
) {
  const { guide, drawings, me } = context
  const scene = sceneOf(guide, view.map)
  const sea = guide.seas.get(view.map)
  const { x, y } = sea ? scene.land.start : openSpot(scene.land, 300)
  const dots = Math.min(made.width / view.wide, made.height / view.tall)
  const [wide, tall] = [made.width / dots, made.height / dots]
  const part = { x: x - wide / 2, y: y - tall * down, wide, tall }
  const items = view.animals.flatMap(({ id, x: dx, y: dy, flip }) => {
    const each = guide.animals.get(id)
    if (!each) return []
    const { look, colours, cm } = each
    const scale = scaleOf(look, colours, cm)
    return [
      animalItem({ look, x: x + dx, y: y + dy, up: 0, flip, scale } as never, colours, drawings),
    ]
  })
  if (sea) items.push(sailorItem(me.looks, x - view.wide * 0.22, y + 16, 'E', sea.boat))
  const brush = made.getContext('2d') as CanvasRenderingContext2D
  brush.setTransform(dots, 0, 0, dots, -part.x * dots, -part.y * dots)
  scene.draw(brush, part, dots, view, items, {
    weather: false,
    ...(sea ? {} : { clear: { x, y } }),
  })
}

/** What there is to see near a town, or out on a sea */
export function viewOf(context: Context, id: string): HTMLCanvasElement {
  const view = context.guide.world.views.find((each) => each.id === id)
  const looks = context.guide.seas.has(id) ? JSON.stringify(context.me.looks) : ''
  return picture(`view ${id} ${looks}`, '', (made) => view && drawView(made, context, view))
}

/** The same animal from the same spot, zoomed in this far */
export const zoomed = (context: Context, mm: number, words: string) =>
  picture(`zoomed ${mm}`, words, (made) => {
    const wide = 35_244 / mm
    const animals = [{ id: 'red-deer', x: 0, y: 0, flip: false }]
    drawView(
      made,
      context,
      {
        map: 'GB-ENG-05',
        day: 140,
        hour: 10,
        wide,
        tall: wide * 0.5,
        animals,
      },
      0.75,
    )
  })
