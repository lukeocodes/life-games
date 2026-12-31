import { TOWN_REACH, townThing } from '../art/buildings.ts'
import type { Season } from '../art/palette.ts'
import { type Where, whereIs } from '../play/data.ts'
import { NEW_PAY, STEPS } from '../play/save.ts'
import { isSong, isWater } from '../play/spots.ts'
import type { Side } from '../seeds/types.ts'
import { hoursUntil, lightAt, type Moment, momentAt } from '../world/clock.ts'
import { blocked, type Land, TILE } from '../world/land.ts'
import { type Place, routeTo } from '../world/route.ts'
import type { Answer } from './api.ts'
import type { Surface } from './canvas.ts'
import type { Context } from './context.ts'
import { button, count, el } from './dom.ts'
import { Field } from './field.ts'
import { Finder, type Tool } from './finder.ts'
import { Fishing } from './fishing.ts'
import { coins, createPanels, type Panels, STEP_WORDS } from './panels.ts'
import { isCold, sceneOf } from './photo.ts'
import type { Point } from './projection.ts'
import { type Item, personItem, type Scene, sailorItem, type View } from './scene.ts'
import type { Sheet } from './sheet.ts'

const WALK = 160
const RUN = 300
const CYCLE = 1.9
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
const DOORS: Record<string, string> = {
  picture: 'Go into the picture desk',
  camera: 'Go into the camera shop',
  outdoor: 'Go into the outdoor shop',
  passport: 'Go into the passport office',
  home: 'Go home',
  airport: 'Go into the airport',
  station: 'Go into the station',
  harbour: 'Go to the harbour',
}
/** Which door they come out of after each kind of journey */
const ARRIVALS: Record<string, string> = { flight: 'airport', train: 'station', port: 'harbour' }

type Offer = { words: string; act: () => void }

/** The game itself: someone walking about, and everything they can do. */
export class Game {
  private readonly context: Context
  private readonly surface: Surface
  private readonly view: HTMLElement
  private readonly panels: Panels
  private readonly sheet: Sheet
  private readonly hands = new AbortController()
  private readonly calm = matchMedia('(prefers-reduced-motion: reduce)').matches

  private where!: Where
  private land!: Land
  private scene!: Scene
  private field!: Field
  private me = { x: 0, y: 0, flip: false, stride: 0 }
  private speed = 0
  private readonly held = new Set<string>()
  private route: Place[] = []
  private finger: Point | undefined
  private fingerSince = 0
  private last = performance.now()
  private waited = 0
  private waiting: { from: number; to: number; began: number } | undefined
  private going = false
  private finder: Finder | undefined
  private fishing: Fishing | undefined
  private offer: Offer | undefined
  private paused = false

  private readonly name = el('h2')
  private readonly clock = el('p')
  private readonly note = el('p', { className: 'note' })
  private readonly small = el('button', { type: 'button', className: 'small' })
  private readonly marker = el('span', { className: 'marker' })
  private readonly waits: HTMLElement
  private readonly steps = el('div', { className: 'steps' })
  private readonly prompt = button('', () => this.offer?.act(), 'main prompt')
  private readonly hud: HTMLElement
  private readonly bar: Record<
    'camera' | 'binoculars' | 'fish' | 'wait' | 'port',
    HTMLButtonElement
  >
  private readonly shown = el('div', { className: 'shown' })
  private shownUntil = 0
  private readonly atlas: () => void

  constructor(
    context: Context,
    surface: Surface,
    view: HTMLElement,
    sheet: Sheet,
    atlas: () => void,
  ) {
    this.context = context
    this.surface = surface
    this.view = view
    this.sheet = sheet
    this.atlas = atlas
    this.waited = context.me.waited
    this.panels = createPanels(context, sheet, {
      go: (to, by) => this.go(to, by),
      wait: (what) => void (typeof what === 'number' ? this.wait(what) : this.waitUntil(what)),
      atlas: () => {
        sheet.close()
        this.atlas()
      },
    })
    this.waits = el(
      'div',
      { className: 'waits', hidden: true },
      ...[1, 3, 6, 12].map((hours) => button(count(hours, 'hour'), () => void this.wait(hours))),
      button('Until dawn', () => void this.waitUntil('dawn')),
      button('Until dusk', () => void this.waitUntil('dusk')),
    )
    this.bar = {
      camera: button('Camera', () => this.raise('camera'), 'main camera'),
      binoculars: button('Binoculars', () => this.raise('binoculars')),
      fish: button('Fish', () => this.fish()),
      wait: button('Wait', () => this.openWaits(this.waits.hidden === true)),
      port: button('Back to port', () => void this.port()),
    }
    this.bar.wait.setAttribute('aria-expanded', 'false')
    this.prompt.hidden = true
    this.small.setAttribute('aria-label', 'Map from above')
    this.small.onclick = () => {
      const big = this.small.classList.toggle('big')
      this.small.setAttribute('aria-expanded', String(big))
    }
    this.hud = el(
      'div',
      { className: 'hud' },
      el('div', { className: 'where' }, this.name, this.clock),
      this.steps,
      this.small,
      this.shown,
      el('div', { className: 'middle' }, this.note, this.prompt),
      el(
        'div',
        { className: 'bar' },
        button('Menu', () => this.panels.openMenu()),
        this.bar.port,
        this.bar.camera,
        this.bar.binoculars,
        this.bar.fish,
        this.bar.wait,
        this.waits,
      ),
    )
    view.after(this.hud)
    this.listen()
    this.enter(context.me.place)
    this.resume()
  }

  /** Stop drawing and listening for a while, such as when the world map's open. */
  pause() {
    this.paused = true
    this.held.clear()
    this.hud.hidden = true
    this.finder?.stop()
    this.fishing?.stop()
  }

  resume() {
    this.paused = false
    this.hud.hidden = false
    document.querySelector('#game')?.classList.add('walking')
    this.view.setAttribute(
      'aria-label',
      'You, walking. Use the arrow keys, and Shift to run. E goes in, C raises your camera and M opens the menu',
    )
    this.surface.draw = this.draw
    this.surface.redraw()
    this.refresh()
    this.view.focus()
  }

  // Places

  /** Put them in a place, coming in by the way that leads back to where they were. */
  private enter(id: string, from?: string, by?: string) {
    const { context } = this
    const where = whereIs(context.guide, id)
    if (!where) return
    this.where = where
    this.scene = sceneOf(context.guide, id)
    this.land = this.scene.land
    this.field = new Field(context, where, this.land, this.calm)
    const { land } = this
    const way = land.ways.find((each) => each.to === from)
    const door = land.doors?.find((each) => each.id === ARRIVALS[by ?? ''])
    const [x, y, at] = context.me.spot
    if (way && by === 'walk') {
      const inward = { N: [0, 1], S: [0, -1], W: [1, 0], E: [-1, 0] }[way.side] as Point
      this.me.x = (way.x + 0.5 + inward[0]) * TILE
      this.me.y = (way.y + 0.5 + inward[1]) * TILE
    } else if (door) Object.assign(this.me, { x: door.x, y: door.y + 10 })
    else if (!from && at && !blocked(land, x, y)) Object.assign(this.me, { x, y })
    else Object.assign(this.me, land.start)
    this.route = []
    this.finger = undefined
    this.name.textContent = where.name
    this.scene.dress(this.moment().day)
    this.drawSmall()
    this.refresh()
    context.say(`${where.name}. ${this.time()}`)
  }

  /** Ask to go somewhere, and go there if it's allowed. */
  private async go(to: string, by: string): Promise<boolean> {
    if (this.going) return false
    this.going = true
    const from = this.where.id
    const gone = await this.context.act('go', { to, by })
    this.going = false
    if (!gone) return false
    this.enter(to, from, by)
    return true
  }

  private async port() {
    const sea = this.context.guide.seas.get(this.where.id)
    if (sea) await this.go(sea.town, 'port')
  }

  private moment = (): Moment =>
    momentAt(
      this.context.now(),
      this.waited,
      this.context.guide.world.minutesPerGameDay,
      this.where.at,
    )

  private time(): string {
    const { hour } = this.moment()
    const minutes = Math.floor((hour % 1) * 6) * 10
    const clock = `${Math.floor(hour)}`.padStart(2, '0')
    return `${clock}:${`${minutes}`.padStart(2, '0')}, ${SEASONS[this.scene.season]}`
  }

  private drawSmall() {
    const signs = this.land.ways.map((way) => {
      const label = el('span', {
        className: `to to-${way.side}${this.locked(way.to) && ' locked'}`,
        textContent: `${ARROWS[way.side]} ${this.nameOf(way.to)}`,
      })
      label.style.left = `${(way.x / this.land.size) * 100}%`
      label.style.top = `${(way.y / this.land.size) * 100}%`
      return label
    })
    this.small.replaceChildren(this.scene.overhead(), ...signs, this.marker)
  }

  private nameOf(id: string): string {
    const { guide } = this.context
    return (
      whereIs(guide, id)?.name ??
      guide.world.places.find((each) => id.startsWith(each.id))?.name ??
      'The next place'
    )
  }

  /** What a sign says when the next map isn't open. */
  private locked(id: string): string {
    return this.context.guide.maps.has(id) ? '' : `${this.nameOf(id)} isn’t open yet`
  }

  // What they can do

  /** Bring everything on screen in line with the save. */
  refresh() {
    const { me, guide } = this.context
    if (!this.waiting) this.waited = me.waited
    const purse = document.querySelector('#purse')
    if (purse) purse.textContent = coins(me.coins)
    const has = (id: string) => me.kit.includes(id)
    this.bar.binoculars.hidden = !has('binoculars')
    this.bar.fish.hidden = !me.kit.some((id) => guide.kit.get(id)?.kind === 'rod')
    this.bar.port.hidden = this.where.kind !== 'sea'
    const next = STEPS.find((id) => !me.steps.includes(id))
    this.steps.hidden = !next
    if (next)
      this.steps.replaceChildren(
        el('p', { textContent: 'First steps' }),
        el(
          'ol',
          {},
          ...STEPS.map((id) => {
            const item = el('li', { textContent: STEP_WORDS[id] })
            if (me.steps.includes(id)) item.className = 'done'
            else if (id === next) item.setAttribute('aria-current', 'step')
            return item
          }),
        ),
      )
  }

  private raise(tool: Tool) {
    if (this.finder || this.fishing || this.sheet.isOpen) return
    if (tool === 'binoculars' && !this.context.me.kit.includes('binoculars')) return
    this.held.clear()
    this.route = []
    this.openWaits(false)
    this.hud.classList.add('looking')
    this.finder = new Finder(tool, {
      context: this.context,
      surface: this.surface,
      view: this.view,
      field: this.field,
      scene: this.scene,
      me: this.me,
      items: (now) => [...this.field.items(this.scene, now), ...this.stops()],
      moment: this.moment,
      taken: (answer) => this.showPhoto(answer),
      done: (next) => {
        this.finder = undefined
        this.hud.classList.remove('looking')
        this.resumeWalking()
        if (next) this.raise(next)
      },
    })
  }

  private resumeWalking() {
    if (this.paused) return
    this.view.setAttribute('aria-label', 'You, walking')
    this.view.focus()
  }

  private fish() {
    if (this.finder || this.fishing) return
    const near = this.field.nearest(this.me, isWater, false)
    if (!near || near.away > 200) {
      this.context.tell('Stand by the water where rings show, then fish')
      return
    }
    this.held.clear()
    this.route = []
    this.me.flip = near.spot.x < this.me.x
    this.hud.classList.add('looking')
    this.fishing = new Fishing(this.context, this.me, near.spot, this.view, (caught) => {
      this.fishing = undefined
      this.hud.classList.remove('looking')
      this.resumeWalking()
      if (caught) this.showPhoto(caught)
    })
  }

  /** A print of the photo just taken, for a few seconds. */
  private showPhoto(answer: Answer<'photo'> | Answer<'land'>) {
    this.shownUntil = performance.now() + 5200
    const film = 'film' in answer && answer.film
    if (film) {
      const caught = 'caught' in answer ? (answer.caught ?? 0) : 0
      this.shown.replaceChildren(
        el('p', {
          textContent: `${caught ? 'Click. You’ll see it once the roll’s developed.' : 'Click. Nothing in that one, you suspect.'} ${answer.left} left.`,
        }),
      )
    } else if (!answer.photo) {
      this.shown.replaceChildren(
        el('p', { textContent: 'No animals in that one. Get closer, or zoom in.' }),
      )
    } else {
      const { photo, isNew } = answer
      const { guide } = this.context
      this.shown.replaceChildren(
        this.panels.print(photo, 560),
        ...photo.seen.map(({ id, stars, points }) =>
          el(
            'p',
            {},
            el('strong', { textContent: guide.animals.get(id)?.name ?? '' }),
            photo.fish ? ` ${photo.fish.cm.toLocaleString('en-GB')} cm ` : ' ',
            `${'★'.repeat(stars)}${'☆'.repeat(3 - stars)} ${count(points, 'point')} `,
            isNew?.includes(id) &&
              el('span', { className: 'tag', textContent: `New! ${NEW_PAY} coins` }),
          ),
        ),
      )
      this.context.say(this.shown.textContent ?? '')
    }
  }

  /** What's in reach right now, nearest first. */
  private offers(): { offer?: Offer; note: string } {
    const { me, land, where, field, context } = this
    const away = (x: number, y: number) => Math.hypot(x - me.x, y - me.y)
    const { guide } = context
    const door = land.doors?.find(({ x, y }) => away(x, y) < 46)
    if (door)
      return {
        offer: { words: DOORS[door.id] ?? 'Go in', act: () => this.panels.enter(door.id) },
        note: '',
      }
    if (where.kind === 'town') {
      const near = (kind: string, far: number) =>
        land.things.some((each) => each.kind === kind && away(each.x, each.y) < far)
      if (near('board', 80))
        return {
          offer: { words: 'Look at today’s jobs', act: () => this.panels.openJobs() },
          note: '',
        }
      if (near('busstop', 90))
        return { offer: { words: 'Take the bus', act: () => this.panels.openBus() }, note: '' }
    }
    const way = land.ways.find(
      (each) => Math.hypot(each.x + 0.5 - me.x / TILE, each.y + 0.5 - me.y / TILE) < 2.5,
    )
    if (way && this.locked(way.to)) return { note: this.locked(way.to) }
    if (where.kind === 'map') {
      const [town] = guide.townsOn(where.id)
      if (away(land.start.x + 76, land.start.y - 10) < 95)
        return town
          ? {
              offer: { words: `Go into ${town.name}`, act: () => void this.go(town.id, 'walk') },
              note: '',
            }
          : { offer: { words: 'Take the bus', act: () => this.panels.openBus() }, note: '' }
    }
    if (field.groups.some(({ fled, away: far }) => !fled && far < 420))
      return { offer: { words: 'Raise your camera', act: () => this.raise('camera') }, note: '' }
    const song = field.nearest(me, isSong, true)
    if (song && song.away < 330) {
      if (context.me.kit.includes('binoculars'))
        return {
          offer: { words: 'Look for the bird', act: () => this.raise('binoculars') },
          note: '',
        }
      return { note: 'A small bird is singing. You’d need binoculars to find it' }
    }
    const water = field.nearest(me, isWater, false)
    if (water && water.away < 170)
      return this.bar.fish.hidden
        ? { note: 'Fish are rising here. You’d need a rod' }
        : { offer: { words: 'Fish here', act: () => this.fish() }, note: '' }
    return { note: '' }
  }

  // Waiting

  private openWaits(open: boolean) {
    this.waits.hidden = !open
    this.bar.wait.setAttribute('aria-expanded', String(open))
    if (open) this.waits.querySelector('button')?.focus()
  }

  private waitUntil = (what: 'dawn' | 'dusk') =>
    this.wait(hoursUntil(what, this.moment(), this.where.at[1]))

  private async wait(hours: number) {
    this.openWaits(false)
    this.view.focus()
    if (this.waiting) return
    const from = this.waited
    // Hold the clock where it is until the answer's here
    this.waiting = { from, to: from, began: performance.now() }
    const answer = await this.context.act('wait', { hours })
    this.waiting =
      answer && !this.calm ? { from, to: answer.me.waited, began: performance.now() } : undefined
    this.waited = this.waiting ? from : this.context.me.waited
    if (!answer) return
    const now = momentAt(
      this.context.now(),
      answer.me.waited,
      this.context.guide.world.minutesPerGameDay,
      this.where.at,
    )
    this.context.say(`You waited. It's about ${Math.round(now.hour) % 24} o'clock`)
    void this.field.load()
  }

  // Hands

  private listen() {
    const { view, surface } = this
    const { canvas } = surface
    const signal = this.hands.signal
    const busy = () => this.paused || this.finder || this.fishing
    view.addEventListener(
      'keydown',
      (event) => {
        if (busy() || event.ctrlKey || event.metaKey || event.altKey) return
        const keys: Record<string, () => void> = {
          e: () => this.offer?.act(),
          Enter: () => this.offer?.act(),
          c: () => this.raise('camera'),
          b: () => this.raise('binoculars'),
          f: () => this.fish(),
          m: () => this.panels.openMenu(),
          Escape: () => (this.waits.hidden ? this.panels.openMenu() : this.openWaits(false)),
        }
        const act = keys[event.key]
        if (act) {
          event.preventDefault()
          act()
          return
        }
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
        if (!event.isPrimary || busy()) return
        canvas.setPointerCapture(event.pointerId)
        this.finger = at(event)
        this.fingerSince = 0
        this.openWaits(false)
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
    const to = { x: x + this.finger[0] / zoom, y: y + this.finger[1] / zoom }
    // Tapping a building goes to its door
    const door = this.land.doors?.find(
      (each) => Math.abs(each.x - to.x) < 120 && to.y < each.y && to.y > each.y - 200,
    )
    this.route = routeTo(this.land, this.me, door ?? to)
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
    const cycling = this.where.kind === 'map' && this.context.me.kit.includes('bicycle')
    const far = this.route.length
      ? Math.hypot((this.route.at(-1)?.x ?? me.x) - me.x, (this.route.at(-1)?.y ?? me.y) - me.y)
      : 0
    // A long way off, they jog there
    const running = this.held.has('Shift') || (far > 420 && !this.field.groups.length)
    let left = (running ? RUN * (cycling ? CYCLE : 1) : WALK) * seconds
    if (this.where.kind === 'sea') left *= 1.35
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
      if (!this.route.length && !this.finger && this.atWayOut()) return
    }
    const gone = Math.hypot(me.x - before.x, me.y - before.y)
    this.speed = gone / Math.max(0.001, seconds)
    if (gone > 0.05) me.stride += gone
    else me.stride = 0
    if (Math.abs(me.x - before.x) > 0.3) me.flip = me.x < before.x
  }

  private atWayOut(): boolean {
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
    if (!way || this.locked(way.to) || this.going) return false
    void this.go(way.to, 'walk')
    return true
  }

  // Drawing

  /** The part of the map that's in view. */
  private frame(): View & { zoom: number } {
    const { width, height } = this.surface
    const long = this.land.size * TILE
    // Wide enough to see about, and never wider than the map
    const wide = Math.min(1080, Math.max(560, width * 0.86), long, (long * width) / height)
    const zoom = width / wide
    const tall = height / zoom
    const keep = (middle: number, seen: number) =>
      Math.max(0, Math.min(long - seen, middle - seen / 2))
    return { x: keep(this.me.x, wide), y: keep(this.me.y - 30, tall), wide, tall, zoom }
  }

  /** The bus stop where people arrive on a map */
  private stops(): Item[] {
    if (this.where.kind !== 'map') return []
    const { x, y } = this.land.start
    return [
      {
        key: 'busstop0',
        drawing: () => ({ marks: townThing('busstop', 0) ?? [], palette: this.scene.palette }),
        reach: TOWN_REACH.busstop ?? [90, 162, 90, 4],
        x: x + 76,
        y: y - 18,
        scale: 0.62,
        covers: true,
      },
    ]
  }

  private player(moment: Moment): Item {
    const { me, context } = this
    const { looks, kit } = context.me
    if (this.where.kind === 'sea') {
      const size = Math.max(
        context.guide.seas.get(this.where.id)?.boat ?? 1,
        ...kit.map((id) => {
          const item = context.guide.kit.get(id)
          return item?.kind === 'boat' ? item.strength : 0
        }),
      )
      return sailorItem(looks, me.x, me.y, me.flip, size)
    }
    const step = me.stride ? 1 + (Math.floor(me.stride / 26) % 4) : 0
    const hop = me.stride && !this.calm ? Math.abs(Math.sin((me.stride / 52) * Math.PI)) * 3 : 0
    const pose = { step, cold: isCold(this.scene, moment.day) }
    const item = personItem(looks, me.x, me.y, me.flip, pose)
    return { ...item, up: hop }
  }

  private draw = () => {
    if (this.paused) return
    const now = performance.now()
    const seconds = Math.min(0.05, (now - this.last) / 1000)
    this.last = now
    if (this.waiting && this.waiting.to > this.waiting.from) {
      const { from, to, began } = this.waiting
      const t = Math.min(1, (now - began) / 1600)
      this.waited = from + (to - from) * t * t * (3 - 2 * t)
      if (t === 1) this.waiting = undefined
    }
    const still = this.finder || this.fishing || this.sheet.isOpen || this.going
    if (!still) this.move(seconds)
    else this.speed = 0
    // Animals hold still while a panel's open, so nobody loses one to a menu
    if (!this.sheet.isOpen) this.field.step(seconds, this.me, this.speed)
    this.fishing?.step(seconds, now)
    if (this.shownUntil && now > this.shownUntil) {
      this.shownUntil = 0
      this.shown.replaceChildren()
    }
    if (this.finder) this.finder.draw()
    else this.drawWalk(now)
    this.surface.redraw()
  }

  private drawWalk(now: number) {
    const moment = this.moment()
    if (this.scene.dress(moment.day)) this.drawSmall()
    const { surface, scene, field, me } = this
    const { context, canvas } = surface
    const frame = this.frame()
    const dots = (canvas.width / surface.width) * frame.zoom
    context.save()
    context.setTransform(dots, 0, 0, dots, -frame.x * dots, -frame.y * dots)
    scene.draw(
      context,
      frame,
      dots,
      moment,
      [...field.items(scene, now), ...this.stops(), this.player(moment)],
      {
        me,
        torch: this.context.me.kit.includes('red-torch'),
        under: () => field.drawFlat(context, scene, now),
      },
    )
    field.drawOver(context, frame, now)
    this.fishing?.draw(context, now, me.flip)
    context.restore()
    this.drawNames(frame)
    this.drawHint(frame)
    this.tell()
  }

  /** The name of the next map, over each sign in view. */
  private drawNames({ x, y, wide, tall, zoom }: ReturnType<Game['frame']>) {
    const { surface, land, where, context } = this
    const label = (words: string, px: number, py: number) => {
      if (px < x || px > x + wide || py < y || py > y + tall) return
      surface.context.font = '600 15px system-ui, sans-serif'
      const half = surface.context.measureText(words).width / 2 + 8
      const middle = Math.max(half, Math.min(surface.width - half, (px - x) * zoom))
      surface.label(words, middle, Math.max(20, (py - y) * zoom), 15)
    }
    for (const way of land.ways) {
      const sign = land.things.find(
        (each) =>
          each.kind === 'sign' && Math.hypot(each.x / TILE - way.x, each.y / TILE - way.y) < 6,
      )
      if (sign)
        label(
          this.locked(way.to) || `${this.nameOf(way.to)} ${ARROWS[way.side]}`,
          sign.x,
          sign.y - 70,
        )
    }
    const [town] = where.kind === 'map' ? context.guide.townsOn(where.id) : []
    if (town) label(town.name, land.start.x + 76, land.start.y - 128)
  }

  /** An arrow at the edge of the screen, towards the nearest thing to find */
  private drawHint(frame: ReturnType<Game['frame']>) {
    const hint = this.field.hint(this.me, frame)
    if (!hint || this.fishing) return
    const { surface, me } = this
    const c = surface.context
    const [mx, my] = [(me.x - frame.x) * frame.zoom, (me.y - frame.y) * frame.zoom]
    const angle = Math.atan2(hint.y - me.y, hint.x - me.x)
    const [dx, dy] = [Math.cos(angle), Math.sin(angle)]
    // As far that way as fits, clear of the buttons
    const room = Math.min(
      dx > 0 ? (surface.width - 34 - mx) / dx : (34 - mx) / dx,
      dy > 0 ? (surface.height - 150 - my) / dy : (150 - my) / dy,
    )
    const [x, y] = [mx + dx * Math.max(60, room), my + dy * Math.max(60, room)]
    c.save()
    c.translate(x, y)
    c.rotate(angle)
    c.fillStyle = '#ffd45e'
    c.strokeStyle = '#23302b'
    c.lineWidth = 3
    c.lineJoin = 'round'
    c.beginPath()
    c.moveTo(16, 0)
    c.lineTo(-8, 13)
    c.lineTo(-3, 0)
    c.lineTo(-8, -13)
    c.closePath()
    c.stroke()
    c.fill()
    c.restore()
    c.font = '600 14px system-ui, sans-serif'
    const half = c.measureText(hint.text).width / 2 + 8
    surface.label(
      hint.text,
      Math.max(half, Math.min(surface.width - half, x)),
      y + (dy > 0.4 ? -22 : 30),
      14,
    )
  }

  /** Keep the words on screen right, touching the page only when they change. */
  private tell() {
    const set = (element: HTMLElement, text: string) => {
      if (element.textContent !== text) element.textContent = text
    }
    set(this.clock, this.time())
    const { me, land } = this
    const { offer, note } = this.offers()
    this.offer = offer
    set(this.note, note)
    set(this.prompt, offer?.words ?? '')
    if (this.prompt.hidden !== !offer) this.prompt.hidden = !offer
    this.marker.style.left = `${(me.x / TILE / land.size) * 100}%`
    this.marker.style.top = `${(me.y / TILE / land.size) * 100}%`
    const night = lightAt(this.moment(), this.where.at[1]).height < -6
    this.hud.classList.toggle('night', night)
  }
}
