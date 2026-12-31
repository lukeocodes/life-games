import { TOWN_REACH, townThing } from '../art/buildings.ts'
import type { Season } from '../art/palette.ts'
import { type Facing, facingOf } from '../art/person.ts'
import { type Where, whereIs } from '../play/data.ts'
import { NEW_PAY, SWITCHED } from '../play/save.ts'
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
import { dial, type IconName, icon, thingIcon } from './icons.ts'
import { coins, createPanels, type Panels } from './panels.ts'
import { isCold, sceneOf } from './photo.ts'
import type { Point } from './projection.ts'
import { wayTo } from './quests.ts'
import { type Item, personItem, type Scene, sailorItem, type View } from './scene.ts'
import { actionFor, isCalm, keyFor, onSettings, settings } from './settings.ts'
import type { Sheet } from './sheet.ts'
import { around, play } from './sound.ts'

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
  left: [-1, 0],
  right: [1, 0],
  up: [0, -1],
  down: [0, 1],
}
/** The screens with a button on the bar, and what each is called */
const SCREENS: [action: string, picture: IconName, name: string][] = [
  ['kit', 'kit', 'Kit'],
  ['quests', 'quests', 'Quests'],
  ['guide', 'guide', 'Guidebook'],
  ['album', 'album', 'Album'],
  ['awards', 'awards', 'Achievements'],
  ['menu', 'cog', 'Menu'],
]
const POINTS = [
  'east',
  'south-east',
  'south',
  'south-west',
  'west',
  'north-west',
  'north',
  'north-east',
]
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

  private where!: Where
  private land!: Land
  private scene!: Scene
  private field!: Field
  private me = { x: 0, y: 0, facing: 'S' as Facing, stride: 0 }
  private speed = 0
  /** What each key that's down does */
  private readonly held = new Map<string, string>()
  /** How long they've leaned on a door */
  private pushed = 0
  /** The door they tapped, to go in once they're there */
  private bound: string | undefined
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
  private readonly purse = el('p', { className: 'coins' })
  private readonly tracker = el('button', { type: 'button', className: 'tracker' })
  private readonly wind = el('p', { className: 'wind' })
  private readonly slots = el('div', { className: 'slot-bar' })
  private readonly screens = el('div', { className: 'screens' })
  private readonly prompt = button('', () => this.offer?.act(), 'main prompt')
  private readonly offered = el('span')
  private readonly key = el('kbd')
  private readonly port = button('Back to port', () => void this.goToPort(), 'port')
  private readonly hud: HTMLElement
  private quest = ''
  private readonly shown = el('div', { className: 'shown' })
  private shownUntil = 0
  private strode = 0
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
    this.prompt.hidden = true
    this.prompt.append(this.offered, this.key)
    this.port.prepend(icon('port'))
    this.small.setAttribute('aria-label', 'Map from above')
    this.small.onclick = () => {
      const big = this.small.classList.toggle('big')
      this.small.setAttribute('aria-expanded', String(big))
    }
    this.tracker.onclick = () => this.panels.openQuests()
    this.wind.append(
      el('span', { className: 'dial' }, dial()),
      el('span', { className: 'wind-words' }),
    )
    this.slots.setAttribute('role', 'group')
    this.slots.setAttribute('aria-label', 'Slots')
    this.hud = el(
      'div',
      { className: 'hud' },
      el('div', { className: 'where' }, this.name, this.clock, this.purse),
      this.tracker,
      this.small,
      this.wind,
      this.shown,
      el('div', { className: 'middle' }, this.note, this.prompt, this.port),
      el('div', { className: 'dock' }, this.slots, this.screens),
    )
    // After a click, keys go back to the game rather than to the button
    this.hud.addEventListener('click', (event) => {
      if (event.detail && !sheet.isOpen) view.focus()
    })
    onSettings(() => this.drawBar())
    sheet.onAction = (action) => this.openScreen(action)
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
      `You, walking. Use the arrow keys, and hold ${keyFor('run')} to run. ${keyFor('camera')} raises your camera and Escape opens the menu`,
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
    this.field = new Field(context, where, this.land)
    const { land } = this
    const way = land.ways.find((each) => each.to === from)
    const door = land.doors?.find((each) => each.id === ARRIVALS[by ?? ''])
    const [x, y, at] = context.me.spot
    if (way && by === 'walk') {
      const inward = { N: [0, 1], S: [0, -1], W: [1, 0], E: [-1, 0] }[way.side] as Point
      this.me.x = (way.x + 0.5 + inward[0]) * TILE
      this.me.y = (way.y + 0.5 + inward[1]) * TILE
      this.me.facing = facingOf(...inward)
    } else if (door) Object.assign(this.me, { x: door.x, y: door.y + 10, facing: 'S' })
    else if (!from && at && !blocked(land, x, y)) Object.assign(this.me, { x, y })
    else Object.assign(this.me, land.start)
    this.route = []
    this.bound = undefined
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

  private async goToPort() {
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
    const { me } = this.context
    if (!this.waiting) this.waited = me.waited
    const { now, offers } = me.quest
    this.purse.replaceChildren(icon('coin'), me.coins.toLocaleString('en-GB'))
    this.purse.setAttribute('aria-label', coins(me.coins))
    this.port.hidden = this.where.kind !== 'sea'
    const step = now?.steps[now.step]
    this.tracker.replaceChildren(
      icon('quests'),
      el(
        'span',
        {},
        el('strong', { textContent: now?.title ?? 'Choose your next quest' }),
        el('span', {
          textContent:
            step?.words ??
            `${count(offers.length, 'person').replace(/persons$/, 'people')} could use a photographer`,
        }),
        step && el('span', { className: 'way', textContent: wayTo(this.context, step.place) }),
      ),
    )
    // The animal for a new step may be on this very map
    const quest = `${now?.id} ${now?.step}`
    if (this.quest && this.quest !== quest) void this.field.load()
    this.quest = quest
    this.drawBar()
  }

  /** The slots and the buttons beside them, with the key for each */
  private drawBar() {
    const { me, guide } = this.context
    const active = this.hud.contains(document.activeElement)
      ? document.activeElement?.getAttribute('aria-label')
      : ''
    this.slots.replaceChildren(
      ...me.slots.map((id, i) => {
        const name = guide.kit.get(id)?.name
        const key = keyFor(`slot${i + 1}`)
        const slot = button('', () => this.useSlot(i), 'slot-button')
        if (id) slot.append(thingIcon(id))
        slot.append(el('kbd', { textContent: key }))
        slot.title = name ? `${name} (${key})` : 'Empty. Put something here from your kit'
        slot.setAttribute('aria-label', name ? `Slot ${i + 1}: ${name}` : `Slot ${i + 1}, empty`)
        const on = SWITCHED.includes(id) ? !me.off.includes(id) : id && id === me.lens
        if (on !== '' && (SWITCHED.includes(id) || guide.kit.get(id)?.kind === 'lens'))
          slot.setAttribute('aria-pressed', String(Boolean(on)))
        return slot
      }),
    )
    this.screens.replaceChildren(
      ...SCREENS.map(([action, picture, name]) => {
        const key = action === 'menu' ? 'Esc' : keyFor(action)
        const open = button('', () => this.openScreen(action), 'screen')
        open.append(icon(picture))
        open.title = `${name} (${key})`
        open.setAttribute('aria-label', name)
        return open
      }),
    )
    if (active)
      for (const each of this.hud.querySelectorAll<HTMLElement>('.dock button'))
        if (each.getAttribute('aria-label') === active) each.focus()
  }

  /** Open a screen, or close it if it's the one that's open. Says whether there's such a screen. */
  private openScreen(action: string): boolean {
    const { panels, sheet } = this
    const screens: Record<string, [titles: string[], open: () => void]> = {
      kit: [['Kit'], panels.openKit],
      quests: [['Quests'], panels.openQuests],
      guide: [['Guidebook'], panels.openGuide],
      album: [['Album'], panels.openAlbum],
      awards: [['Achievements'], panels.openAchievements],
      wait: [['Wait'], () => panels.openWait()],
      menu: [['Menu'], panels.openMenu],
      map: [
        [],
        () => {
          sheet.close()
          this.atlas()
        },
      ],
    }
    const screen = screens[action]
    if (!screen) return false
    this.held.clear()
    if (screen[0].includes(sheet.title ?? '')) sheet.close()
    else screen[1]()
    return true
  }

  /** Use whatever's in a slot. */
  private useSlot(i: number) {
    const { context } = this
    const { me, guide } = context
    const id = me.slots[i] ?? ''
    const item = guide.kit.get(id)
    if (!item) return void this.openScreen('kit')
    const use = async (what: object, words: string) => {
      play('put')
      if (await context.act('use', what)) context.tell(words)
    }
    if (item.kind === 'camera') {
      if (me.camera === id) this.raise('camera')
      else void context.act('use', { camera: id }).then((done) => done && this.raise('camera'))
    } else if (item.kind === 'lens')
      void (me.lens === id
        ? use({ lens: '' }, `${item.name} off`)
        : use({ lens: id }, `${item.name} on`))
    else if (item.kind === 'rod') this.fish()
    else if (id === 'binoculars') this.raise('binoculars')
    else if (SWITCHED.includes(id)) {
      const off = me.off.includes(id)
      void use(
        { off: off ? me.off.filter((each) => each !== id) : [...me.off, id] },
        `${item.name} ${off ? 'out' : 'away'}`,
      )
    }
  }

  private raise(tool: Tool) {
    if (this.finder || this.fishing || this.sheet.isOpen) return
    if (tool === 'binoculars' && !this.context.me.kit.includes('binoculars')) {
      this.context.tell('You need binoculars. The outdoor shop sells them')
      return
    }
    this.held.clear()
    this.route = []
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
    if (this.finder || this.fishing || this.sheet.isOpen) return
    if (!this.hasRod()) {
      this.context.tell('You need a rod. The outdoor shop sells them')
      return
    }
    const near = this.field.nearest(this.me, isWater, false)
    if (!near || near.away > 200) {
      this.context.tell('Stand by the water where rings show, then fish')
      return
    }
    this.held.clear()
    this.route = []
    this.me.facing = facingOf(near.spot.x - this.me.x, near.spot.y - this.me.y)
    this.hud.classList.add('looking')
    this.fishing = new Fishing(this.context, this.me, near.spot, this.view, (caught) => {
      this.fishing = undefined
      this.hud.classList.remove('looking')
      this.resumeWalking()
      if (caught) this.showPhoto(caught)
    })
  }

  private hasRod = () =>
    this.context.me.kit.some((id) => this.context.guide.kit.get(id)?.kind === 'rod')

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
        el('p', {
          textContent:
            'again' in answer && answer.again === 'same'
              ? 'You have this one already, and at least as good. Find another, or a different group.'
              : 'No animals in that one. Get closer, or zoom in.',
        }),
      )
    } else {
      const { photo, isNew } = answer
      const better = 'again' in answer && answer.again === 'better'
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
        ...(better
          ? [el('p', { textContent: 'Better than before, so it takes that one’s place.' })]
          : []),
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
    if (door) return { note: 'Push up into the door to go in' }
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
      // Not a word about it until they've found their feet
      if (context.me.quest.done)
        return { note: 'A small bird is singing. Binoculars would help you find it' }
    }
    const water = field.nearest(me, isWater, false)
    if (water && water.away < 170)
      return !this.hasRod()
        ? { note: 'Fish are rising here. You’d need a rod' }
        : { offer: { words: 'Fish here', act: () => this.fish() }, note: '' }
    return { note: '' }
  }

  // Waiting

  private waitUntil = (what: 'dawn' | 'dusk') =>
    this.wait(hoursUntil(what, this.moment(), this.where.at[1]))

  private async wait(hours: number) {
    this.view.focus()
    if (this.waiting) return
    const from = this.waited
    // Hold the clock where it is until the answer's here
    this.waiting = { from, to: from, began: performance.now() }
    const answer = await this.context.act('wait', { hours })
    this.waiting =
      answer && !isCalm() ? { from, to: answer.me.waited, began: performance.now() } : undefined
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
    const { canvas } = this.surface
    const signal = this.hands.signal
    const busy = () => this.paused || this.finder || this.fishing
    window.addEventListener(
      'keydown',
      (event) => {
        if (busy() || this.sheet.isOpen) return
        const on = event.target as HTMLElement
        if (on.closest?.('input, select')) return
        const press = event.key === 'Enter' || event.key === ' '
        if (press && on.closest?.('button')) return
        const action = event.key === 'Enter' ? 'use' : actionFor(event)
        const slot = /^slot(\d)$/.exec(action)?.[1]
        if (action === 'run' || MOVES[action]) {
          if (event.repeat) return event.preventDefault()
          this.held.set(event.code, action)
          if (MOVES[action]) {
            this.route = []
            this.bound = undefined
          }
          if (action === 'up') this.pushIn()
        } else if (event.repeat) return
        else if (slot) this.useSlot(Number(slot) - 1)
        else if (action === 'use') this.use()
        else if (action === 'camera' || action === 'binoculars') this.raise(action)
        else if (action === 'fish') this.fish()
        else if (!this.openScreen(action)) return
        event.preventDefault()
      },
      { signal },
    )
    window.addEventListener('keyup', ({ code }) => this.held.delete(code), { signal })
    window.addEventListener('blur', () => this.held.clear(), { signal })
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
      if (!this.finger) return
      this.aim(true)
      this.finger = undefined
    }
    canvas.addEventListener('pointerup', lift, { signal })
    canvas.addEventListener('pointercancel', () => (this.finger = undefined), { signal })
  }

  /** Walk to wherever the finger is, and go in if they let go over a building. */
  private aim(lifted = false) {
    if (!this.finger) return
    const { x, y, zoom } = this.frame()
    const to = { x: x + this.finger[0] / zoom, y: y + this.finger[1] / zoom }
    // Tapping a building goes to its door
    const door = this.land.doors?.find(
      (each) => Math.abs(each.x - to.x) < 120 && to.y < each.y && to.y > each.y - 200,
    )
    this.route = routeTo(this.land, this.me, door ?? to)
    this.bound = lifted ? door?.id : undefined
    if (this.bound && this.atDoor()?.id === this.bound) this.goIn(this.bound)
  }

  // Doors

  private atDoor = () =>
    this.land.doors?.find(({ x, y }) => {
      const dy = this.me.y - y
      return Math.abs(this.me.x - x) < 26 && dy > -18 && dy < 24
    })

  /** Pressing up again at a door goes through it. */
  private pushIn() {
    const door = this.atDoor()
    if (door) this.goIn(door.id)
  }

  /** Whatever's in reach, by key. That includes a door, for anyone who tries it. */
  private use() {
    const door = this.atDoor()
    if (door) this.goIn(door.id)
    else this.offer?.act()
  }

  private goIn(id: string) {
    this.held.clear()
    this.route = []
    this.bound = undefined
    this.pushed = 0
    // They'll be facing the street when they come out
    this.me.facing = 'S'
    this.me.stride = 0
    this.panels.enter(id)
  }

  private uses = (id: string) =>
    this.context.me.kit.includes(id) && !this.context.me.off.includes(id)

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
    const cycling = this.where.kind === 'map' && this.uses('bicycle')
    const far = this.route.length
      ? Math.hypot((this.route.at(-1)?.x ?? me.x) - me.x, (this.route.at(-1)?.y ?? me.y) - me.y)
      : 0
    // A long way off, they jog there
    const actions = [...this.held.values()]
    const running =
      actions.includes('run') !== settings.run || (far > 420 && !this.field.groups.length)
    let left = (running ? RUN * (cycling ? CYCLE : 1) : WALK) * seconds
    if (this.where.kind === 'sea') left *= 1.35
    let [dx, dy] = [0, 0]
    for (const action of new Set(actions)) {
      const move = MOVES[action]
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
      // Leaning on a door opens it too
      const door = dy < 0 && me.y === before.y && this.atDoor()
      this.pushed = door ? this.pushed + seconds : 0
      if (door && this.pushed > 0.45) return this.goIn(door.id)
      me.facing = facingOf(dx, dy)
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
      if (!this.route.length && !this.finger) {
        if (this.bound) return this.goIn(this.bound)
        if (this.atWayOut()) return
      }
    }
    const gone = Math.hypot(me.x - before.x, me.y - before.y)
    this.speed = gone / Math.max(0.001, seconds)
    if (gone > 0.05) me.stride += gone
    else me.stride = 0
    if (gone > 0.3 && !dx && !dy) me.facing = facingOf(me.x - before.x, me.y - before.y)
    if (this.where.kind === 'sea') return
    this.strode += gone
    if (this.strode > (cycling ? 150 : 54)) {
      this.strode = 0
      play('step')
    }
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
      return sailorItem(looks, me.x, me.y, me.facing, size)
    }
    const step = me.stride ? 1 + (Math.floor(me.stride / 26) % 4) : 0
    const hop = me.stride && !isCalm() ? Math.abs(Math.sin((me.stride / 52) * Math.PI)) * 3 : 0
    const pose = { step, cold: isCold(this.scene, moment.day) }
    const item = personItem(looks, me.x, me.y, me.facing, pose)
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
        torch: this.uses('red-torch'),
        under: () => field.drawFlat(context, scene, now),
      },
    )
    field.drawOver(context, frame, now)
    field.drawWind(context, frame, now)
    this.fishing?.draw(context, now, me.facing.includes('W'))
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
      surface.context.font = '600 15px "National Park Variable", system-ui, sans-serif'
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
    // Shops have signs, and a home looks like any other house
    const home = land.doors?.find(({ id }) => id === 'home')
    if (home) label('Your home', home.x, home.y - 150)
  }

  /** An arrow at the edge of the screen, towards the nearest thing to find */
  private drawHint(frame: ReturnType<Game['frame']>) {
    if (this.fishing || !settings.arrow) return
    const hint = this.field.hint(this.me, frame)
    if (!hint) return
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
    c.font = '600 14px "National Park Variable", system-ui, sans-serif'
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
    set(this.offered, offer?.words ?? '')
    set(this.key, keyFor('use'))
    if (this.prompt.hidden !== !offer) this.prompt.hidden = !offer
    this.marker.style.left = `${(me.x / TILE / land.size) * 100}%`
    this.marker.style.top = `${(me.y / TILE / land.size) * 100}%`
    const night = lightAt(this.moment(), this.where.at[1]).height < -6
    around({ sea: this.where.kind === 'sea', night, town: this.where.kind === 'town' })
    this.showWind(set)
  }

  /** Which way the wind blows, and what it means for the nearest animal */
  private showWind(set: (element: HTMLElement, text: string) => void) {
    const { field, me, wind } = this
    const [x, y] = field.wind()
    const angle = Math.atan2(y, x)
    const words = wind.lastElementChild as HTMLElement
    const needle = wind.querySelector('.needle') as SVGElement
    needle.style.rotate = `${angle}rad`
    // Winds are named for where they come from
    const from = POINTS[(Math.round((angle + Math.PI) / (Math.PI / 4)) + 8) % 8]
    const near = field.groups
      .filter(({ fled, away }) => !fled && away < 600)
      .sort((a, b) => a.away - b.away)[0]
    const down = near && field.downwind(near.spot, me)
    const good = down !== undefined && down < -0.3
    const bad = down !== undefined && down > 0.3
    wind.classList.toggle('good', good)
    wind.classList.toggle('bad', bad)
    set(
      words,
      bad
        ? 'Your scent’s blowing to it'
        : good
          ? 'The wind’s hiding your scent'
          : `Wind from the ${from}`,
    )
  }
}
