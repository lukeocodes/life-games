import { TURNS } from '../art/bike.ts'
import { TOWN_REACH, townThing } from '../art/buildings.ts'
import type { Season } from '../art/palette.ts'
import { type Facing, facingOf } from '../art/person.ts'
import { poseOf } from '../play/catch.ts'
import { type Where, whereIs } from '../play/data.ts'
import { boxAt, sightOf, whenAt } from '../play/meet.ts'
import { SWITCHED } from '../play/save.ts'
import { canReach, isSong, isWater, type Spot } from '../play/spots.ts'
import { keepsOff, levelOf, paceOf, type Underfoot, wetAfter, wetWords } from '../play/wet.ts'
import type { Side } from '../seeds/types.ts'
import { hoursUntil, lightAt, type Moment, momentAt } from '../world/clock.ts'
import { blocked, type Land, TILE, underfoot } from '../world/land.ts'
import { BUILDINGS, landmarkSize } from '../world/town.ts'
import { flashAt, type Weather, weatherAt, weatherWords } from '../world/weather.ts'
import { type Caller, callers } from './calls.ts'
import type { Surface } from './canvas.ts'
import type { Context } from './context.ts'
import { button, count, el } from './dom.ts'
import { Field, type Group, nameOf, type Signs, wayOf } from './field.ts'
import { Finder, type Held, type Taken, type Tool } from './finder.ts'
import { Fishing } from './fishing.ts'
import { follow } from './follow.ts'
import type { Answer } from './home.ts'
import { type IconName, icon, thingIcon, vane } from './icons.ts'
import { coins, createPanels, type Panels } from './panels.ts'
import { isCold, sceneOf } from './photo.ts'
import type { Point } from './projection.ts'
import { Pace, quality, turnDown } from './quality.ts'
import { wayTo } from './quests.ts'
import { keyed, pressFor } from './reach.ts'
import type { Standing } from './return.ts'
import {
  catchItems,
  drawWading,
  type Item,
  inWater,
  personItem,
  type Scene,
  sailorItem,
  type View,
} from './scene.ts'
import { actionFor, ariaKeyFor, isCalm, keyFor, onSettings, settings } from './settings.ts'
import type { Sheet } from './sheet.ts'
import { NEAR } from './signs.ts'
import { around, play } from './sound.ts'
import { Stick } from './stick.ts'

/** How fast people go, in units a second. It's the same with keys as with the joystick */
const WALK = 160
const CYCLE = 320
const SAIL = 216
/** How far a bicycle goes for each part of a turn of the pedals that's drawn */
const PEDAL = 24
const SOUNDS = { shrub: 'brush', water: 'wade' } as const
const TOO_DEEP = 'It’s too deep to go any further'
const CHANGES: Record<string, string> = {
  thunderstorm: 'A thunderstorm has started',
  rain: 'It’s raining. Animals won’t hear you so easily',
  snow: 'It’s snowing',
  fog: 'Fog has come down. Animals won’t see you so easily',
  cloudy: 'The sky has clouded over',
  clear: 'The sky has cleared',
}
const SEASONS: Record<Season, string> = {
  dry: 'Dry season',
  rains: 'The rains',
  spring: 'Spring',
  summer: 'Summer',
  autumn: 'Autumn',
  winter: 'Winter',
  snow: 'Winter',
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
/** The key that does the same as what it's on */
const cap = (action: string) =>
  el('kbd', { className: 'cap', textContent: keyFor(action), ariaHidden: 'true' })

/** Which door they come out of after each kind of journey */
const ARRIVALS: Record<string, string> = { flight: 'airport', train: 'station', port: 'harbour' }

type Box = readonly [left: number, top: number, right: number, bottom: number]
type Use = {
  /** How close they have to be */
  reach: number
  /** Lower ones are used first when several are in reach */
  rank: number
  /** For the button, or a note where there's another way to do it */
  words?: string
  note?: string
  away?: number
  act: () => void
}
/** Something on the map that can be used */
type Target = Use & {
  away: number
  box: Box
  /** Each animal in a group, so that the ground between them isn't one */
  boxes?: Box[]
  /** Whether something drawn is a part of it */
  lit?: (item: Item) => boolean
  group?: Group
  spot?: Spot
}

/** The least time between pictures, in milliseconds. It's a little short, because frames never come exactly on time. */
const every = (pictures: number) => 1000 / pictures - 4
/** How close to them a panel can be before it fades, in pixels */
const CLEAR = 20
/** How long it takes to read a change of words, in milliseconds */
const READING = 350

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
  /** How wet they are, from 0 to 1, and the last that was said about it */
  private wet = 0
  private wetness = 0
  private waded = ''
  /** What they're pushing through */
  private amid: Underfoot
  /** What each key that's down does */
  private readonly held = new Map<string, string>()
  /** How long they've leaned on a door */
  private pushed = 0
  private stick!: Stick
  private last = performance.now()
  /** When the last picture was due, and when they last did anything that needs smooth drawing */
  private drawn = 0
  private smooth = false
  private readonly pace = new Pace()
  private stirred = 0
  /** Whether a panel was open in the last picture, and when the sounds behind it were last heard to */
  private behind = false
  private heard = 0
  private waited = 0
  private waiting: { from: number; to: number; began: number } | undefined
  private going = false
  private finder: Finder | undefined
  private fishing: Fishing | undefined
  /** What's in reach to use, and what the mouse is over */
  private target: Target | undefined
  private over: Target | undefined
  private mouse: Point | undefined
  private paused = false

  private readonly name = el('h2')
  private readonly clock = el('p')
  private readonly sky = el('p', { className: 'sky' })
  /** The weather last written in the log, and since when it's been something else */
  private told = { sky: '', wind: '', since: 0 }
  private readonly note = el('p', { className: 'note' })
  private readonly small = el('button', { type: 'button', className: 'small' })
  private readonly marker = el('span', { className: 'marker' })
  private readonly purse = el('p', { className: 'coins' })
  private readonly tracker = el('button', { type: 'button', className: 'tracker' })
  private readonly wind = el('p', { className: 'wind' })
  /** Where the wind was last said to be from */
  private windFrom = ''
  private readonly slots = el('div', { className: 'slot-bar' })
  private readonly screens = el('div', { className: 'screens' })
  /** On a phone, the screens are behind one button */
  private readonly more = button('', () => this.unfold(), 'more')
  private readonly prompt = button('', () => this.press(this.pressed), 'main prompt')
  /** What the button offered when they put their finger on it */
  private pressed: Target | undefined
  /** What's on offer, and what was until a moment ago */
  private offer: { target?: Target | undefined; before?: Target | undefined; since: number } = {
    since: 0,
  }
  private readonly offered = el('span')
  private readonly key = el('kbd')
  private readonly port = keyed(
    button('Back to port', () => void this.goToPort(), 'port'),
    'port',
  )
  private readonly hud: HTMLElement
  /** The panels that could be over them, and where each part of one is on the screen */
  private readonly covers: {
    fades: HTMLElement[]
    parts: HTMLElement[]
    boxes: Box[]
    faint: boolean
  }[]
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
    standing?: Standing,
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
    this.prompt.addEventListener('pointerdown', () => (this.pressed = this.meant()))
    this.prompt.addEventListener('keydown', () => (this.pressed = undefined))
    this.port.prepend(icon('port'))
    this.small.setAttribute('aria-label', 'Map from above')
    this.small.setAttribute('aria-keyshortcuts', ariaKeyFor('map'))
    this.small.onclick = () => {
      this.spread()
    }
    this.more.append(icon('more'))
    this.more.setAttribute('aria-label', 'Screens')
    this.unfold(false)
    this.tracker.onclick = () => this.panels.openQuests()
    this.wind.append(vane())
    this.wind.setAttribute('role', 'img')
    context.log.clock = () => this.hourNow()
    this.slots.setAttribute('role', 'group')
    this.slots.setAttribute('aria-label', 'Slots')
    const where = el('div', { className: 'where' }, this.name, this.clock, this.purse, this.sky)
    const side = el('div', { className: 'side' }, where, this.tracker, context.log.view)
    const cover = (fades: HTMLElement[], parts = fades) => ({
      ...{ fades, parts, boxes: [], faint: false },
    })
    this.covers = [
      cover([side], [where, this.tracker, context.log.view]),
      cover([this.small, this.wind], [this.small]),
      cover([this.more]),
    ]
    this.hud = el(
      'div',
      { className: 'hud' },
      side,
      this.small,
      this.more,
      this.wind,
      this.shown,
      el('div', { className: 'middle' }, this.note, this.prompt, this.port),
      el('div', { className: 'dock' }, this.slots, this.screens),
    )
    let clicked = -Infinity
    // A second finger doesn't click, so with a thumb on the joystick, buttons need this to work
    this.hud.addEventListener('pointerup', (event) => {
      const on = event.target instanceof Element && event.target.closest('button')
      if (event.isPrimary || event.pointerType !== 'touch' || !on) return
      on.click()
      clicked = performance.now()
    })
    // Some browsers do click for one, and it shouldn't count twice
    this.hud.addEventListener(
      'click',
      (event) => {
        const again = event.isTrusted && (event as PointerEvent).pointerType === 'touch'
        if (again && performance.now() - clicked < 400) event.stopImmediatePropagation()
      },
      { capture: true },
    )
    // After a click, keys go back to the game rather than to the button
    this.hud.addEventListener('click', (event) => {
      if (event.detail && !sheet.isOpen) view.focus()
    })
    let { keys } = settings
    onSettings(() => {
      // Keys are written on all of these
      if (keys !== settings.keys) {
        keys = settings.keys
        this.drawSmall()
        this.refresh()
      }
      if (!this.paused) this.sharpen(quality().dots)
    })
    sheet.onAction = (action) => this.openScreen(action)
    view.after(this.hud)
    const sizes = new ResizeObserver(() => this.measure())
    for (const each of [this.hud, ...this.covers.flatMap(({ parts }) => parts)]) sizes.observe(each)
    this.listen()
    this.enter(context.me.place)
    if (standing?.place === this.where.id && !blocked(this.land, standing.x, standing.y)) {
      const { x, y, facing, wet = 0 } = standing
      Object.assign(this.me, { x, y, facing })
      this.wet = wet
      this.wetness = levelOf(wet, 0)
    }
    this.resume()
  }

  /** Exactly where they are, which the server only hears now and then */
  standing(): Standing {
    const { x, y, facing } = this.me
    return { place: this.where.id, x, y, facing, wet: this.wet }
  }

  /** Stop drawing and listening for a while, such as when the world map's open. */
  pause() {
    this.paused = true
    this.held.clear()
    this.stick.drop()
    this.hud.hidden = true
    this.finder?.stop()
    this.fishing?.stop()
    this.surface.due = () => true
    this.sharpen(3)
  }

  /** How sharp to draw. The world map hardly ever changes, so it can be as sharp as the screen. */
  private sharpen(dots: number) {
    if (this.surface.sharpest === dots) return
    this.surface.sharpest = dots
    this.surface.fit()
  }

  resume() {
    this.paused = false
    this.hud.hidden = false
    document.querySelector('#game')?.classList.add('walking')
    this.view.setAttribute(
      'aria-label',
      `You, walking. ${['up', 'left', 'down', 'right'].map(keyFor).join(', ')} walk, ${keyFor('bike')} gets on and off a bicycle, ${keyFor('camera')} raises your camera and ${keyFor('menu')} opens the menu`,
    )
    this.surface.draw = this.draw
    this.surface.due = this.due
    this.sharpen(quality().dots)
    this.surface.redraw(true)
    this.refresh()
    this.view.focus()
  }

  // Places

  /** Put them in a place, coming in by the way that leads back to where they were. */
  private enter(id: string, from?: string, by?: string, signs?: Signs) {
    const { context } = this
    const where = whereIs(context.guide, id)
    if (!where) return
    this.where = where
    this.scene = sceneOf(context.guide, id)
    this.land = this.scene.land
    this.field = new Field(context, where, this.land, this.weather, signs)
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
    else if (!from && at && !blocked(land, x, y) && canReach(land, x, y))
      Object.assign(this.me, { x, y })
    else Object.assign(this.me, land.start)
    this.name.textContent = where.name
    this.scene.dress(this.moment().day)
    this.drawSmall()
    this.refresh()
    context.log.add(`${where.name}, in ${SEASONS[this.scene.season].toLowerCase()}`)
    this.windFrom = ''
  }

  /** Ask to go somewhere, and go there if it's allowed. */
  private async go(to: string, by: string): Promise<boolean> {
    if (this.going) return false
    this.going = true
    const from = this.where.id
    const gone = await this.context.act('go', { to, by })
    this.going = false
    if (!gone) return false
    this.enter(to, from, by, gone.signs)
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

  private weather = (): Weather => weatherAt(this.moment(), this.where)

  private hourNow(): string {
    const { hour } = this.moment()
    const minutes = Math.floor((hour % 1) * 6) * 10
    return `${`${Math.floor(hour)}`.padStart(2, '0')}:${`${minutes}`.padStart(2, '0')}`
  }

  private time = () => `${this.hourNow()}, ${SEASONS[this.scene.season]}`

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
    this.small.replaceChildren(this.scene.overhead(), ...signs, this.marker, cap('map'))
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
      cap('quests'),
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
    // What they're wearing may have changed, behind a panel that's open
    this.surface.redraw(true)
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
        const up = this.finder?.tool === 'camera' ? me.camera : this.finder?.tool
        if (id && id === up) slot.setAttribute('aria-pressed', 'true')
        else if (on !== '' && (SWITCHED.includes(id) || guide.kit.get(id)?.kind === 'lens'))
          slot.setAttribute('aria-pressed', String(Boolean(on)))
        return slot
      }),
    )
    this.screens.replaceChildren(
      ...SCREENS.map(([action, picture, name]) => {
        const key = keyFor(action)
        const open = button('', () => this.openScreen(action), 'screen')
        open.append(icon(picture), el('kbd', { textContent: key, ariaHidden: 'true' }))
        open.title = `${name} (${key})`
        open.setAttribute('aria-label', name)
        open.append(el('span', { textContent: name, ariaHidden: 'true' }))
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
      awards: [['Achievements'], () => panels.openAchievements()],
      wait: [['Wait'], () => panels.openWait()],
      menu: [['Menu'], panels.openMenu],
      world: [
        [],
        () => {
          sheet.close()
          this.atlas()
        },
      ],
      map: [
        [],
        () => {
          sheet.close()
          this.finder?.stop()
          this.spread()
        },
      ],
    }
    const screen = screens[action]
    if (!screen) return false
    this.unfold(false)
    this.held.clear()
    if (screen[0].includes(sheet.title ?? '')) sheet.close()
    else screen[1]()
    return true
  }

  /** Show them an achievement, among all the others. */
  showAward(id: string) {
    this.unfold(false)
    this.held.clear()
    this.panels.openAchievements(id)
  }

  /** Show the buttons for each screen, on a phone, or put them away. */
  private unfold(open = !this.screens.classList.contains('open')) {
    this.screens.classList.toggle('open', open)
    this.more.setAttribute('aria-expanded', String(open))
  }

  /** Make the little map bigger, or small again. They can walk about with it open. */
  private spread(big = !this.small.classList.contains('big')) {
    this.small.classList.toggle('big', big)
    this.small.setAttribute('aria-expanded', String(big))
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
      else
        void context.act('use', { camera: id }).then((done) => {
          // One that's already up changes by itself
          if (done && this.finder?.tool !== 'camera') this.raise('camera')
        })
    } else if (item.kind === 'lens')
      void (me.lens === id
        ? use({ lens: '' }, `${item.name} off`)
        : use({ lens: id }, `${item.name} on`))
    else if (item.kind === 'rod') this.fish()
    else if (id === 'binoculars') this.raise('binoculars')
    else if (SWITCHED.includes(id)) {
      if (id === 'bicycle') return this.ride()
      const off = me.off.includes(id)
      void use(
        { off: off ? me.off.filter((each) => each !== id) : [...me.off, id] },
        `${item.name} ${off ? 'out' : 'away'}`,
      )
    }
  }

  /** Fit the next lens they own, or none after the last. */
  private nextLens() {
    const { me, guide } = this.context
    const lenses = ['', ...me.kit.filter((id) => guide.kit.get(id)?.kind === 'lens')]
    if (lenses.length < 2) return this.context.tell('You need a lens. The camera shop sells them')
    const lens = lenses[(lenses.indexOf(me.lens) + 1) % lenses.length] ?? ''
    play('put')
    void this.context.act('use', { lens }).then((done) => {
      if (done) this.context.tell(lens ? `${guide.kit.get(lens)?.name} on` : 'No lens')
    })
  }

  /** Get on a bicycle, or off it. */
  private ride() {
    const { context } = this
    const { kit, off } = context.me
    if (!kit.includes('bicycle'))
      return context.tell('You need a bicycle. The outdoor shop sells them')
    if (this.where.kind !== 'map')
      return context.tell(
        `You can’t cycle ${this.where.kind === 'sea' ? 'at sea' : `in the ${context.guide.towns.get(this.where.id)?.kind ?? 'town'}`}`,
      )
    play('put')
    const on = off.includes('bicycle')
    const next = on ? off.filter((id) => id !== 'bicycle') : [...off, 'bicycle']
    void context
      .act('use', { off: next })
      .then((done) => done && context.tell(`${on ? 'On' : 'Off'} your bicycle`))
  }

  /** Do what a key asks for, whether or not a camera's up. Says whether it did anything. */
  private act(action: string): boolean {
    const slot = /^slot(\d)$/.exec(action)?.[1]
    if (slot) this.useSlot(Number(slot) - 1)
    else if (action === 'camera' || action === 'binoculars') this.raise(action)
    else if (action === 'fish') this.fish()
    else if (action === 'bike') this.ride()
    else if (action === 'lens') this.nextLens()
    else return this.openScreen(action) || pressFor(action)
    return true
  }

  /** Raise a camera or binoculars, swap one for the other, or put away what's already up. */
  private raise(tool: Tool, held?: Held) {
    if (this.sheet.isOpen) return
    this.fishing?.stop()
    if (tool === 'binoculars' && !this.context.me.kit.includes('binoculars')) {
      this.context.tell('You need binoculars. The outdoor shop sells them')
      return
    }
    if (this.finder) return this.finder.stop(this.finder.tool === tool ? undefined : tool)
    this.held.clear()
    this.stick.drop()
    this.hud.classList.add('looking')
    this.finder = new Finder(tool, {
      context: this.context,
      surface: this.surface,
      view: this.view,
      field: this.field,
      scene: this.scene,
      me: this.me,
      toward: tool === 'camera' && !held ? this.target?.group : undefined,
      held,
      items: (now) => [...this.field.items(this.scene, now), ...this.stops()],
      moment: this.moment,
      taken: (answer) => {
        this.showPhoto(answer)
        if (answer.photo?.fish) this.kept = true
      },
      covered: () => this.sheet.isOpen,
      act: (action) => this.act(action),
      done: (next) => {
        this.finder = undefined
        this.hud.classList.remove('looking')
        this.drawBar()
        this.resumeWalking()
        // Another lens or camera, and they're still holding it
        if (next) this.raise(next, next === 'camera' ? held : undefined)
        if (held && next !== 'camera') this.letGo()
      },
    })
    this.drawBar()
    this.view.style.cursor = ''
  }

  private resumeWalking() {
    if (this.paused) return
    this.view.setAttribute('aria-label', 'You, walking')
    this.view.focus()
  }

  private fish() {
    if (this.fishing || this.sheet.isOpen) return
    if (!this.hasRod()) {
      this.context.tell('You need a rod. The outdoor shop sells them')
      return
    }
    const near = this.target?.spot
      ? { spot: this.target.spot, away: this.target.away }
      : this.field.nearest(this.me, isWater)
    if (!near || near.away > 200) {
      this.context.tell('Stand by the water where rings show, then fish')
      return
    }
    this.finder?.stop()
    this.held.clear()
    this.stick.drop()
    this.me.facing = facingOf(near.spot.x - this.me.x, near.spot.y - this.me.y)
    this.fishing = new Fishing(this.context, this.me, near.spot, (caught) => {
      this.fishing = undefined
      if (!caught) return
      this.holdUp(caught)
      if (!caught.last) return
      this.field.fishedOut(near.spot)
      this.context.log.add('That was the last fish here. There’ll be more in a couple of days')
    })
  }

  private kept = false
  /** Hold up what they've caught, and get the camera out. Who's taking the photo is best not asked. */
  private holdUp({ note, animal, cm, cast, at: [x, y] }: Answer<'land'>) {
    const { context, scene } = this
    const fish = context.guide.animals.get(animal)
    if (!fish) return
    const isNew = !context.me.best[animal]
    context.log.add(
      `Caught: ${fish.name}, ${cm.toLocaleString('en-GB')} cm.${isNew ? ' New to you!' : ''} Take its photo`,
      'found',
    )
    play('found')
    this.kept = false
    this.raise('camera', {
      caught: { note, animal: fish, cm, cast, at: [x, y] },
      at: { x, y },
      pose: poseOf(fish, cm, x, y),
      items: catchItems(
        scene,
        context.me.looks,
        { ...fish, cm },
        { x, y },
        isCold(scene, this.moment().day),
        context.drawings,
        context.guide.seas.get(this.where.id)?.boat,
      ),
    })
  }

  private letGo() {
    this.context.log.add(
      this.kept ? 'You let the fish go' : 'You let the fish go, without a photo of it',
    )
  }

  private hasRod = () =>
    this.context.me.kit.some((id) => this.context.guide.kit.get(id)?.kind === 'rod')

  /** A print of the photo just taken, for a few seconds. */
  private showPhoto(answer: Taken) {
    this.shownUntil = performance.now() + 5200
    const { log, guide } = this.context
    const film = answer.film
    const lines = (...words: string[]) =>
      this.shown.replaceChildren(...words.map((textContent) => el('p', { textContent })))
    if (film) {
      const caught = 'caught' in answer ? (answer.caught ?? 0) : 0
      const words = caught
        ? 'You’ll see it once the roll’s developed.'
        : 'Nothing in that one, you suspect.'
      lines(`Click. ${words} ${answer.left} left.`)
      log.add(`Photo taken on film. ${answer.left} left`, 'photo')
    } else if (!answer.photo) {
      const same = 'again' in answer && answer.again === 'same'
      lines(
        same
          ? 'You have this one already, and at least as good. Find another, or a different group.'
          : 'No animals in that one. Get closer, or zoom in.',
      )
      log.add(
        same ? 'Photo taken, but you have a better one' : 'Photo taken, with no animals in it',
        'photo',
      )
    } else {
      const { photo, isNew } = answer
      const better = 'again' in answer && answer.again === 'better'
      const nameAt = (id: string) => guide.animals.get(id)?.name ?? ''
      const starred = (n: number) => `${'★'.repeat(n)}${'☆'.repeat(3 - n)}`
      this.shown.replaceChildren(
        keyed(
          el(
            'button',
            {
              type: 'button',
              onclick: () => {
                this.held.clear()
                this.panels.openPageOf(photo)
              },
            },
            this.panels.print(photo, 560),
          ),
          'photo',
        ),
        ...photo.seen.map(({ id, stars }) =>
          el(
            'p',
            {},
            el('strong', { textContent: nameAt(id) }),
            photo.fish ? ` ${photo.fish.cm.toLocaleString('en-GB')} cm ` : ' ',
            `${starred(stars)} `,
            isNew?.includes(id) && el('span', { className: 'tag', textContent: 'New!' }),
          ),
        ),
        ...(better
          ? [el('p', { textContent: 'Better than before, so it takes that one’s place.' })]
          : []),
      )
      const inIt = photo.seen.map(({ id, many, stars }) => {
        const animal = guide.animals.get(id)
        const name = animal ? nameOf(animal, photo.fish ? 1 : many) : ''
        return `${name}${photo.fish ? `, ${photo.fish.cm.toLocaleString('en-GB')} cm` : ''} ${starred(stars)}${isNew?.includes(id) ? ' New!' : ''}`
      })
      log.add(`${photo.fish ? 'Caught' : 'Photo taken'}: ${inIt.join('. ')}`, 'photo')
    }
  }

  /** Everything here that someone can use, whether or not it's in reach. */
  private targets(): Target[] {
    const { me, land, where, field, context } = this
    const away = (x: number, y: number) => Math.hypot(x - me.x, y - me.y)
    const list: Target[] = []
    const add = (thing: { x: number; y: number }, name: string, size: number, rest: Use) => {
      const [left, up, right] = TOWN_REACH[name] ?? [90, 162, 90, 4]
      const { x, y } = thing
      const box: Box = [x - left * size, y - up * size, x + right * size, y]
      const lit = (item: Item) => item.x === x && item.y === y && item.key.startsWith(name)
      list.push({ away: away(x, y), box, lit, ...rest })
    }
    if (where.kind === 'town')
      for (const thing of land.things) {
        const size = thing.scale / 100
        const door = land.doors?.find(
          ({ id, x }) => id === thing.kind && Math.abs(x - thing.x) < 200,
        )
        if (door)
          add(thing, thing.kind, size, {
            away: away(door.x, door.y),
            reach: 46,
            rank: 0,
            note: 'Push up into the door to go in',
            act: () => this.goIn(door.id),
          })
        else if (thing.kind === 'board')
          add(thing, 'board', size, {
            reach: 80,
            rank: 1,
            words: 'Look at today’s jobs',
            act: () => this.panels.openJobs(),
          })
        else if (thing.kind === 'busstop')
          add(thing, 'busstop', size, {
            reach: 90,
            rank: 1,
            words: 'Take the bus',
            act: () => this.panels.openBus(),
          })
        else if (BUILDINGS[thing.kind]?.high) {
          const { landmark = 'this place' } = context.guide.towns.get(where.id) ?? {}
          add(thing, thing.kind, size, {
            reach: landmarkSize(thing)[1] + 110,
            rank: 5,
            words: `Read about ${landmark}`,
            act: () => this.panels.openLandmark(),
          })
        }
      }
    const [stop] = this.stops()
    if (stop) {
      const [town] = context.guide.townsOn(where.id)
      add(stop, 'busstop', stop.scale, {
        away: away(stop.x, stop.y + 8),
        reach: 95,
        rank: 1,
        words: town ? `Go into ${town.name}` : 'Take the bus',
        act: () => (town ? void this.go(town.id, 'walk') : this.panels.openBus()),
      })
    }
    for (const group of field.groups) {
      if (group.fled) continue
      const boxes = group.members.map((each) => boxAt(each, group.animal.colours))
      const edge = (i: number, pick: (...all: number[]) => number) =>
        pick(...boxes.map((box) => box[i] ?? 0))
      list.push({
        away: group.away,
        box: [edge(0, Math.min), edge(1, Math.min), edge(2, Math.max), edge(3, Math.max)],
        boxes,
        reach: Math.max(420, sightOf(group.animal.cm, group.spot.kind) + 60),
        rank: 2,
        words: 'Raise your camera',
        lit: (item) => item.group === group,
        group,
        act: () => this.raise('camera'),
      })
    }
    const song = field.nearest(me, isSong)
    if (song && context.me.kit.includes('binoculars')) {
      const [nx, ny] = field.badgeAt(song.spot, performance.now())
      list.push({
        away: song.away,
        // The badge over it can be pressed too
        box: [nx - 22, ny - 22, nx + 22, ny + 22],
        reach: NEAR,
        rank: 3,
        words: 'Look for the bird',
        act: () => this.raise('binoculars'),
      })
    }
    if (this.hasRod())
      for (const spot of field.spots) {
        const { x, y, kind } = spot
        if (!isWater(kind) || !field.isLive(spot)) continue
        list.push({
          away: away(x, y),
          box: [x - 34, y - 70, x + 34, y + 20],
          reach: 170,
          rank: 4,
          words: 'Fish here',
          spot,
          act: () => this.fish(),
        })
      }
    return list
  }

  /** Whatever's under a point on the screen. Small things win over what's behind them. */
  private under(point: Point | undefined, targets: Target[]): Target | undefined {
    if (!point) return
    const { x, y, zoom } = this.frame()
    const [px, py] = [x + point[0] / zoom, y + point[1] / zoom]
    const size = ({ box }: Target) => (box[2] - box[0]) * (box[3] - box[1])
    return targets
      .filter(({ box, boxes = [box] }) =>
        boxes.some(
          ([left, top, right, bottom]) =>
            px > left - 6 && px < right + 6 && py > top - 6 && py < bottom + 6,
        ),
      )
      .sort((a, b) => size(a) - size(b))[0]
  }

  /** Work out what a key press would use: what they're pointing at if it's in reach, or the nearest. */
  private look() {
    const { fishing } = this
    if (fishing) {
      this.over = undefined
      this.target = {
        away: 0,
        reach: 1,
        rank: 0,
        box: [NaN, NaN, NaN, NaN],
        note: fishing.words,
        act: () => {},
      }
      return
    }
    const targets = this.targets()
    this.over = this.under(this.mouse, targets)
    const reached = targets.filter(({ away, reach }) => away < reach)
    this.target =
      this.over && reached.includes(this.over)
        ? this.over
        : reached.sort((a, b) => a.rank - b.rank || a.away - b.away)[0]
    const cursor = this.over && reached.includes(this.over) ? 'pointer' : ''
    if (this.view.style.cursor !== cursor) this.view.style.cursor = cursor
  }

  /** What to say when there's nothing in reach to use */
  private hint(): string {
    const { me, land, field } = this
    const way = land.ways.find(
      (each) => Math.hypot(each.x + 0.5 - me.x / TILE, each.y + 0.5 - me.y / TILE) < 2.5,
    )
    if (way && this.locked(way.to)) return this.locked(way.to)
    return field.lacking(me)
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
    // They wait somewhere dry, and an hour here is a minute to them
    this.wet = wetAfter(this.wet, hours * 60, { rain: 0, dry: { rain: true, water: true } })
    this.context.log.add(`You waited. It’s about ${Math.round(now.hour) % 24} o’clock`)
    if (answer.signs) this.field.show(answer.signs)
  }

  // Hands

  private listen() {
    const { canvas } = this.surface
    const signal = this.hands.signal
    const busy = () => this.paused || this.finder
    window.addEventListener(
      'keydown',
      (event) => {
        if (busy() || this.sheet.isOpen || event.defaultPrevented) return
        const on = event.target as HTMLElement
        if (on.closest?.('input, select')) return
        const press = event.key === 'Enter' || event.key === ' '
        if (press && on.closest?.('button')) return
        const action = actionFor(event)
        if (MOVES[action]) {
          if (event.repeat) return event.preventDefault()
          // Walking off puts the rod away, and so does the key for the menu
          this.fishing?.stop()
          this.held.set(event.code, action)
          if (action === 'up') this.pushIn()
        } else if (event.repeat) return
        else if (action === 'menu' && this.fishing) this.fishing.stop()
        else if (action === 'menu' && this.small.classList.contains('big')) this.spread(false)
        else if (action === 'use') this.use()
        else if (!this.act(action)) return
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
    this.stick = new Stick(
      canvas,
      {
        busy,
        // Walking off puts the rod away
        began: () => {
          this.fishing?.stop()
          this.unfold(false)
        },
        pressed: (event) => {
          const target = this.under(at(event), this.targets())
          if (target && target.away < target.reach) this.press(target)
        },
      },
      signal,
    )
    this.hud.append(this.stick.view)
    canvas.addEventListener(
      'pointermove',
      (event) => {
        if (event.pointerType === 'mouse') this.mouse = at(event)
      },
      { signal },
    )
    canvas.addEventListener('pointerleave', () => (this.mouse = undefined), { signal })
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
    else this.press()
  }

  /** What someone pressing now has read. An animal can turn up just as they reach for the button. */
  private meant(): Target | undefined {
    const { target, before, since } = this.offer
    return before && performance.now() - since < READING ? before : target
  }

  private press(target = this.meant()) {
    this.pressed = undefined
    if (!target || this.fishing) return
    this.target = target
    target.act()
  }

  private goIn(id: string) {
    this.held.clear()
    this.stick.drop()
    this.pushed = 0
    // They'll be facing the street when they come out
    this.me.facing = 'S'
    this.me.stride = 0
    this.panels.enter(id)
  }

  private uses = (id: string) =>
    this.context.me.kit.includes(id) && !this.context.me.off.includes(id)

  private get cycling() {
    // They get off to push it through anything
    return this.where.kind === 'map' && !this.amid && this.uses('bicycle')
  }

  /** Notice what they're standing in, and get wetter or drier. */
  private soak(seconds: number) {
    const { me, land, context } = this
    const before = this.amid
    this.amid = underfoot(land, me.x, me.y)
    const dry = keepsOff(context.me.looks)
    if (this.amid !== before) {
      if (this.amid === 'water')
        this.tellWading(
          dry.water
            ? 'You’re wading. Your waders keep the water out'
            : 'You’re wading. It’s slow, and you’re getting wet',
        )
      else if (before === 'water') this.tellWading('You’re out of the water')
    }
    this.wet = wetAfter(this.wet, seconds, { under: this.amid, rain: this.weather().rain, dry })
    const level = levelOf(this.wet, this.wetness)
    if (level === this.wetness) return
    context.log.add(wetWords(level, this.wetness), 'state', { about: 'wet' })
    this.wetness = level
  }

  private tellWading(words: string) {
    if (words === this.waded) return
    this.waded = words
    this.context.log.add(words, 'state', { about: 'wade' })
  }

  private move(seconds: number) {
    const { me, land, cycling, amid: under } = this
    const actions = [...this.held.values()]
    const { push } = this.stick
    const pace = paceOf(under, this.wet, keepsOff(this.context.me.looks))
    const left = (this.where.kind === 'sea' ? SAIL : (cycling ? CYCLE : WALK) * pace) * seconds
    let [dx, dy] = push ? [push.x, push.y] : [0, 0]
    for (const action of push ? [] : new Set(actions)) {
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
    const gone = Math.hypot(me.x - before.x, me.y - before.y)
    this.speed = gone / Math.max(0.001, seconds)
    if (gone > 0.05) me.stride += gone
    else me.stride = 0
    if (under === 'water' && left && (dx || dy) && gone < left * 0.1) this.tellWading(TOO_DEEP)
    if (this.where.kind === 'sea') return
    this.strode += gone
    if (this.strode > (cycling ? 150 : under ? 36 : 54)) {
      this.strode = 0
      play(cycling ? 'pedal' : under ? SOUNDS[under] : 'step')
    }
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
    return {
      x: follow(this.me.x, wide, long),
      y: follow(this.me.y - 30, tall, long),
      wide,
      tall,
      zoom,
    }
  }

  /** Measure the panels over the map. That's slow, so it's only when one changes size. */
  private measure() {
    const { left, top } = this.surface.canvas.getBoundingClientRect()
    for (const panel of this.covers) {
      const boxes = panel.parts.map((part) => part.getBoundingClientRect())
      panel.boxes = boxes
        .filter(({ width, height }) => width && height)
        .map((box) => [box.left - left, box.top - top, box.right - left, box.bottom - top])
    }
  }

  /** Fade any panel that they're behind or right beside, so they can see what's round them. */
  private uncover({ x, y, zoom }: ReturnType<Game['frame']>) {
    const [mx, my] = [(this.me.x - x) * zoom, (this.me.y - y) * zoom]
    const [side, high] = [CLEAR + 20 * zoom, CLEAR + 70 * zoom]
    for (const panel of this.covers) {
      const faint = panel.boxes.some(
        ([left, top, right, bottom]) =>
          mx > left - side && mx < right + side && my > top - CLEAR && my < bottom + high,
      )
      if (faint === panel.faint) continue
      panel.faint = faint
      for (const each of panel.fades) each.classList.toggle('faint', faint)
    }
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
        thing: { kind: 'busstop', x: x + 76, y: y - 18, scale: 62 },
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
    const cold = isCold(this.scene, moment.day)
    if (this.cycling) {
      const ride = me.stride ? 1 + (Math.floor(me.stride / PEDAL) % TURNS) : 0
      return personItem(looks, me.x, me.y, me.facing, { ride, cold })
    }
    const step = me.stride ? 1 + (Math.floor(me.stride / 26) % 4) : 0
    const hop = me.stride && !isCalm() ? Math.abs(Math.sin((me.stride / 52) * Math.PI)) * 3 : 0
    const item = personItem(looks, me.x, me.y, me.facing, { step, cold })
    return inWater(this.land, { ...item, up: hop })
  }

  /** Whether to draw now. Nothing moves behind a panel, and wind and rain need fewer pictures than walking. */
  private due = (now: number): boolean => {
    const { sheet, finder, fishing, field } = this
    this.pace.frame(now)
    const waiting = this.waiting && this.waiting.to > this.waiting.from
    if (sheet.isOpen && this.behind && !waiting) {
      if (!finder && now - this.heard > 250) {
        this.heard = now
        this.tell()
      }
      return false
    }
    if (
      this.stick.push ||
      this.held.size ||
      waiting ||
      fishing ||
      finder?.moving ||
      field.groups.some(({ fled }) => fled)
    )
      this.stirred = now
    const { busy, quiet } = quality()
    const stirring = now - this.stirred < 300
    const gap = now - this.drawn
    if (gap < every(stirring ? busy : quiet)) return false
    this.drawn = now
    this.pace.draws()
    if (!stirring || sheet.isOpen) this.smooth = false
    // The first picture after standing still comes late anyway
    else if (!this.smooth) this.smooth = true
    else if (this.pace.isStruggling(gap, busy) && turnDown())
      this.context.log.add(
        `Graphics turned down to ${quality().name}, to keep up. Settings can change it back`,
      )
    return true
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
    if (this.finder || this.sheet.isOpen) this.stick.drop()
    if (!this.sheet.isOpen && !this.going) this.soak(seconds)
    if (!still) this.move(seconds)
    else this.speed = 0
    // Animals hold still while a panel's open, so nobody loses one to a menu
    if (!this.sheet.isOpen) this.field.step(seconds, this.me, this.speed)
    if (!this.sheet.isOpen) this.fishing?.step(now)
    if (this.shownUntil && now > this.shownUntil) {
      this.shownUntil = 0
      this.shown.replaceChildren()
    }
    this.behind = this.sheet.isOpen
    if (this.finder) this.finder.draw()
    else this.drawWalk(now)
    this.surface.redraw()
  }

  private drawWalk(now: number) {
    const moment = this.moment()
    if (this.scene.dress(moment.day)) this.drawSmall()
    const { surface, scene, field, me } = this
    const { context, canvas } = surface
    this.look()
    const { target, over } = this
    const busy = this.fishing || this.sheet.isOpen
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
        still: isCalm(),
        live: true,
        beyond: true,
        shakes: field.shakes(now),
        quality: quality(),
        under: () => {
          field.drawFlat(context, scene, now)
          drawWading(context, scene, me, isCalm() ? 0 : me.stride + now / 90)
          if (!busy && target?.spot) lightWater(context, target.spot, 'bright')
          if (!busy && over?.spot && over !== target) lightWater(context, over.spot, 'faint')
        },
        glow: (item) =>
          busy
            ? undefined
            : target?.lit?.(item)
              ? 'bright'
              : over?.lit?.(item)
                ? 'faint'
                : undefined,
      },
    )
    field.drawOver(context, frame, now, me)
    field.drawWind(context, frame, now)
    this.fishing?.draw(context, now, me.facing.includes('W'))
    context.restore()
    this.drawNames(frame)
    this.drawHint(frame)
    this.uncover(frame)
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
    const famous = land.things.find(({ kind }) => BUILDINGS[kind]?.high)
    const landmark = context.guide.towns.get(where.id)?.landmark
    if (famous && landmark) label(landmark, famous.x, famous.y - landmarkSize(famous)[0] * 0.55)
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

  /** What could be heard from far away, here and now */
  private callers(near?: string): Caller[] {
    const { where, scene } = this
    const { guide } = this.context
    const moment = this.moment()
    return callers(guide.animalsIn(guide.placeOf(where.id)), where, {
      when: whenAt(moment, where.at),
      day: moment.day,
      season: scene.season,
      near,
    })
  }

  /** Keep the words on screen right, touching the page only when they change. */
  private tell() {
    const set = (element: HTMLElement, text: string) => {
      if (element.textContent !== text) element.textContent = text
    }
    set(this.clock, this.time())
    const weather = this.weather()
    const [wind, sky] = weatherWords(weather)
    set(this.sky, `${wind}, ${sky}`)
    this.tellWeather(wind, sky)
    const { me, land } = this
    const { target } = this
    set(this.note, target ? (target.note ?? '') : this.hint())
    if (target?.words !== this.offer.target?.words)
      this.offer = {
        before: target?.words ? this.offer.target : undefined,
        since: performance.now(),
      }
    this.offer.target = target?.words ? target : undefined
    set(this.offered, target?.words ?? '')
    set(this.key, keyFor('use'))
    if (this.prompt.hidden !== !target?.words) this.prompt.hidden = !target?.words
    this.marker.style.left = `${(me.x / TILE / land.size) * 100}%`
    this.marker.style.top = `${(me.y / TILE / land.size) * 100}%`
    const night = lightAt(this.moment(), this.where.at[1]).height < -6
    const bird = this.field.nearest(me, isSong)
    const singer = bird && bird.away < 900 ? this.field.singerAt(bird.spot) : undefined
    around({
      sea: this.where.kind === 'sea',
      night,
      wind: weather.strong,
      rain: weather.rain,
      flash: flashAt(weather),
      heat: weather.heat,
      home: this.context.guide.seas.get(this.where.id)?.town ?? this.where.id,
      biome: this.where.biome,
      callers: () => this.callers(singer?.id),
      song:
        bird && singer
          ? {
              i: bird.spot.i,
              animal: singer,
              near: 1 - bird.away / 900,
              // A bit quieter until they can look for it
              loud: this.context.me.kit.includes('binoculars') ? 1 : 0.65,
              side: Math.max(-0.9, Math.min(0.9, (bird.spot.x - me.x) / 450)),
            }
          : undefined,
    })
    this.showWind()
  }

  /** Write a change in the weather in the log, once it's settled in */
  private tellWeather(wind: string, sky: string) {
    const { told } = this
    const now = performance.now()
    if (!told.sky) this.told = { sky, wind, since: 0 }
    const gale = /ale$/.test(wind)
    const kind = (words: string) => words.replace(/^(light|heavy) /, '')
    const turned = kind(sky) !== kind(told.sky)
    const blew = gale !== /ale$/.test(told.wind)
    if (!turned && !blew) told.since = 0
    else if (!told.since) told.since = now
    else if (now - told.since > 4000) {
      if (blew)
        this.context.log.add(gale ? 'It’s blowing a gale' : 'The gale has died down', 'sense')
      if (turned) this.context.log.add(CHANGES[kind(sky)] ?? '', 'sense')
      this.told = { sky, wind, since: 0 }
    }
  }

  /** Which way the wind blows, coloured by what it means for the nearest animal */
  private showWind() {
    const { field, me, wind, where } = this
    const [x, y] = this.weather().way
    const arrow = wind.querySelector('.arrow') as SVGElement
    // A vane points into the wind, and winds are named for where they come from
    // In whole degrees, so that the page isn't painted again for every breath
    arrow.style.rotate = `${Math.round((Math.atan2(-y, -x) * 180) / Math.PI)}deg`
    const from = wayOf(-x, -y)
    if (from !== this.windFrom) {
      wind.setAttribute('aria-label', `Wind from the ${from}`)
      // Out at sea nothing can smell them
      if (where.kind !== 'sea')
        this.context.log.add(
          this.windFrom ? `The wind has turned. It’s from the ${from}` : `Wind from the ${from}`,
          'sense',
        )
      this.windFrom = from
    }
    const near = field.groups
      .filter(({ fled, away }) => !fled && away < 600)
      .sort((a, b) => a.away - b.away)[0]
    const down = near && field.downwind(near.spot, me)
    wind.classList.toggle('good', down !== undefined && down < -0.3)
    wind.classList.toggle('bad', down !== undefined && down > 0.3)
  }
}

/** The same glow as `Scene` puts round things, for somewhere to fish */
function lightWater(context: CanvasRenderingContext2D, { x, y }: Spot, glow: 'faint' | 'bright') {
  context.save()
  context.globalAlpha = glow === 'bright' ? 1 : 0.6
  context.strokeStyle = '#ffe9a3'
  context.shadowColor = '#ffe9a3'
  context.shadowBlur = 14
  context.lineWidth = glow === 'bright' ? 4 : 2.5
  context.beginPath()
  context.ellipse(x, y, 36, 18, 0, 0, 7)
  context.stroke()
  context.restore()
}
