import { type Drawings, drawAnimal } from '../art/beasts.ts'
import type { Box } from '../art/box.ts'
import { TOWN_REACH, townThing } from '../art/buildings.ts'
import { drawGround, overhead, PIECE } from '../art/ground.ts'
import { drawLiving, plantReach } from '../art/living.ts'
import { paletteFor, type Season, seasonOf } from '../art/palette.ts'
import { type Mark, type Palette, paint } from '../art/pen.ts'
import { boat, type Facing, PERSON_REACH, type Pose, person } from '../art/person.ts'
import { REACH, thing } from '../art/scenery.ts'
import { poseOf } from '../play/catch.ts'
import { isOver, LEANING } from '../play/cover.ts'
import type { Where } from '../play/data.ts'
import type { Member } from '../play/meet.ts'
import type { Looks } from '../play/save.ts'
import { type Light, lightAt, type Moment } from '../world/clock.ts'
import { type Land, type Thing, TILE } from '../world/land.ts'
import { hashOf } from '../world/random.ts'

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
  /** Leaning in the wind */
  sway?: number
  alpha?: number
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
type Sprite = { picture: HTMLCanvasElement; shade: HTMLCanvasElement; dots: number }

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
  private readonly lamps: Item[]

  constructor(where: Where, land: Land) {
    this.where = where
    this.land = land
    this.things = land.things.map((each) => {
      const { kind, plant, look } = each
      return {
        key: `${plant?.id ?? kind}${look}`,
        drawing: () =>
          plant
            ? drawLiving(plant.look, plant.colours, { season: this.season, seed: look })
            : {
                marks: townThing(kind, look) ?? thing(kind, look),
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
      }
    })
    this.lamps = this.things.filter(({ key }) => key.startsWith('lamp'))
  }

  /** Put the map in its colours for a day of the year. */
  dress(day: number): boolean {
    const season = seasonOf(day, this.where.at[1])
    if (season === this.season && this.palette.g1) return false
    this.season = season
    this.palette = paletteFor(this.where.grows, season)
    this.pieces.clear()
    this.sprites.clear()
    return true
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
    } = {},
  ) {
    this.dress(moment.day)
    const light = lightAt(moment, this.where.at[1])
    this.drawPieces(context, view, dots)
    options.under?.()
    const items = this.inView(view, light, extra)
    if (light.dark > 0.01) this.drawShadows(context, view, dots, items, light)
    const dark = Math.max(0, Math.min(1, (3 - light.height) / 9))
    if (dark && this.lamps.length) this.drawLampShadows(context, view, dots, items, dark)
    const { me, clear, faint = 0.45 } = options
    for (const each of items) {
      const { thing } = each
      // Nothing stands between the camera and someone posing for it
      if (clear && thing && each.y > clear.y && Math.abs(each.x - clear.x) < 260) continue
      const hides = me && thing && isOver(thing, me, options.faint ? LEANING : undefined)
      const alpha = (each.alpha ?? 1) * (hides ? faint : 1)
      const glow = options.glow?.(each)
      if (glow) this.drawGlow(context, each, dots, alpha, glow)
      this.drawItem(context, each, dots, alpha)
    }
    const tint = tintAt(light.height)
    if (tint) this.drawTint(context, view, tint, dark, options.torch ? me : undefined)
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
    glow.width = Math.ceil(view.wide * scale)
    glow.height = Math.ceil(view.tall * scale)
    const brush = glow.getContext('2d') as CanvasRenderingContext2D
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

  private drawPieces(context: CanvasRenderingContext2D, view: View, dots: number) {
    const { x, y, wide, tall } = view
    // Close up, the ground goes a little soft, as it would through a lens
    const sharp = Math.min(3, Math.round(dots * 64) / 64)
    const long = PIECE * TILE
    const last = this.land.size / PIECE - 1
    const within = (n: number) => Math.max(0, Math.min(last, Math.floor(n / long)))
    const seed = hashOf(this.where.id)
    const get = (px: number, py: number) => {
      const key = `${px},${py},${sharp}`
      let piece = this.pieces.get(key)
      if (!piece) {
        piece = document.createElement('canvas')
        // Whole dots, so that pieces meet exactly
        piece.width = piece.height = Math.ceil(long * sharp)
        const brush = piece.getContext('2d') as CanvasRenderingContext2D
        const scale = piece.width / long
        brush.setTransform(scale, 0, 0, scale, -px * long * scale, -py * long * scale)
        drawGround(brush, this.land, seed, this.palette, this.season, px, py)
      }
      // Keep the ones used last
      this.pieces.delete(key)
      this.pieces.set(key, piece)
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
        if (!this.pieces.has(`${px},${py},${sharp}`)) {
          get(px, py)
          break ahead
        }
    for (const key of this.pieces.keys()) {
      if (this.pieces.size <= 24) break
      this.pieces.delete(key)
    }
  }

  private sprite(item: Item, dots: number): Sprite {
    const key = `${item.key}@${dots.toFixed(2)}`
    const already = this.sprites.get(key)
    if (already) return already
    const [left, up, right, down] = item.reach
    const picture = document.createElement('canvas')
    picture.width = Math.max(1, Math.ceil((left + right) * dots))
    picture.height = Math.max(1, Math.ceil((up + down) * dots))
    const brush = picture.getContext('2d') as CanvasRenderingContext2D
    brush.setTransform(dots, 0, 0, dots, left * dots, up * dots)
    const { marks, palette } = item.drawing()
    paint(brush, marks, palette)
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
    const sprite = { picture, shade, dots }
    this.sprites.set(key, sprite)
    for (const old of this.sprites.keys()) {
      if (this.sprites.size <= 160) break
      this.sprites.delete(old)
    }
    return sprite
  }

  /** The dots for each unit of a drawing, in a few sizes so that sprites can be shared */
  private sharpness(item: Item, dots: number): number {
    const wanted = dots * item.scale
    const step = 2 ** (Math.ceil(Math.log2(wanted) * 2) / 2)
    const [left, up, right, down] = item.reach
    return Math.min(step, 1400 / Math.max(left + right, up + down))
  }

  private drawItem(context: CanvasRenderingContext2D, item: Item, dots: number, alpha: number) {
    const { picture, dots: sharp } = this.sprite(item, this.sharpness(item, dots))
    const [left, up] = item.reach
    const size = item.scale
    context.save()
    context.globalAlpha = alpha
    context.translate(item.x, item.y - (item.up ?? 0))
    if (item.sway) context.transform(1, 0, item.sway, 1, 0, 0)
    context.scale(item.flip ? -size : size, size)
    context.drawImage(picture, -left, -up, picture.width / sharp, picture.height / sharp)
    context.restore()
  }

  /** A thin bright edge, and a soft light round that */
  private drawGlow(
    context: CanvasRenderingContext2D,
    item: Item,
    dots: number,
    alpha: number,
    glow: Glow,
  ) {
    context.save()
    context.shadowColor = glow === 'bright' ? '#fff0b8' : 'rgb(255 240 184 / 0.7)'
    // Shadows are measured in dots, however the map's scaled
    context.shadowBlur = (glow === 'bright' ? 22 : 12) * dots
    this.drawItem(context, item, dots, alpha)
    if (glow === 'bright') this.drawItem(context, item, dots, alpha)
    context.shadowBlur = 0
    const edge = (glow === 'bright' ? 2.6 : 1.6) * dots
    for (let i = 0; i < 8; i++) {
      context.shadowOffsetX = Math.cos((i * Math.PI) / 4) * edge
      context.shadowOffsetY = Math.sin((i * Math.PI) / 4) * edge
      this.drawItem(context, item, dots, alpha)
    }
    context.restore()
  }

  /** Everything in view, or whose shadow could be, from back to front. */
  private inView(view: View, { lean }: Light, extra: Item[]): Item[] {
    const [far, deep] = [Math.abs(lean[0]) * 230 + 190, Math.abs(lean[1]) * 230 + 40]
    const list: Item[] = [...extra]
    for (const each of this.things) {
      if (each.y < view.y - deep) continue
      if (each.y > view.y + view.tall + Math.max(deep, 270)) break
      if (each.x < view.x - far || each.x > view.x + view.wide + far) continue
      list.push(each)
    }
    return list.sort((a, b) => a.y - b.y)
  }

  private layer(context: CanvasRenderingContext2D, view: View) {
    const { shadows } = this
    const width = Math.ceil(context.canvas.width / 2)
    const height = Math.ceil((width * view.tall) / view.wide)
    if (shadows.width !== width || shadows.height !== height) {
      shadows.width = width
      shadows.height = height
    }
    const brush = shadows.getContext('2d') as CanvasRenderingContext2D
    brush.setTransform(1, 0, 0, 1, 0, 0)
    brush.globalAlpha = 1
    brush.clearRect(0, 0, width, height)
    return { brush, k: width / view.wide }
  }

  private lay(
    brush: CanvasRenderingContext2D,
    view: View,
    k: number,
    dots: number,
    item: Item,
    lean: readonly [number, number],
  ) {
    const { shade, picture, dots: sharp } = this.sprite(item, this.sharpness(item, dots))
    const [left, up] = item.reach
    const size = item.scale * k
    const high = item.up ?? 0
    brush.setTransform(
      item.flip ? -size : size,
      0,
      -lean[0] * size,
      -lean[1] * size,
      (item.x + lean[0] * high - view.x) * k,
      (item.y + lean[1] * high - view.y) * k,
    )
    brush.drawImage(shade, -left, -up, picture.width / sharp, picture.height / sharp)
  }

  private drawShadows(
    context: CanvasRenderingContext2D,
    view: View,
    dots: number,
    items: Item[],
    { lean, dark }: Light,
  ) {
    const { brush, k } = this.layer(context, view)
    // One that lies flat across the screen is drawn twice, a little apart, so it's never a line
    const thin = 0.16 - Math.abs(lean[1])
    for (const extra of thin > 0 ? [-thin, thin] : [0])
      for (const each of items)
        if (each.shadow !== false) this.lay(brush, view, k, dots, each, [lean[0], lean[1] + extra])
    context.save()
    context.globalAlpha = dark
    context.drawImage(this.shadows, view.x, view.y, view.wide, view.tall)
    context.restore()
  }

  /** Each lamp throws its own shadow of whatever's near it, away from the lamp. */
  private drawLampShadows(
    context: CanvasRenderingContext2D,
    view: View,
    dots: number,
    items: Item[],
    dark: number,
  ) {
    const { brush, k } = this.layer(context, view)
    for (const each of items) {
      if (each.shadow === false || each.scale * each.reach[1] > 170 || each.key.startsWith('lamp'))
        continue
      for (const lamp of this.lamps) {
        const [dx, dy] = [each.x - lamp.x, each.y - lamp.y]
        const far = Math.hypot(dx, dy)
        if (far > GLOW || far < 4) continue
        brush.globalAlpha = 0.55 * (1 - far / GLOW)
        const long = Math.min(1.3, 0.25 + far / 130)
        this.lay(brush, view, k, dots, each, [(dx / far) * long, (dy / far) * long * 0.7 || 0.1])
      }
    }
    context.save()
    context.globalAlpha = 0.5 * dark
    context.drawImage(this.shadows, view.x, view.y, view.wide, view.tall)
    context.restore()
  }
}

function tintAt(height: number): string | undefined {
  const after = TINT.findIndex(([from]) => height < from)
  if (after < 0) return
  const b = TINT[after] as (typeof TINT)[number]
  const a = TINT[Math.max(0, after - 1)] as (typeof TINT)[number]
  const t = a === b ? 0 : (height - a[0]) / (b[0] - a[0])
  const mix = (i: 1 | 2 | 3) => Math.round(a[i] + (b[i] - a[i]) * t)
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
    reach: PERSON_REACH,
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

/** Someone holding up what they caught, at its real size next to them. At sea they're in a boat. */
export function catchItems(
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
      : personItem(looks, x, y, 'SE', { arms: 'hold', cold }),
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
  const { season } = scene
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
    },
  ]
}
