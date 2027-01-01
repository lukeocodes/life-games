import { type Drawings, drawAnimal } from '../art/beasts.ts'
import type { Box } from '../art/box.ts'
import { TOWN_REACH, townThing } from '../art/buildings.ts'
import { drawGround, overhead, PIECE } from '../art/ground.ts'
import { bendOf, drawLiving, plantReach } from '../art/living.ts'
import { paletteFor, type Season, seasonOf, snowyFor } from '../art/palette.ts'
import { type Mark, type Palette, paint } from '../art/pen.ts'
import { boat, type Facing, PERSON_REACH, type Pose, person, RIDER_REACH } from '../art/person.ts'
import { REACH, thing } from '../art/scenery.ts'
import { poseOf } from '../play/catch.ts'
import { isOver, LEANING } from '../play/cover.ts'
import type { Where } from '../play/data.ts'
import type { Member } from '../play/meet.ts'
import type { Looks } from '../play/save.ts'
import { type Light, lightAt, type Moment } from '../world/clock.ts'
import { DEEP, depthAt, type Land, type Thing, TILE, underfoot, wetPast } from '../world/land.ts'
import { hashOf } from '../world/random.ts'
import { BUILDINGS, landmarkSize } from '../world/town.ts'
import { flashAt, gustAt, type Lying, lyingAt, type Weather, weatherAt } from '../world/weather.ts'
import { FULL, type Quality } from './quality.ts'
import { drawWeather } from './sky.ts'

/** The colour of the light at each height of the sun */
const TINT = [
  [-14, 118, 134, 190],
  [-6, 144, 138, 186],
  [0, 240, 164, 142],
  [9, 255, 222, 186],
  [24, 255, 255, 255],
] as const
/** People are drawn this much smaller than their drawing */
export const PERSON = 0.62
/** How far the top of a tree moves when something rustles in it, for each unit of its height */
const SHAKE = 0.11
/** How far a street lamp's light reaches */
const GLOW = 210

/** Something that stands up: an animal, a person, a tree or a building */
export type Item = {
  /** The same for everything that looks the same */
  key: string
  drawing: () => { marks: Mark[]; palette: Palette }
  /** How far it's drawn from its foot: left, up, right and down */
  reach: readonly [number, number, number, number]
  x: number
  y: number
  scale: number
  flip?: boolean
  /** How far off the ground it is */
  up?: number
  /** Leaning over, foot and all */
  sway?: number
  /** How far it bends in the wind, if it's a plant */
  bends?: number
  alpha?: number
  /** How much of it's under water, so it isn't drawn */
  sunk?: number
  /** Trees and buildings let us see whoever's behind them */
  thing?: Pick<Thing, 'kind' | 'x' | 'y' | 'scale' | 'plant'>
  shadow?: false
  /** The animals it's one of, if it's an animal on the map */
  group?: object
}
/** What a glow round something says: that it can be used, or that it's what will be used */
export type Glow = 'faint' | 'bright' | undefined

/** A part of the map: its top left corner, and how much is across and down */
export type View = { x: number; y: number; wide: number; tall: number }
type Four = [number, number, number, number]
type Vector = readonly [number, number]
type Sprite = {
  picture: HTMLCanvasElement
  shade: HTMLCanvasElement
  dots: number
  /** Where the picture's left and top edges are from its foot, once the empty edges are cut off */
  left: number
  top: number
  /** The light round it when it can be used, made the first time it's needed */
  halos: Partial<Record<'faint' | 'bright', HTMLCanvasElement>>
}

type Kept = View & { canvas: HTMLCanvasElement; like: string; at: number }
/** How far past the view the shadows of what stands still are kept */
const SPARE = 70
/** How far past the edge of the map anything's drawn: as far as its ground goes */
const BEYOND = PIECE * TILE

/** Draws any part of one map, at any time and any size: for walking, for a camera, or for the album. */
export class Scene {
  readonly where: Where
  readonly land: Land
  season: Season = 'summer'
  palette: Palette = {}
  private readonly pieces = new Map<string, HTMLCanvasElement>()
  private readonly sprites = new Map<string, Sprite>()
  private readonly shadows = document.createElement('canvas')
  private readonly glow = document.createElement('canvas')
  private readonly things: Item[]
  /** The same with what's past the edge too, made the first time someone walks here */
  private wider: Item[] | undefined
  private beyond = false
  private readonly lamps: Item[]
  /** The weather in the picture being drawn, if things in it can move */
  /** How high the highest thing here is */
  private readonly highest: number
  private wind: Weather | undefined
  private shakes: Map<object, number> | undefined
  /** How the trees and the ground are dressed, before any snow: the season, or its bare winter */
  painted: Season = 'summer'
  /** How much snow is on the ground, and on things and their sides, in a few steps */
  private snow = { ground: 0, top: 0, side: 0 }
  /** Whether someone's watching it move, and where its light comes from */
  private live = false
  private quality = FULL
  private lean!: Light
  /** How many more pictures can be made before this one has to be on screen */
  private spare = Number.POSITIVE_INFINITY
  /** The last picture made of each piece of ground, too */
  private readonly under = new Map<string, HTMLCanvasElement>()
  /** The last picture made of each thing, to use until its next one's ready */
  private readonly latest = new Map<string, Sprite>()

  constructor(where: Where, land: Land) {
    this.where = where
    this.land = land
    this.things = land.things.map((each) => {
      const { kind, plant, look } = each
      return {
        key: `${plant?.id ?? kind}${look}`,
        drawing: () =>
          plant
            ? drawLiving(plant.look, plant.colours, { season: this.painted, seed: look })
            : {
                marks: townThing(kind, look, where.plan) ?? thing(kind, look),
                palette: this.palette,
              },
        reach: plant
          ? plantReach(plant.look, look)
          : (TOWN_REACH[kind] ?? REACH[kind] ?? [50, 50, 50, 10]),
        x: each.x,
        y: each.y,
        scale: each.scale / 100,
        flip: each.kind === 'sign' && each.look === 1,
        thing: each,
        ...(plant ? { bends: bendOf(plant.look) } : {}),
      }
    })
    this.highest = Math.max(270, ...land.things.map((each) => landmarkSize(each)[0]))
    this.lamps = this.things.filter(({ key }) => key.startsWith('lamp'))
  }

  /** Put the map in its colours for a day of the year. Snow can be left to the weather. */
  dress(day: number, weather = true): boolean {
    const season = seasonOf(day, this.where.at[1])
    const painted = season === 'snow' && weather ? 'winter' : season
    if (season === this.season && painted === this.painted && this.palette.g1) return false
    this.season = season
    this.painted = painted
    this.palette = paletteFor(this.where.grows, painted)
    return true
  }

  /** The weather somewhere on the map at a moment */
  weather = (moment: Moment): Weather => weatherAt(moment, this.where)

  /** What's past the edge of the map: whatever grows inside it, as in a mirror, and nobody can go there. */
  private past(): Item[] {
    const long = this.land.size * TILE
    const isWet = (x: number, y: number) =>
      wetPast(this.land, Math.round(x / TILE), Math.round(y / TILE)) > -10
    const list: Item[] = []
    for (const each of this.things) {
      const { thing, x, y } = each
      if (!thing || !(thing.plant || thing.kind === 'rock')) continue
      // Out of the wind, because each thing that bends is drawn in several pieces
      const { bends, ...still } = each
      const across = [x, ...(x < BEYOND ? [-x] : x > long - BEYOND ? [2 * long - x] : [])]
      const down = [y, ...(y < BEYOND ? [-y] : y > long - BEYOND ? [2 * long - y] : [])]
      for (const x of across)
        for (const y of down)
          if ((x !== each.x || y !== each.y) && !isWet(x, y))
            list.push({ ...still, x, y, thing: { ...thing, x, y } })
    }
    return list
  }

  overhead = () => overhead(this.land, this.palette)

  draw(
    context: CanvasRenderingContext2D,
    view: View,
    dots: number,
    moment: Moment,
    extra: Item[],
    options: {
      me?: { x: number; y: number }
      /** How faintly to draw whatever they're under or behind */
      faint?: number
      under?: () => void
      torch?: boolean
      clear?: { x: number; y: number }
      glow?: (item: Item) => Glow
      /** Without it, it's a fine, still day */
      weather?: boolean
      /** Leave out everything that moves */
      still?: boolean
      /** Show what grows past the edge. It's never in a photo, where it could cover an animal */
      beyond?: boolean
      /** Draw it as fast as possible, even if some of it's a moment behind */
      live?: boolean
      /** How far anything in the map's `things` is shaken by what's in it, from −1 to 1 */
      shakes?: Map<object, number>
      /** How much to draw. Anything that's kept is drawn in full */
      quality?: Quality
    } = {},
  ) {
    const { weather: outside = true, still = false } = options
    this.dress(moment.day, outside)
    this.quality = options.quality ?? FULL
    const weather = outside ? this.weather(moment) : undefined
    this.wind = still ? undefined : weather
    this.shakes = still ? undefined : options.shakes
    this.settle(outside ? lyingAt(moment, this.where) : { deep: 0, side: 0 }, options.live === true)
    this.spare = options.live ? 4 : Number.POSITIVE_INFINITY
    const sun = lightAt(moment, this.where.at[1])
    // Cloud hides the sun, and what little shadow's left is faint
    const light = { ...sun, dark: sun.dark * (1 - 0.86 * (weather?.cloud ?? 0)) }
    this.live = options.live === true
    this.beyond = options.beyond === true
    const { lamps, falling, banks } = this.quality
    this.lean = light
    this.drawPieces(context, view, dots)
    if (this.beyond && this.where.kind === 'sea') this.drawFarWater(context, view)
    options.under?.()
    const items = this.inView(view, light, extra)
    if (light.dark > 0.01) this.drawShadows(context, view, dots, items, light)
    const dark = Math.max(0, Math.min(1, (3 - light.height) / 9))
    if (lamps && dark && this.lamps.length) this.drawLampShadows(context, view, dots, items, dark)
    const { me, clear, faint = 0.45 } = options
    const at = context.getTransform()
    for (const each of items) {
      const { thing } = each
      // Nothing stands between the camera and someone posing for it
      if (clear && thing && each.y > clear.y && Math.abs(each.x - clear.x) < 260) continue
      const hides = me && thing && isOver(thing, me, options.faint ? LEANING : undefined)
      const alpha = (each.alpha ?? 1) * (hides ? faint : 1)
      const glow = options.glow?.(each)
      this.drawItem(context, view, each, dots, alpha, glow, at)
    }
    context.setTransform(at)
    context.globalAlpha = 1
    const tint = tintAt(light.height, weather, still)
    if (tint) this.drawTint(context, view, tint, dark, options.torch ? me : undefined)
    if (weather) drawWeather(context, view, weather, { still, falling, banks })
  }

  /** Snow deepens a step at a time, so that few pictures have to be made again. */
  private settle({ deep, side }: Lying, live: boolean) {
    const { snow } = this
    // While someone watches, it only changes once it's well past a step, or it would go back and forth
    const step = (now: number, wanted: number, steps: number) =>
      !live || Math.abs(wanted * steps - now) > 0.7 ? Math.round(wanted * steps) : now
    snow.ground = step(snow.ground, Math.min(1, deep * 1.5), 6)
    snow.top = step(snow.top, deep, 5)
    snow.side = step(snow.side, side, 3)
  }

  /** The lightest and darkest a scene gets, as colours to lay over it, with pools of lamplight */
  private drawTint(
    context: CanvasRenderingContext2D,
    view: View,
    tint: string,
    dark: number,
    torch: { x: number; y: number } | undefined,
  ) {
    const { glow } = this
    const scale = 0.25
    // Making a canvas again is slow, so only when the view's a new size
    const [width, height] = [Math.ceil(view.wide * scale), Math.ceil(view.tall * scale)]
    if (glow.width !== width) glow.width = width
    if (glow.height !== height) glow.height = height
    const brush = glow.getContext('2d') as CanvasRenderingContext2D
    brush.globalCompositeOperation = 'copy'
    brush.fillStyle = tint
    brush.fillRect(0, 0, glow.width, glow.height)
    brush.globalCompositeOperation = 'lighten'
    const pool = (x: number, y: number, far: number, colour: string) => {
      const [px, py] = [(x - view.x) * scale, (y - view.y) * scale]
      const long = far * scale
      if (px < -long || py < -long || px > glow.width + long || py > glow.height + long) return
      const fade = brush.createRadialGradient(px, py, 0, px, py, long)
      fade.addColorStop(0, `rgb(${colour} / ${dark})`)
      fade.addColorStop(0.35, `rgb(${colour} / ${dark * 0.8})`)
      fade.addColorStop(1, `rgb(${colour} / 0)`)
      brush.fillStyle = fade
      brush.fillRect(px - long, py - long, long * 2, long * 2)
    }
    if (dark) {
      for (const lamp of this.lamps) pool(lamp.x, lamp.y - 20, GLOW, '255 232 190')
      for (const door of this.land.doors ?? []) pool(door.x, door.y, 90, '255 214 160')
      if (torch) pool(torch.x, torch.y - 20, 190, '255 176 160')
    }
    context.save()
    context.globalCompositeOperation = 'multiply'
    context.imageSmoothingEnabled = true
    context.drawImage(glow, view.x, view.y, glow.width / scale, glow.height / scale)
    context.restore()
  }

  /** Nothing grows at sea to show where the map ends, so past its edge the water's darker. */
  private drawFarWater(context: CanvasRenderingContext2D, { x, y, wide, tall }: View) {
    const long = this.land.size * TILE
    const [right, bottom] = [x + wide, y + tall]
    if (x >= 0 && y >= 0 && right <= long && bottom <= long) return
    context.fillStyle = 'rgb(8 20 48 / 0.4)'
    context.beginPath()
    context.rect(x, y, wide, tall)
    context.rect(0, 0, long, long)
    context.fill('evenodd')
  }

  private drawPieces(context: CanvasRenderingContext2D, view: View, dots: number) {
    const { x, y, wide, tall } = view
    // Close up, the ground goes a little soft, as it would through a lens
    const sharp = Math.min(3, Math.round(dots * 64) / 64)
    const long = PIECE * TILE
    const last = this.land.size / PIECE - 1
    // One more all round, for a view that goes past the edge
    const within = (n: number) => Math.max(-1, Math.min(last + 1, Math.floor(n / long)))
    const seed = hashOf(this.where.id)
    const { painted, snow } = this
    const { lush } = this.quality
    const ground = snow.ground / 6
    const palette = ground ? snowyFor(this.where.grows, this.palette, ground) : this.palette
    const keyOf = (px: number, py: number) =>
      `${px},${py},${sharp},${painted}${snow.ground},${lush}`
    const get = (px: number, py: number) => {
      const key = keyOf(px, py)
      let piece = this.pieces.get(key)
      const before = this.under.get(`${px},${py},${sharp}`)
      // Snow doesn't come all at once, so most of it can wait a moment
      if (!piece && before && !this.canMake(4)) return before
      if (!piece) {
        piece = document.createElement('canvas')
        // Whole dots, so that pieces meet exactly
        piece.width = piece.height = Math.ceil(long * sharp)
        const brush = piece.getContext('2d') as CanvasRenderingContext2D
        const scale = piece.width / long
        brush.setTransform(scale, 0, 0, scale, -px * long * scale, -py * long * scale)
        drawGround(brush, this.land, seed, palette, painted, px, py, ground, lush)
      }
      // Keep the ones used last
      this.pieces.delete(key)
      this.pieces.set(key, piece)
      this.under.set(`${px},${py},${sharp}`, piece)
      return piece
    }
    const over = 0.6 / dots
    for (let py = within(y); py <= within(y + tall); py++)
      for (let px = within(x); px <= within(x + wide); px++)
        context.drawImage(get(px, py), px * long, py * long, long + over, long + over)
    // Draw one piece just out of view before it's needed, so that walking stays smooth
    const near = 200
    ahead: for (let py = within(y - near); py <= within(y + tall + near); py++)
      for (let px = within(x - near); px <= within(x + wide + near); px++)
        if (!this.pieces.has(keyOf(px, py))) {
          get(px, py)
          break ahead
        }
    for (const key of this.pieces.keys()) {
      if (this.pieces.size <= 24) break
      this.pieces.delete(key)
    }
    trim(this.under, 24)
  }

  /** Whether there's time to make a picture now. The first costs what it costs, so there's always one. */
  private canMake(cost: number): boolean {
    if (this.spare <= 0) return false
    this.spare -= cost
    return true
  }

  private sprite(item: Item, dots: number): Sprite {
    const { top, side } = this.snow
    // Snow lies on what stays put, not on animals or people
    const snowy = (item.thing || item.bends) && (top || side)
    const plain = `${item.key}@${dots.toFixed(2)}`
    const key = `${plain}${this.painted}${snowy ? `*${top},${side}` : ''}`
    const already = this.sprites.get(key)
    if (already) return already
    const before = this.latest.get(plain)
    if (before && !this.canMake(1)) return before
    const [left, up, right, down] = item.reach
    const picture = document.createElement('canvas')
    picture.width = Math.max(1, Math.ceil((left + right) * dots))
    picture.height = Math.max(1, Math.ceil((up + down) * dots))
    const brush = picture.getContext('2d') as CanvasRenderingContext2D
    brush.setTransform(dots, 0, 0, dots, left * dots, up * dots)
    const { marks, palette } = item.drawing()
    paint(brush, marks, palette)
    // A roof slopes towards us, so more of it shows
    const roof = BUILDINGS[item.thing?.kind ?? ''] ? 2.6 : 1
    const unit = (dots / item.scale) * 1.7
    if (snowy) layOn(brush, picture, unit, top, item.flip ? -side : side, roof)
    // Its outline in one colour, small, to lay down as a shadow
    const shade = document.createElement('canvas')
    const less = Math.max(1, Math.min(7, picture.width / 24))
    shade.width = Math.max(1, Math.ceil(picture.width / less))
    shade.height = Math.max(1, Math.ceil(picture.height / less))
    const dark = shade.getContext('2d') as CanvasRenderingContext2D
    dark.imageSmoothingQuality = 'high'
    dark.drawImage(picture, 0, 0, shade.width, shade.height)
    dark.globalCompositeOperation = 'source-in'
    dark.fillStyle = '#3a2440'
    dark.fillRect(0, 0, shade.width, shade.height)
    const sprite = { ...cut(picture, shade), dots, halos: {} } as Sprite
    sprite.left = left - sprite.left / dots
    sprite.top = up - sprite.top / dots
    this.sprites.set(key, sprite)
    this.latest.set(plain, sprite)
    trim(this.sprites, 160)
    trim(this.latest, 160)
    return sprite
  }

  /** The dots for each unit of a drawing, in a few sizes so that sprites can be shared */
  private sharpness(item: Item, dots: number): number {
    const wanted = dots * item.scale
    const step = 2 ** (Math.ceil(Math.log2(wanted) * 2) / 2)
    const [left, up, right, down] = item.reach
    return Math.min(step, 1400 / Math.max(left + right, up + down))
  }

  private drawItem(
    context: CanvasRenderingContext2D,
    view: View,
    item: Item,
    dots: number,
    alpha: number,
    glow: Glow,
    at: DOMMatrix,
  ) {
    const push = this.push(item)
    const upright = [-(item.sway ?? 0), -1] as const
    const { x, scale } = item
    const y = item.y - (item.up ?? 0)
    if (!isIn(view, x, y, item, upright, push, glow ? MARGIN : 0)) return
    const sprite = this.sprite(item, this.sharpness(item, dots))
    const { picture, dots: sharp, left, top } = sprite
    context.globalAlpha = alpha
    const foot = [x * at.a + at.e, y * at.d + at.f, at.a] as const
    if (item.sunk) {
      const [, up] = item.reach
      context.save()
      context.setTransform(at)
      context.beginPath()
      context.rect(x - up, y - up * 2, up * 2, up * 2 - item.sunk)
      context.clip()
    }
    // How far its top moves, in dots, says how many pieces it takes to look like a curve
    const cuts = cutsFor(Math.hypot(...push) * item.reach[1] * scale * dots, this.quality.cuts)
    if (glow) {
      const halo = haloOf(sprite, scale, glow)
      const margin = MARGIN / scale
      bend(context, halo, sharp, left + margin, top + margin, item, upright, push, cuts, foot)
    }
    bend(context, picture, sharp, left, top, item, upright, push, cuts, foot)
    if (item.sunk) context.restore()
  }

  /** How far the wind pushes the top of a plant, for each unit of its height */
  private push({ bends, x, y, thing }: Item): Vector {
    // Whatever's in a tree shakes it, wind or not
    const shake = SHAKE * ((thing && this.shakes?.get(thing)) ?? 0)
    if (!bends || !this.wind || !this.quality.cuts) return shake ? [shake, 0] : NOWHERE
    const far = 0.27 * bends * gustAt(this.wind, x, y)
    // We look down at an angle, so leaning north or south looks shorter
    return [far * this.wind.way[0] + shake, far * this.wind.way[1] * 0.55]
  }

  /** Everything in view, or whose shadow could be, from back to front. */
  private inView(view: View, { lean }: Light, extra: Item[]): Item[] {
    const [far, deep] = [Math.abs(lean[0]) * 230 + 190, Math.abs(lean[1]) * 230 + 40]
    const list: Item[] = [...extra]
    if (this.beyond) this.wider ??= [...this.things, ...this.past()].sort((a, b) => a.y - b.y)
    for (const each of (this.beyond && this.wider) || this.things) {
      if (each.y < view.y - deep) continue
      if (each.y > view.y + view.tall + Math.max(deep, this.highest)) break
      // A landmark shows over the edge from further off than anything else
      const [high, wide] = landmarkSize(each.thing)
      if (each.y > view.y + view.tall + Math.max(deep, high)) continue
      if (each.x < view.x - far - wide || each.x > view.x + view.wide + far + wide) continue
      list.push(each)
    }
    return list.sort((a, b) => a.y - b.y)
  }

  /** The shadows of everything standing still, kept for a moment, over a bit more than what's in view */
  private readonly kept = new Map<string, Kept>()

  /**
   * One flat layer for shadows, so that where two meet it's no darker. Most of them hardly move, so
   * while someone watches, those are drawn a few times a second, and the rest every time.
   */
  private cast(
    context: CanvasRenderingContext2D,
    view: View,
    name: string,
    items: Item[],
    light: string,
    lay: (brush: CanvasRenderingContext2D, view: View, k: number, items: Item[]) => void,
    strength: number,
  ) {
    const width = Math.ceil(context.canvas.width / 2)
    const k = width / view.wide
    const brush = clean(this.shadows, width, Math.ceil((width * view.tall) / view.wide))
    if (this.live) {
      const { x, y, wide, tall, canvas } = this.still(view, name, k, light, lay)
      brush.drawImage(canvas, (x - view.x) * k, (y - view.y) * k, wide * k, tall * k)
      lay(
        brush,
        view,
        k,
        items.filter(({ thing }) => !thing),
      )
    } else lay(brush, view, k, items)
    context.save()
    context.globalAlpha = strength
    context.drawImage(this.shadows, view.x, view.y, view.wide, view.tall)
    context.restore()
  }

  private still(
    view: View,
    name: string,
    k: number,
    light: string,
    lay: (brush: CanvasRenderingContext2D, view: View, k: number, items: Item[]) => void,
  ): Kept {
    const now = performance.now()
    const { painted, snow, kept } = this
    const like = `${this.beyond},${k},${light},${painted},${snow.top},${snow.side}`
    const old = kept.get(name)
    if (
      old?.like === like &&
      now - old.at < this.quality.shadows &&
      view.x >= old.x &&
      view.y >= old.y &&
      view.x + view.wide <= old.x + old.wide &&
      view.y + view.tall <= old.y + old.tall
    )
      return old
    const wide = Math.ceil((view.wide + SPARE * 2) * k)
    const tall = Math.ceil((view.tall + SPARE * 2) * k)
    const canvas = old?.canvas ?? document.createElement('canvas')
    // On whole dots, so that they don't shimmer each time
    const [x, y] = [Math.floor((view.x - SPARE) * k) / k, Math.floor((view.y - SPARE) * k) / k]
    const next = { canvas, like, at: now, x, y, wide: wide / k, tall: tall / k }
    const lean = this.lean
    lay(
      clean(canvas, wide, tall),
      next,
      k,
      this.inView(next, lean, []).filter(({ thing }) => thing),
    )
    kept.set(name, next)
    return next
  }

  private lay(
    brush: CanvasRenderingContext2D,
    view: View,
    k: number,
    dots: number,
    item: Item,
    lean: Vector,
    cuts: number,
  ) {
    const high = item.up ?? 0
    const [x, y] = [item.x + lean[0] * high, item.y + lean[1] * high]
    const push = this.push(item)
    if (!isIn(view, x, y, item, lean, push, 0)) return
    const { shade, picture, dots: sharp, left, top } = this.sprite(item, this.sharpness(item, dots))
    const foot = [(x - view.x) * k, (y - view.y) * k, k] as const
    const less = (sharp * shade.width) / picture.width
    bend(brush, shade, less, left, top, item, lean, push, push === NOWHERE ? 1 : cuts, foot)
  }

  private drawShadows(
    context: CanvasRenderingContext2D,
    view: View,
    dots: number,
    items: Item[],
    { lean, dark }: Light,
  ) {
    // One that lies flat across the screen is drawn twice, a little apart, so it's never a line
    const thin = 0.16 - Math.abs(lean[1])
    const all = (brush: CanvasRenderingContext2D, view: View, k: number, items: Item[]) => {
      for (const extra of thin > 0 ? [-thin, thin] : [0])
        for (const each of items)
          if (each.shadow !== false)
            this.lay(brush, view, k, dots, each, [lean[0], lean[1] + extra], 4)
    }
    const sun = lean.map((n) => n.toFixed(2)).join()
    this.cast(context, view, 'sun', items, sun, all, dark)
  }

  /** Each lamp throws its own shadow of whatever's near it, away from the lamp. */
  private drawLampShadows(
    context: CanvasRenderingContext2D,
    view: View,
    dots: number,
    items: Item[],
    dark: number,
  ) {
    const all = (brush: CanvasRenderingContext2D, view: View, k: number, items: Item[]) => {
      for (const each of items) {
        if (
          each.shadow === false ||
          each.scale * each.reach[1] > 170 ||
          each.key.startsWith('lamp')
        )
          continue
        for (const lamp of this.lamps) {
          const [dx, dy] = [each.x - lamp.x, each.y - lamp.y]
          const far = Math.hypot(dx, dy)
          if (far > GLOW || far < 4) continue
          brush.globalAlpha = 0.55 * (1 - far / GLOW)
          const long = Math.min(1.3, 0.25 + far / 130)
          const lean = [(dx / far) * long, (dy / far) * long * 0.7 || 0.1] as const
          // These are see-through, so they're drawn in one piece
          this.lay(brush, view, k, dots, each, lean, 1)
        }
      }
      brush.globalAlpha = 1
    }
    this.cast(context, view, 'lamps', items, '', all, 0.5 * dark)
  }
}

/** An empty canvas of a size. Making one again is slow, so it's only cleared if it's the right size. */
function clean(canvas: HTMLCanvasElement, width: number, height: number) {
  if (canvas.width !== width) canvas.width = width
  if (canvas.height !== height) canvas.height = height
  const brush = canvas.getContext('2d') as CanvasRenderingContext2D
  brush.setTransform(1, 0, 0, 1, 0, 0)
  brush.globalAlpha = 1
  brush.clearRect(0, 0, width, height)
  return brush
}

/** Let go of what was made longest ago. */
function trim(made: Map<string, unknown>, most: number) {
  for (const old of made.keys()) {
    if (made.size <= most) break
    made.delete(old)
  }
}

/** Whether any of something standing at a point, or of its shadow, is in view. `rise` is as for `bend`. */
function isIn(
  view: View,
  x: number,
  y: number,
  { reach: [left, up, right, down], scale }: Item,
  rise: Vector,
  push: Vector,
  spare: number,
): boolean {
  const [topX, topY] = [(rise[0] + push[0]) * up * scale, (rise[1] + push[1]) * up * scale]
  const [footX, footY] = [Math.abs(rise[0]) * down * scale, Math.abs(rise[1]) * down * scale]
  const side = Math.max(left, right) * scale + spare
  return (
    x + Math.max(0, topX) + footX + side > view.x &&
    x + Math.min(0, topX) - footX - side < view.x + view.wide &&
    y + Math.max(0, topY) + footY + spare > view.y &&
    y + Math.min(0, topY) - footY - spare < view.y + view.tall
  )
}

/** How far a glow can reach, on the map */
const MARGIN = 60
/** A thin bright edge round something, and a soft light round that. Blurring's slow, so it's done once. */
function haloOf({ picture, dots, halos }: Sprite, scale: number, glow: 'faint' | 'bright') {
  const already = halos[glow]
  if (already) return already
  const unit = dots / scale
  const halo = document.createElement('canvas')
  const margin = MARGIN * unit
  halo.width = Math.ceil(picture.width + margin * 2)
  halo.height = Math.ceil(picture.height + margin * 2)
  const brush = halo.getContext('2d') as CanvasRenderingContext2D
  const put = () => brush.drawImage(picture, margin, margin)
  const bright = glow === 'bright'
  brush.shadowColor = bright ? '#fff0b8' : 'rgb(255 240 184 / 0.7)'
  brush.shadowBlur = (bright ? 22 : 12) * unit
  put()
  if (bright) put()
  brush.shadowBlur = 0
  const edge = (bright ? 2.6 : 1.6) * unit
  for (let i = 0; i < 8; i++) {
    brush.shadowOffsetX = Math.cos((i * Math.PI) / 4) * edge
    brush.shadowOffsetY = Math.sin((i * Math.PI) / 4) * edge
    put()
  }
  halos[glow] = halo
  return halo
}

/** A small copy of a picture, for finding its edges */
let small: CanvasRenderingContext2D | undefined
const CELLS = 48
/**
 * Cut the empty edges off a picture and its shade, because every dot costs the same to draw, empty or
 * not. Says how much came off the left and the top.
 */
function cut(picture: HTMLCanvasElement, shade: HTMLCanvasElement) {
  if (!small) {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = CELLS
    small = canvas.getContext('2d', { willReadFrequently: true }) as CanvasRenderingContext2D
    small.imageSmoothingQuality = 'high'
    small.globalCompositeOperation = 'copy'
  }
  small.drawImage(picture, 0, 0, CELLS, CELLS)
  const { data } = small.getImageData(0, 0, CELLS, CELLS)
  let [l, t, r, b] = [CELLS, CELLS, -1, -1]
  for (let y = 0; y < CELLS; y++)
    for (let x = 0; x < CELLS; x++)
      if (data[(y * CELLS + x) * 4 + 3]) {
        l = Math.min(l, x)
        r = Math.max(r, x)
        t = Math.min(t, y)
        b = Math.max(b, y)
      }
  // A cell to spare all round, in case something thin was lost in the small copy
  ;[l, t, r, b] = [
    Math.max(0, l - 1),
    Math.max(0, t - 1),
    Math.min(CELLS, r + 2),
    Math.min(CELLS, b + 2),
  ]
  const [wide, tall] = [(r - l) / CELLS, (b - t) / CELLS]
  if (r <= l || wide * tall > 0.85) return { picture, shade, left: 0, top: 0 }
  const part = (from: HTMLCanvasElement, x: number, y: number, width: number, height: number) => {
    const to = document.createElement('canvas')
    to.width = width
    to.height = height
    to.getContext('2d')?.drawImage(from, -x, -y)
    return to
  }
  // Whole dots of the shade, so that both are cut in the same place
  const less = [picture.width / shade.width, picture.height / shade.height] as const
  const sx = Math.floor((l / CELLS) * shade.width)
  const sy = Math.floor((t / CELLS) * shade.height)
  const sw = Math.min(shade.width - sx, Math.ceil(wide * shade.width) + 1)
  const sh = Math.min(shade.height - sy, Math.ceil(tall * shade.height) + 1)
  const [x, y] = [Math.round(sx * less[0]), Math.round(sy * less[1])]
  return {
    picture: part(picture, x, y, Math.round(sw * less[0]), Math.round(sh * less[1])),
    shade: part(shade, sx, sy, sw, sh),
    left: x,
    top: y,
  }
}

/** A thing's own outline, for working out which of its edges snow lies on */
let edges: HTMLCanvasElement | undefined
/**
 * Lay snow on a picture: along every edge that faces up, and down the side the wind drove it at.
 * What's left of a shape after taking away the same shape moved a little is just that edge.
 */
function layOn(
  context: CanvasRenderingContext2D,
  picture: HTMLCanvasElement,
  unit: number,
  top: number,
  side: number,
  roof: number,
) {
  edges ??= document.createElement('canvas')
  const { width, height } = picture
  /** `thick` leaves out twigs, which can only hold a little */
  const lay = (dx: number, dy: number, colour: string, thick = false) => {
    if (!edges) return
    edges.width = width
    edges.height = height
    const brush = edges.getContext('2d') as CanvasRenderingContext2D
    brush.drawImage(picture, 0, 0)
    brush.globalCompositeOperation = 'destination-out'
    brush.drawImage(picture, dx, dy)
    if (thick) {
      brush.globalCompositeOperation = 'destination-in'
      brush.drawImage(picture, -dx * 1.1, -dy * 1.1)
    }
    brush.globalCompositeOperation = 'source-in'
    brush.fillStyle = colour
    brush.fillRect(0, 0, width, height)
    context.save()
    context.setTransform(1, 0, 0, 1, 0, 0)
    context.drawImage(edges, 0, 0)
    context.restore()
  }
  const [down, along] = [(top ? 1 + top * 1.3 : 0) * unit * roof, -side * 3.4 * unit]
  const little = Math.min(down, 1.5 * unit)
  // Its shaded underside first, so that it looks thick
  if (side) lay(along * 1.3, 0, '#c9d8e4', true)
  if (top) lay(along * 0.25, down * 1.3, '#c9d8e4', true)
  if (side) lay(Math.sign(along) * Math.min(Math.abs(along), 1.2 * unit), 0, '#f6fafc')
  if (side) lay(along, 0, '#f6fafc', true)
  if (top) lay(0, little, '#fbfdfe')
  if (top) lay(along * 0.2, down, '#fbfdfe', true)
}

const NOWHERE: Vector = [0, 0]
/** How many pieces to bend a thing in. Each is more to draw */
const cutsFor = (far: number, most: number) =>
  Math.max(1, Math.min(most, Math.ceil(Math.sqrt(far))))

/**
 * Draw something standing on its foot, and leave the brush wherever that took it. `rise` is where one unit of its height goes: straight
 * up the screen for the thing itself, and along the ground for its shadow. The wind's `push` moves its
 * top and leaves its foot, so it's cut across into pieces that each lean a little more.
 */
function bend(
  context: CanvasRenderingContext2D,
  picture: HTMLCanvasElement,
  sharp: number,
  /** Where the picture's left and top edges are, from the foot */
  left: number,
  top: number,
  { reach: [, up], flip, scale: size }: Item,
  rise: Vector,
  push: Vector,
  cuts: number,
  /** Where its foot goes on the canvas, and how many dots there are for each unit of the map */
  [e, f, d]: readonly [number, number, number],
) {
  const [wide, tall] = [picture.width / sharp, picture.height / sharp]
  const over = (height: number) => (height > 0 ? height ** 2 / up : 0)
  /** The height that's drawn on the edge of a dot near this one, so that no line shows between pieces */
  const edge = (height: number) => {
    const line = Math.round(d * size * (rise[1] * height + push[1] * over(height)) + f)
    let h = height
    for (let i = 0; i < 3; i++) h = ((line - f) / (d * size) - push[1] * over(h)) / rise[1]
    return h
  }
  let low = top - tall
  for (let i = 1; i <= cuts; i++) {
    const last = i === cuts
    // One piece leans all the way over. With more, the foot stays where it is
    const whole = last ? up : rise[1] === -1 ? edge((up * i) / cuts) : (up * i) / cuts
    // The picture may stop short of the top, but it leans as if it didn't
    const high = last ? top : Math.min(top, whole)
    if (high <= low) continue
    const [from, to] = [Math.max(0, low), Math.max(whole, 1)]
    const slope = (over(to) - over(from)) / (to - from)
    const more = over(from) - slope * from
    const [vx, vy] = [rise[0] + push[0] * slope, rise[1] + push[1] * slope]
    // Set in one go, because on a phone every call to a canvas is work for its processor
    const z = d * size
    context.setTransform(
      flip ? -z : z,
      0,
      -vx * z,
      -vy * z,
      e + push[0] * more * z,
      f + push[1] * more * z,
    )
    context.drawImage(
      picture,
      0,
      (top - high) * sharp,
      picture.width,
      (high - low) * sharp,
      -left,
      -high,
      wide,
      high - low,
    )
    low = high
  }
}

/** The colour of the light, with the grey of the clouds and any lightning */
function tintAt(height: number, weather?: Weather, still?: boolean): string | undefined {
  const after = TINT.findIndex(([from]) => height < from)
  const cloud = weather
    ? weather.cloud * (0.5 - 0.35 * weather.snow) + weather.rain * 0.3 + weather.storm * 0.2
    : 0
  if (after < 0 && cloud < 0.02) return
  const b = TINT[after < 0 ? TINT.length - 1 : after] as (typeof TINT)[number]
  const a = after < 0 ? b : (TINT[Math.max(0, after - 1)] as (typeof TINT)[number])
  const t = a === b ? 0 : (height - a[0]) / (b[0] - a[0])
  const dull = height > -6 && weather ? 0.7 * Math.max(weather.cloud, weather.fog) : 0
  const flash = weather && !still ? flashAt(weather) * 0.55 : 0
  const mix = (i: 1 | 2 | 3) => {
    const clear = a[i] + (b[i] - a[i]) * t
    // A low sun can't colour much through cloud or fog
    const even = (a[1] + a[2] + a[3] + (b[1] + b[2] + b[3] - a[1] - a[2] - a[3]) * t) / 3
    const pale = clear + (even - clear) * dull
    const grey = pale * (1 - cloud * ([0.42, 0.34, 0.24][i - 1] as number))
    return Math.round(grey + (255 - grey) * flash)
  }
  return `rgb(${mix(1)} ${mix(2)} ${mix(3)})`
}

// Things to put in a scene

const pictures = new Map<string, ReturnType<typeof drawAnimal>>()
/** An animal's drawing, made once. */
export function pictureOf(look: string, colours: string[], drawings: Drawings) {
  const key = `${look}|${colours}`
  let picture = pictures.get(key)
  if (!picture) {
    picture = drawAnimal(look, colours, drawings)
    pictures.set(key, picture)
  }
  return picture
}

/** An animal, standing with its middle over its spot, as `boxAt` in `src/play/meet.ts` says. */
export function animalItem(member: Member, colours: string[], drawings: Drawings): Item {
  const picture = pictureOf(member.look, colours, drawings)
  const [left, top, right, bottom] = picture.box as Box
  const middle = (left + right) / 2
  const edge = 3
  return {
    key: `${member.look}|${colours}`,
    drawing: () => ({
      marks: [{ move: [1, 0, 0, 1, -middle, -bottom], marks: picture.marks }],
      palette: { ...picture.palette, bark: '#6d4a34', leaf: '#6f9148' },
    }),
    reach: [middle - left + edge, bottom - top + edge, right - middle + edge, edge],
    x: member.x,
    y: member.y,
    up: member.up,
    scale: member.scale,
    // Drawn facing right
    flip: member.flip,
  }
}

export function personItem(
  looks: Looks,
  x: number,
  y: number,
  facing: Facing,
  rest: Omit<Pose, 'facing'> = {},
): Item {
  const pose = { ...rest, facing }
  return {
    key: `person${JSON.stringify([looks, pose])}`,
    drawing: () => person(looks, pose),
    reach: rest.ride === undefined ? PERSON_REACH : RIDER_REACH,
    x,
    y,
    scale: PERSON,
  }
}

/** Boats are only drawn from the side, so whoever's aboard sits side on too. */
export function sailorItem(
  looks: Looks,
  x: number,
  y: number,
  facing: Facing,
  size: number,
  arms?: 'hold',
): Item {
  return {
    key: `sailor${size}${arms}${JSON.stringify(looks)}`,
    drawing: () => {
      const { marks, palette } = person(looks, arms ? { facing: 'SE', arms } : { facing: 'E' })
      return { marks: [{ move: [1, 0, 0, 1, 0, -6], marks }, ...boat(size)], palette }
    },
    reach: [160, 136, 176, 14],
    x,
    y: y + 6,
    scale: PERSON,
    flip: facing.includes('W'),
  }
}

/** How much of someone at a point is under water, if they're wading */
export const sunkAt = (land: Land, x: number, y: number) =>
  underfoot(land, x, y) === 'water' ? 4 + Math.min(1, depthAt(land, x, y) / DEEP) * 15 : 0

/** Someone as they look from above the water, wherever they're standing */
export const inWater = (land: Land, item: Item): Item => {
  const sunk = sunkAt(land, item.x, item.y)
  return sunk ? { ...item, sunk, up: 0, shadow: false } : item
}

/** Rings round someone who's wading. They spread faster while they move. */
export function drawWading(
  context: CanvasRenderingContext2D,
  scene: Scene,
  { x, y }: { x: number; y: number },
  stride: number,
) {
  const sunk = sunkAt(scene.land, x, y)
  if (!sunk) return
  context.save()
  context.strokeStyle = scene.palette.waterL ?? '#bcdde2'
  context.lineWidth = 2.2
  for (const late of [0, 0.5]) {
    const ring = (stride / 40 + late) % 1
    context.globalAlpha = 0.9 * (1 - ring * 0.8)
    context.beginPath()
    context.ellipse(x, y - sunk, 13 + ring * 14, 5 + ring * 6, 0, 0, 7)
    context.stroke()
  }
  context.restore()
}

/** Someone holding up what they caught, at its real size next to them. At sea they're in a boat. */
export function catchItems(
  { land }: Scene,
  looks: Looks,
  fish: { look: string; colours: string[]; cm: number },
  { x, y }: { x: number; y: number },
  cold: boolean,
  drawings: Drawings,
  boatSize?: number,
): Item[] {
  const { scale, hung, at } = poseOf(fish, fish.cm, x, y)
  const picture = pictureOf(fish.look, fish.colours, drawings)
  const [left, top, right, bottom] = picture.box as Box
  const [mx, my] = [(left + right) / 2, (top + bottom) / 2]
  const move: [number, number, number, number, number, number] = hung
    ? [0, -1, 1, 0, -my, mx]
    : [1, 0, 0, 1, -mx, -my]
  const reach = Math.max(right - left, bottom - top) / 2 + 6
  return [
    boatSize
      ? sailorItem(looks, x, y, 'SE', boatSize, 'hold')
      : inWater(land, personItem(looks, x, y, 'SE', { arms: 'hold', cold })),
    {
      key: `catch${fish.look}${fish.colours}${hung}`,
      drawing: () => ({ marks: [{ move, marks: picture.marks }], palette: picture.palette }),
      reach: [reach, reach, reach, reach],
      x: at.x,
      // In front of them, wherever its middle is
      y: y + 7,
      up: y + 7 - at.y,
      scale,
      shadow: false,
    },
  ]
}

/** A clump of long grass, or of flowers, that an animal could be in */
export function clumpItems(
  scene: Scene,
  kind: 'grass' | 'flowers',
  spot: { x: number; y: number },
  look: number,
  x: number,
  y: number,
  sway: number,
): Item[] {
  const season = scene.painted
  // All one kind, whichever grows where the animal is
  const [tx, ty] = [Math.floor(spot.x / TILE), Math.floor(spot.y / TILE)]
  const name = kind === 'grass' ? 'grass' : 'flower'
  const plant = scene.land.low?.(name, 'clump', tx, ty, season)
  if (!plant) return []
  return [
    {
      key: `clump ${plant.id}${look}`,
      drawing: () => drawLiving(plant.look, plant.colours, { season, seed: look }),
      reach: plantReach(plant.look, look),
      x,
      y,
      scale: 0.9,
      sway,
      bends: bendOf(plant.look),
    },
  ]
}
