import { drawGround, overhead, PIECE } from '../art/ground.ts'
import { paletteFor, type Season, seasonOf } from '../art/palette.ts'
import { type Palette, paint } from '../art/pen.ts'
import { REACH, thing } from '../art/scenery.ts'
import type { MapSeed, Side } from '../seeds/types.ts'
import { GROWTH } from '../world/biomes.ts'
import { hoursUntil, type Light, lightAt, type Moment, momentAt } from '../world/clock.ts'
import { blocked, grow, type Land, TILE } from '../world/land.ts'
import { hashOf } from '../world/random.ts'
import { type Place, routeTo } from '../world/route.ts'
import type { Surface } from './canvas.ts'
import { button, count, el } from './dom.ts'
import type { Point } from './projection.ts'

const WALK = 160
const RUN = 300
const SEASONS: Record<Season, string> = {
  dry: 'Dry season',
  rains: 'The rains',
  spring: 'Spring',
  summer: 'Summer',
  autumn: 'Autumn',
  winter: 'Winter',
  snow: 'Snowy winter',
}
const ARROWS: Record<Side, string> = { N: '↑', E: '→', S: '↓', W: '←' }
/** The colour of the light at each height of the sun */
const TINT = [
  [-14, 118, 134, 190],
  [-6, 144, 138, 186],
  [0, 240, 164, 142],
  [9, 255, 222, 186],
  [24, 255, 255, 255],
] as const
const MOVES: Record<string, Point> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
  KeyA: [-1, 0],
  KeyD: [1, 0],
  KeyW: [0, -1],
  KeyS: [0, 1],
}

type Sprite = { picture: HTMLCanvasElement; shade: HTMLCanvasElement; dots: number }
type Reach = [number, number, number, number]
type Seen = { kind: string; look: number; x: number; y: number; scale: number; flip: boolean }

/** Hours this player has waited, on top of the clock everyone shares. Not saved yet. */
let waited = 0

export type Trip = {
  surface: Surface
  view: HTMLElement
  maps: MapSeed[]
  minutesPerDay: number
  /** The name of the place that a map in another place belongs to */
  beyond: (id: string) => string
  say: (text: string) => void
  /** Called with the map they were on when they stop */
  leave: (map: MapSeed) => void
}

/** Walking round a map, from above. */
export class Walk {
  private readonly trip: Trip
  private readonly hands = new AbortController()
  private readonly calm = matchMedia('(prefers-reduced-motion: reduce)').matches
  private map: MapSeed
  private land: Land
  private me = { x: 0, y: 0, flip: false, stride: 0 }
  private readonly held = new Set<string>()
  private route: Place[] = []
  private finger: Point | undefined
  private fingerSince = 0
  private last = performance.now()
  private waiting: { from: number; to: number; began: number } | undefined

  private season: Season = 'summer'
  private palette: Palette = {}
  private dots = 0
  private readonly pieces = new Map<string, HTMLCanvasElement>()
  private readonly sprites = new Map<string, Sprite>()
  private readonly shadows = document.createElement('canvas')

  private readonly name = el('h2')
  private readonly clock = el('p')
  private readonly note = el('p', { className: 'note' })
  private readonly small = el('button', { type: 'button', className: 'small' })
  private readonly marker = el('span', { className: 'marker' })
  private readonly menu: HTMLElement
  private readonly hud: HTMLElement

  constructor(trip: Trip, map: MapSeed) {
    this.trip = trip
    this.map = map
    this.land = grow(map)
    const wait = button('Wait', () => this.openMenu(this.menu.hidden === true))
    wait.setAttribute('aria-expanded', 'false')
    wait.id = 'wait'
    this.menu = el(
      'div',
      { className: 'waits', hidden: true },
      ...[1, 3, 6, 12].map((hours) => button(count(hours, 'hour'), () => this.wait(hours))),
      button('Until dawn', () => this.waitUntil('dawn')),
      button('Until dusk', () => this.waitUntil('dusk')),
    )
    this.small.setAttribute('aria-label', 'Map from above')
    this.small.onclick = () => {
      const big = this.small.classList.toggle('big')
      this.small.setAttribute('aria-expanded', String(big))
    }
    this.hud = el(
      'div',
      { className: 'hud' },
      el('div', { className: 'where' }, this.name, this.clock),
      this.small,
      this.note,
      el(
        'div',
        { className: 'bar' },
        button('← Leave', () => this.stop()),
        wait,
        this.menu,
      ),
    )
    trip.view.after(this.hud)
    document.querySelector('#game')?.classList.add('walking')
    trip.view.setAttribute('aria-label', 'You, walking. Use the arrow keys, and Shift to run')
    this.listen()
    this.arrive(map)
    trip.surface.draw = this.draw
    trip.surface.redraw()
    trip.view.focus()
  }

  stop() {
    this.hands.abort()
    this.hud.remove()
    document.querySelector('#game')?.classList.remove('walking')
    this.trip.leave(this.map)
  }

  /** Go to a map, coming in by the way that leads back to where they were. */
  private arrive(map: MapSeed, from?: string) {
    if (map !== this.map) this.land = grow(map)
    this.map = map
    const { land } = this
    const way = land.ways.find((each) => each.to === from)
    if (way) {
      const inward = { N: [0, 1], S: [0, -1], W: [1, 0], E: [-1, 0] }[way.side] as Point
      this.me.x = (way.x + 0.5 + inward[0]) * TILE
      this.me.y = (way.y + 0.5 + inward[1]) * TILE
    } else Object.assign(this.me, land.start)
    this.route = []
    this.finger = undefined
    this.name.textContent = map.name
    this.dress(seasonOf(this.moment().day, map.at[1]))
    this.trip.say(`${map.name}. ${this.time()}`)
  }

  private moment(): Moment {
    return momentAt(Date.now(), waited, this.trip.minutesPerDay, this.map.at)
  }

  private time(): string {
    const { hour } = this.moment()
    const minutes = Math.floor((hour % 1) * 6) * 10
    const clock = `${Math.floor(hour)}`.padStart(2, '0')
    return `${clock}:${`${minutes}`.padStart(2, '0')}, ${SEASONS[this.season]}`
  }

  /** Put the map in its colours for the season, and forget everything drawn before. */
  private dress(season: Season) {
    this.season = season
    this.palette = paletteFor(this.map.biome, season)
    this.pieces.clear()
    this.sprites.clear()
    const signs = this.land.ways.map((way) => {
      const label = el('span', {
        className: `to to-${way.side}${this.locked(way.to) && ' locked'}`,
        textContent: `${ARROWS[way.side]} ${this.nameOf(way.to)}`,
      })
      label.style.left = `${(way.x / this.land.size) * 100}%`
      label.style.top = `${(way.y / this.land.size) * 100}%`
      return label
    })
    this.small.replaceChildren(overhead(this.land, this.palette), ...signs, this.marker)
  }

  private nameOf(id: string): string {
    return this.trip.maps.find((map) => map.id === id)?.name ?? this.trip.beyond(id)
  }

  /** What a sign says when the next map isn't open. */
  private locked(id: string): string {
    return this.trip.maps.some((map) => map.id === id) ? '' : `${this.nameOf(id)} isn’t open yet`
  }

  // Waiting

  private openMenu(open: boolean) {
    this.menu.hidden = !open
    this.hud.querySelector('#wait')?.setAttribute('aria-expanded', String(open))
    if (open) this.menu.querySelector('button')?.focus()
    else this.trip.view.focus()
  }

  private waitUntil(what: 'dawn' | 'dusk') {
    this.wait(hoursUntil(what, this.moment(), this.map.at[1]))
  }

  private wait(hours: number) {
    this.openMenu(false)
    if (this.waiting) waited = this.waiting.to
    if (this.calm) waited += hours
    else this.waiting = { from: waited, to: waited + hours, began: performance.now() }
    const now = momentAt(
      Date.now(),
      this.waiting?.to ?? waited,
      this.trip.minutesPerDay,
      this.map.at,
    )
    this.trip.say(`You waited. It's about ${Math.round(now.hour) % 24} o'clock`)
  }

  // Hands

  private listen() {
    const { view, surface } = this.trip
    const { canvas } = surface
    const signal = this.hands.signal
    view.addEventListener(
      'keydown',
      (event) => {
        if (event.key === 'Escape') {
          if (!this.menu.hidden) this.openMenu(false)
          else this.stop()
          return
        }
        if (event.ctrlKey || event.metaKey || event.altKey) return
        if (event.key === 'Shift') this.held.add('Shift')
        if (!MOVES[event.code]) return
        event.preventDefault()
        this.held.add(event.code)
        this.route = []
      },
      { signal },
    )
    window.addEventListener(
      'keyup',
      (event) => this.held.delete(event.key === 'Shift' ? 'Shift' : event.code),
      { signal },
    )
    window.addEventListener('blur', () => this.held.clear(), { signal })
    view.addEventListener('blur', () => this.held.clear(), { signal })
    const at = (event: PointerEvent): Point => {
      const box = canvas.getBoundingClientRect()
      return [event.clientX - box.left, event.clientY - box.top]
    }
    canvas.addEventListener(
      'pointerdown',
      (event) => {
        if (!event.isPrimary) return
        canvas.setPointerCapture(event.pointerId)
        this.finger = at(event)
        this.fingerSince = 0
        this.menu.hidden = true
      },
      { signal },
    )
    canvas.addEventListener(
      'pointermove',
      (event) => {
        if (this.finger && event.isPrimary) this.finger = at(event)
      },
      { signal },
    )
    const lift = () => {
      this.aim()
      this.finger = undefined
    }
    canvas.addEventListener('pointerup', lift, { signal })
    canvas.addEventListener('pointercancel', () => (this.finger = undefined), { signal })
  }

  /** Walk to wherever the finger is. */
  private aim() {
    if (!this.finger) return
    const { x, y, zoom } = this.frame()
    this.route = routeTo(this.land, this.me, {
      x: x + this.finger[0] / zoom,
      y: y + this.finger[1] / zoom,
    })
  }

  private move(seconds: number) {
    if (this.finger) {
      // A held finger leads them, so look for a way there a few times a second
      if (this.fingerSince <= 0) {
        this.aim()
        this.fingerSince = 0.2
      }
      this.fingerSince -= seconds
    }
    const { me, land } = this
    let left = (this.held.has('Shift') ? RUN : WALK) * seconds
    let [dx, dy] = [0, 0]
    for (const key of this.held) {
      const move = MOVES[key]
      if (move) [dx, dy] = [dx + move[0], dy + move[1]]
    }
    const before = { x: me.x, y: me.y }
    if (dx || dy) {
      const long = Math.hypot(dx, dy)
      const [sx, sy] = [(dx / long) * left, (dy / long) * left]
      if (this.crossing(me.x + sx, me.y + sy)) return
      // Slide along anything in the way
      if (!blocked(land, me.x + sx, me.y)) me.x += sx
      if (!blocked(land, me.x, me.y + sy)) me.y += sy
    }
    while (left > 0 && this.route[0]) {
      const [next] = this.route
      const far = Math.hypot(next.x - me.x, next.y - me.y)
      const share = far > left ? left / far : 1
      me.x += (next.x - me.x) * share
      me.y += (next.y - me.y) * share
      left -= far
      if (share === 1) this.route.shift()
      // Tapping a way out goes through it
      if (!this.route.length && !this.finger && this.atDoor()) return
    }
    const gone = Math.hypot(me.x - before.x, me.y - before.y)
    if (gone > 0.05) me.stride += gone
    else me.stride = 0
    if (Math.abs(me.x - before.x) > 0.3) me.flip = me.x < before.x
  }

  private atDoor(): boolean {
    const x = Math.floor(this.me.x / TILE)
    const y = Math.floor(this.me.y / TILE)
    const way = this.land.ways.find((each) => each.x === x && each.y === y)
    if (!way) return false
    const out = { N: [0, -TILE], S: [0, TILE], W: [-TILE, 0], E: [TILE, 0] }[way.side] as Point
    return this.crossing(this.me.x + out[0], this.me.y + out[1])
  }

  /** Go over the edge into the next map, if there's a way out there and it's open. */
  private crossing(x: number, y: number): boolean {
    const long = this.land.size * TILE
    if (x > 8 && y > 6 && x < long - 8 && y < long - 6) return false
    const way = this.land.ways.find(
      (each) =>
        Math.abs((each.x + 0.5) * TILE - this.me.x) < TILE &&
        Math.abs((each.y + 0.5) * TILE - this.me.y) < TILE,
    )
    const next = this.trip.maps.find((map) => map.id === way?.to)
    if (!next) return false
    this.arrive(next, this.map.id)
    return true
  }

  // Drawing

  /** The part of the map that's in view. */
  private frame() {
    const { width, height } = this.trip.surface
    const long = this.land.size * TILE
    // Wide enough to see about, and never wider than the map
    const wide = Math.min(1080, Math.max(560, width * 0.86), long, (long * width) / height)
    const zoom = width / wide
    const tall = height / zoom
    const keep = (middle: number, seen: number) =>
      Math.max(0, Math.min(long - seen, middle - seen / 2))
    return { x: keep(this.me.x, wide), y: keep(this.me.y - 30, tall), wide, tall, zoom }
  }

  private draw = () => {
    const now = performance.now()
    this.move(Math.min(0.05, (now - this.last) / 1000))
    this.last = now
    if (this.waiting) {
      const { from, to, began } = this.waiting
      const t = Math.min(1, (now - began) / 1600)
      waited = from + (to - from) * t * t * (3 - 2 * t)
      if (t === 1) this.waiting = undefined
    }
    const moment = this.moment()
    const season = seasonOf(moment.day, this.map.at[1])
    if (season !== this.season) this.dress(season)

    const { surface } = this.trip
    const { context, canvas } = surface
    const frame = this.frame()
    const dots = (canvas.width / surface.width) * frame.zoom
    if (Math.abs(dots - this.dots) > 0.001) {
      this.dots = dots
      this.pieces.clear()
      this.sprites.clear()
    }
    const light = lightAt(moment, this.map.at[1])
    context.save()
    context.setTransform(dots, 0, 0, dots, -frame.x * dots, -frame.y * dots)
    this.drawPieces(context, frame)
    const seen = this.seen(frame, light)
    if (light.dark > 0.01) this.drawShadows(context, frame, seen, light)
    for (const each of seen) {
      const { picture, dots } = this.sprite(each)
      const [left, up] = REACH[this.kindOf(each)] as Reach
      const size = each.scale / 100
      context.save()
      // See through a tree that they're behind
      const { me } = this
      const hides = each.kind === 'tree' && each.y > me.y && each.y - me.y < up * size
      if (hides && Math.abs(each.x - me.x) < left * size + 10) context.globalAlpha = 0.4
      context.translate(each.x, each.y)
      context.scale(each.flip ? -size : size, size)
      const [w, h] = [picture.width / dots, picture.height / dots]
      context.drawImage(picture, -left, -up, w, h)
      context.restore()
    }
    const tint = tintAt(light.height)
    if (tint) {
      context.globalCompositeOperation = 'multiply'
      context.fillStyle = tint
      context.fillRect(frame.x, frame.y, frame.wide, frame.tall)
    }
    context.restore()
    this.drawNames(frame)
    this.tell()
    surface.redraw()
  }

  private drawPieces(
    context: CanvasRenderingContext2D,
    { x, y, wide, tall }: ReturnType<Walk['frame']>,
  ) {
    const long = PIECE * TILE
    const last = this.land.size / PIECE - 1
    const within = (n: number) => Math.max(0, Math.min(last, Math.floor(n / long)))
    const seed = hashOf(this.map.id)
    const get = (px: number, py: number) => {
      const key = `${px},${py}`
      let piece = this.pieces.get(key)
      if (!piece) {
        piece = document.createElement('canvas')
        // Whole dots, so that pieces meet exactly
        piece.width = piece.height = Math.ceil(long * this.dots)
        const brush = piece.getContext('2d') as CanvasRenderingContext2D
        const scale = piece.width / long
        brush.setTransform(scale, 0, 0, scale, -px * long * scale, -py * long * scale)
        drawGround(brush, this.land, seed, this.palette, px, py)
      }
      // Keep the ones used last
      this.pieces.delete(key)
      this.pieces.set(key, piece)
      return piece
    }
    const over = 0.6 / this.dots
    for (let py = within(y); py <= within(y + tall); py++)
      for (let px = within(x); px <= within(x + wide); px++)
        context.drawImage(get(px, py), px * long, py * long, long + over, long + over)
    // Draw one piece just out of view before it's needed, so that walking stays smooth
    const near = 200
    ahead: for (let py = within(y - near); py <= within(y + tall + near); py++)
      for (let px = within(x - near); px <= within(x + wide + near); px++)
        if (!this.pieces.has(`${px},${py}`)) {
          get(px, py)
          break ahead
        }
    for (const key of this.pieces.keys()) {
      if (this.pieces.size <= 24) break
      this.pieces.delete(key)
    }
  }

  private kindOf({ kind }: { kind: string }): string {
    return kind === 'tree' ? (GROWTH[this.map.biome]?.tree ?? 'oak') : kind
  }

  private sprite(each: Seen): Sprite {
    const kind = this.kindOf(each)
    const key = `${kind}${each.look}`
    const already = this.sprites.get(key)
    if (already) return already
    const [left, up, right, down] = REACH[kind] as Reach
    const dots = this.dots * (kind === 'walker' ? 0.62 : 1)
    const picture = document.createElement('canvas')
    picture.width = Math.ceil((left + right) * dots)
    picture.height = Math.ceil((up + down) * dots)
    const brush = picture.getContext('2d') as CanvasRenderingContext2D
    brush.setTransform(dots, 0, 0, dots, left * dots, up * dots)
    const leafy = this.season !== 'winter' && this.season !== 'snow'
    paint(brush, thing(kind, each.look, leafy), this.palette)
    // Its outline in one colour, small, to lay down as a shadow
    const shade = document.createElement('canvas')
    shade.width = Math.ceil(picture.width / 7)
    shade.height = Math.ceil(picture.height / 7)
    const dark = shade.getContext('2d') as CanvasRenderingContext2D
    dark.imageSmoothingQuality = 'high'
    dark.drawImage(picture, 0, 0, shade.width, shade.height)
    dark.globalCompositeOperation = 'source-in'
    dark.fillStyle = '#3a2440'
    dark.fillRect(0, 0, shade.width, shade.height)
    const sprite = { picture, shade, dots }
    this.sprites.set(key, sprite)
    return sprite
  }

  /** Everything that stands up and is in view, or whose shadow could be, from back to front. */
  private seen(frame: ReturnType<Walk['frame']>, { lean }: Light): Seen[] {
    const [far, deep] = [Math.abs(lean[0]) * 230 + 150, Math.abs(lean[1]) * 230 + 40]
    const { me } = this
    const step = me.stride ? 1 + (Math.floor(me.stride / 26) % 4) : 0
    const hop = me.stride && !this.calm ? Math.abs(Math.sin((me.stride / 52) * Math.PI)) * 3 : 0
    const walker = { kind: 'walker', look: step, x: me.x, y: me.y - hop, scale: 62, flip: me.flip }
    const list: Seen[] = []
    let placed = false
    for (const each of this.land.things) {
      if (each.y < frame.y - deep) continue
      if (each.y > frame.y + frame.tall + Math.max(deep, 270)) break
      if (each.x < frame.x - far || each.x > frame.x + frame.wide + far) continue
      if (!placed && each.y > me.y) {
        list.push(walker)
        placed = true
      }
      list.push({ ...each, flip: each.kind === 'sign' && each.look === 1 })
    }
    if (!placed) list.push(walker)
    return list
  }

  private drawShadows(
    context: CanvasRenderingContext2D,
    frame: ReturnType<Walk['frame']>,
    seen: Seen[],
    { lean, dark }: Light,
  ) {
    const { shadows } = this
    const width = Math.ceil(this.trip.surface.canvas.width / 2)
    const height = Math.ceil(this.trip.surface.canvas.height / 2)
    if (shadows.width !== width || shadows.height !== height) {
      shadows.width = width
      shadows.height = height
    }
    const brush = shadows.getContext('2d') as CanvasRenderingContext2D
    brush.setTransform(1, 0, 0, 1, 0, 0)
    brush.clearRect(0, 0, width, height)
    const k = width / frame.wide
    // One that lies flat across the screen is drawn twice, a little apart, so it's never a line
    const thin = 0.16 - Math.abs(lean[1])
    for (const extra of thin > 0 ? [-thin, thin] : [0])
      for (const each of seen) {
        const { shade, picture, dots } = this.sprite(each)
        const [left, up] = REACH[this.kindOf(each)] as Reach
        const size = (each.scale / 100) * k
        brush.setTransform(
          each.flip ? -size : size,
          0,
          -lean[0] * size,
          -(lean[1] + extra) * size,
          (each.x - frame.x) * k,
          (each.y - frame.y) * k,
        )
        brush.drawImage(shade, -left, -up, picture.width / dots, picture.height / dots)
      }
    context.globalAlpha = dark
    context.drawImage(shadows, frame.x, frame.y, frame.wide, frame.tall)
    context.globalAlpha = 1
  }

  /** The name of the next map, over each sign in view. */
  private drawNames({ x, y, wide, tall, zoom }: ReturnType<Walk['frame']>) {
    const { surface } = this.trip
    for (const way of this.land.ways) {
      const sign = this.land.things.find(
        (each) =>
          each.kind === 'sign' && Math.hypot(each.x / TILE - way.x, each.y / TILE - way.y) < 6,
      )
      if (!sign || sign.x < x || sign.x > x + wide || sign.y < y || sign.y > y + tall) continue
      const words = this.locked(way.to) || `${this.nameOf(way.to)} ${ARROWS[way.side]}`
      surface.context.font = '600 15px system-ui, sans-serif'
      const half = surface.context.measureText(words).width / 2 + 8
      const middle = Math.max(half, Math.min(surface.width - half, (sign.x - x) * zoom))
      surface.label(words, middle, Math.max(20, (sign.y - y - 70) * zoom), 15)
    }
  }

  /** Keep the words on screen right, touching the page only when they change. */
  private tell() {
    const set = (element: HTMLElement, text: string) => {
      if (element.textContent !== text) element.textContent = text
    }
    set(this.clock, this.time())
    const { me, land } = this
    const near = land.ways.find(
      (way) => Math.hypot(way.x + 0.5 - me.x / TILE, way.y + 0.5 - me.y / TILE) < 2.5,
    )
    set(this.note, near ? this.locked(near.to) : '')
    this.marker.style.left = `${(me.x / TILE / land.size) * 100}%`
    this.marker.style.top = `${(me.y / TILE / land.size) * 100}%`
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
