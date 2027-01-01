import { frameFor, isCloseUp, widthAt, zoomOf } from '../play/camera.ts'
import { awayFrom, middleOf, type Pose } from '../play/catch.ts'
import { boxAt } from '../play/meet.ts'
import type { Landed } from '../play/nature.ts'
import { CLEAR, shownOf, sizeIn } from '../play/score.ts'
import type { Caught } from '../play/shoot.ts'
import { isSong } from '../play/spots.ts'
import type { Moment } from '../world/clock.ts'
import type { Surface } from './canvas.ts'
import type { Context } from './context.ts'
import { button, el, tile } from './dom.ts'
import type { Field, Group } from './field.ts'
import { listenForHands, type Move, wheelTimes } from './gestures.ts'
import type { Answer } from './home.ts'
import { type IconName, icon, thingIcon } from './icons.ts'
import { FAINT, warm } from './photo.ts'
import { quality } from './quality.ts'
import type { Item, Scene } from './scene.ts'
import { actionFor, isCalm, keyFor } from './settings.ts'
import { play } from './sound.ts'

const AIMS: Record<string, [number, number]> = {
  left: [-1, 0],
  right: [1, 0],
  up: [0, -1],
  down: [0, 1],
}
/** Binoculars show this much, however far away it is */
const BINOCULARS = 300

/** What came of pressing the shutter */
export type Taken = Answer<'photo'>
export type Tool = 'camera' | 'binoculars'
/** A fish they're holding up, which is all the camera's for until it's put away */
export type Held = {
  caught: Caught & { note: Landed }
  pose: Pose
  items: Item[]
  at: { x: number; y: number }
}
/** Which way up they had the camera last */
let portrait = false
type Setting = {
  context: Context
  surface: Surface
  view: HTMLElement
  field: Field
  scene: Scene
  me: { x: number; y: number }
  /** The animals to point at first, if someone chose */
  toward: Group | undefined
  held: Held | undefined
  /** Everyone and everything standing up, apart from the player */
  items: (now: number) => Item[]
  moment: () => Moment
  taken: (answer: Taken) => void
  /** Whether a panel's open on top, so the keys are for that */
  covered: () => boolean
  /** Do anything a key can do that isn't aiming, zooming or taking a photo. Says whether it did */
  act: (action: string) => boolean
  /** Called when it's put away, or swapped for the other one */
  done: (next?: Tool) => void
}

/** What someone sees through a camera or binoculars: a black screen with a round view in it. */
export class Finder {
  private readonly to: Setting
  readonly tool: Tool
  /** The camera and lens it went up with */
  private readonly fitted: string
  private readonly hands = new AbortController()
  /** Which way each key that's down aims */
  private readonly held = new Map<string, string>()
  private readonly bar: HTMLElement
  private readonly words = el('p', { className: 'found' })
  private readonly zoomer = el('input', {
    type: 'range',
    min: '0',
    max: '100',
    // Whole steps would stutter under a pinch
    step: 'any',
    value: '0',
  })
  private aim: { x: number; y: number }
  /** How far off the subject was when the camera went up. It stays the same until it's down. */
  private readonly away: number
  private readonly range: [number, number]
  private flash = 0
  private busy = false
  private steady = 0

  constructor(tool: Tool, to: Setting) {
    this.tool = tool
    this.to = to
    const { me, field, context } = to
    const { camera, lens } = context.me
    this.fitted = `${camera} ${lens}`
    this.range = zoomOf(context.guide.kit, camera, lens)

    const subject = this.nearest()
    const song = field.nearest(me, isSong)
    if (tool === 'camera') {
      const [first] = subject?.members ?? []
      const { held } = to
      const box = first && subject ? boxAt(first, subject.animal.colours) : undefined
      this.aim = held ? middleOf(held.pose.all) : box ? middleOf(box) : { x: me.x, y: me.y - 60 }
      this.away = held ? awayFrom(held.pose) : subject ? Math.min(700, subject.away) : 160
      // Halfway, because finding the right zoom is up to them
      this.zoomer.value = '50'
    } else {
      // Towards the song, but not right at it: finding the bird is the game
      this.aim =
        song && song.away < 460
          ? { x: song.spot.x + (song.spot.x > me.x ? -130 : 130), y: song.spot.y - 10 }
          : { x: me.x, y: me.y - 120 }
      this.away = 0
    }

    const keyed = (name: string, action: string, picture: Node, act: () => void) =>
      tile(name, keyFor(action), picture, act)
    const drawn = (name: IconName) => icon(name)
    const other: Tool = tool === 'camera' ? 'binoculars' : 'camera'
    const canSwap = !to.held && (other === 'camera' || context.me.kit.includes('binoculars'))
    this.zoomer.setAttribute('aria-label', 'Zoom')
    const { canZoom } = this
    const lenses = context.guide.world.kit.filter(
      ({ kind, id }) => kind === 'lens' && context.me.kit.includes(id),
    )
    this.bar = el(
      'div',
      { className: 'finder' },
      this.words,
      el(
        'div',
        { className: 'finder-bar' },
        el(
          'div',
          { className: 'tiles' },
          keyed('Put away', 'menu', drawn('close'), () => this.stop()),
          canSwap &&
            keyed(other === 'camera' ? 'Camera' : 'Binoculars', other, drawn(other), () =>
              this.stop(other),
            ),
          tool === 'camera' && keyed('Turn', 'turn', drawn('turn'), () => this.turn()),
        ),
        tool === 'camera' &&
          keyed(
            'Take photo',
            'shutter',
            el('span', { className: 'shutter' }),
            () => void this.shoot(),
          ),
        canZoom &&
          el(
            'div',
            { className: 'tiles zoomer' },
            keyed('Zoom out', 'wider', drawn('minus'), () => this.zoomBy(-8)),
            this.zoomer,
            keyed('Zoom in', 'closer', drawn('plus'), () => this.zoomBy(8)),
          ),
        tool === 'camera' &&
          lenses.length > 0 &&
          el(
            'div',
            { className: 'tiles lenses', role: 'group', ariaLabel: 'Lenses' },
            el('kbd', { className: 'cap', textContent: keyFor('lens'), ariaHidden: 'true' }),
            ...[{ id: '', name: 'No lens' }, ...lenses].map(({ id, name }) => {
              const choose = button('', () => void context.act('use', { lens: id }), 'hud-tile')
              choose.title = name
              choose.setAttribute('aria-label', name)
              choose.append(id ? thingIcon(id) : 'No lens')
              choose.setAttribute('aria-pressed', String(id === lens))
              return choose
            }),
          ),
      ),
    )
    to.view.after(this.bar)
    to.view.setAttribute(
      'aria-label',
      tool === 'camera'
        ? `Looking through your camera. The walking keys aim, and ${keyFor('menu')} puts it down`
        : `Looking through your binoculars. The walking keys aim, and ${keyFor('menu')} puts them down`,
    )
    this.listen()
    to.view.focus()
  }

  private nearest(): Group | undefined {
    const { toward, field } = this.to
    if (toward && !toward.fled) return toward
    return field.groups
      .filter(({ fled, away }) => !fled && away < 760)
      .sort((a, b) => a.away - b.away)[0]
  }

  private turn() {
    portrait = !portrait
    this.to.context.say(portrait ? 'Portrait' : 'Landscape')
  }

  stop(next?: Tool) {
    this.hands.abort()
    this.bar.remove()
    this.to.done(next)
  }

  // Hands

  private listen() {
    const { canvas } = this.to.surface
    const signal = this.hands.signal
    window.addEventListener(
      'keydown',
      (event) => {
        const { key, code, target } = event
        if (this.to.covered() || event.defaultPrevented) return
        // A button with the focus takes Space and Enter for itself
        const press = key === ' ' || key === 'Enter'
        if (press && (target as HTMLElement).closest?.('button')) return
        if ((target as HTMLElement).closest?.('input') && code.startsWith('Arrow')) return
        const action = actionFor(event)
        if (action === 'menu') this.stop()
        else if (action === 'shutter' || action === 'use') void this.shoot()
        else if (action === 'closer') this.zoomBy(8)
        else if (action === 'wider') this.zoomBy(-8)
        else if (action === 'turn') this.turn()
        else if (AIMS[action]) this.held.set(code, action)
        else if (!event.repeat && !this.to.act(action)) return
        event.preventDefault()
        event.stopImmediatePropagation()
      },
      { signal, capture: true },
    )
    window.addEventListener('keyup', ({ code }) => this.held.delete(code), { signal })
    window.addEventListener('blur', () => this.held.clear(), { signal })
    // After a press on a button or the zoom, keys go back to the camera
    window.addEventListener(
      'pointerup',
      () => {
        if (this.bar.contains(document.activeElement)) this.to.view.focus()
      },
      { signal },
    )
    listenForHands(canvas, { move: (move) => this.follow(move) }, signal)
    canvas.addEventListener(
      'wheel',
      (event) => {
        event.preventDefault()
        if (event.ctrlKey) this.zoomTimes(wheelTimes(event))
        else this.zoomBy(-event.deltaY * 0.06)
      },
      { passive: false, signal },
    )
  }

  private zoomBy(by: number) {
    this.zoomer.value = String(Number(this.zoomer.value) + by)
  }

  private get canZoom() {
    return this.tool === 'camera' && this.range[1] > this.range[0]
  }

  private zoomTimes(times: number) {
    const [short, long] = this.range
    if (this.canZoom) this.zoomBy((100 * Math.log(times)) / Math.log(long / short))
  }

  /** Whatever's under their fingers stays there, as they drag it and as they pinch. */
  private follow({ dx, dy, times, at }: Move) {
    const [x, y] = [at[0] - this.middle[0], at[1] - this.middle[1]]
    const before = this.scale()
    this.zoomTimes(times)
    const after = this.scale()
    this.point((x - dx) / before - x / after, (y - dy) / before - y / after)
  }

  private point(dx: number, dy: number) {
    const { me } = this.to
    const far = this.tool === 'camera' ? 700 : 520
    this.aim.x = Math.max(me.x - far, Math.min(me.x + far, this.aim.x + dx))
    this.aim.y = Math.max(me.y - far, Math.min(me.y + far, this.aim.y + dy))
  }

  /** How much of the bottom of the screen the controls and slots take */
  private get low() {
    return this.to.surface.height - this.bar.offsetTop + 8
  }

  private get mm() {
    const [short, long] = this.range
    // Even steps feel even when each is a share of the last
    return short * (long / short) ** (Number(this.zoomer.value) / 100)
  }

  /** How much the longer side of the photo would show */
  private get wide() {
    return this.tool === 'binoculars'
      ? BINOCULARS
      : widthAt(this.away, this.mm, isCloseUp(this.to.context.me.lens))
  }

  private get frame() {
    return { ...this.aim, ...frameFor(this.wide, portrait) }
  }

  private radius() {
    const { width, height } = this.to.surface
    return this.tool === 'camera'
      ? Math.max(90, Math.min(width / 2 - 14, (height - this.low) / 2 - 10))
      : Math.max(80, Math.min(width / 3.4, (height - this.low) / 2 - 10))
  }
  /** The middle of the view, on the screen */
  private get middle(): [number, number] {
    return [this.to.surface.width / 2, (this.to.surface.height - this.low) / 2]
  }
  /** Pixels for each unit of the map */
  private scale() {
    return (this.radius() * 2 * 0.735) / this.wide
  }

  // Taking a photo

  private async shoot() {
    if (this.tool !== 'camera' || this.busy) return
    const { context, me, field, taken, held } = this.to
    this.busy = true
    this.flash = performance.now()
    play('shutter')
    const near = field
      .subjects()
      .filter(({ members }) =>
        members.some(
          (each) => Math.hypot(each.x - this.aim.x, each.y - this.aim.y) < this.wide + 80,
        ),
      )
    const answer = await context.act('photo', {
      x: me.x,
      y: me.y,
      away: this.away,
      mm: this.mm,
      cx: this.aim.x,
      cy: this.aim.y,
      portrait,
      ...(held ? { catch: held.caught.note } : { notes: near.slice(0, 8).map(({ note }) => note) }),
    })
    if (answer) taken(answer)
    // The rules won't take two in a second
    setTimeout(() => (this.busy = false), 950)
  }

  // Drawing

  private last = performance.now()
  private seen = ''

  /** Whether the view has moved since it was last asked, or the shutter's closing */
  get moving(): boolean {
    const now = `${this.aim.x},${this.aim.y},${this.zoomer.value},${portrait}`
    const moved = now !== this.seen
    this.seen = now
    return moved || this.held.size > 0 || performance.now() - this.flash < 300
  }

  draw() {
    const { surface, scene, field, items, moment, context, covered, held, me } = this.to
    const { camera, lens } = context.me
    // With another camera or lens it all looks different, so raise it again
    if (this.tool === 'camera' && this.fitted !== `${camera} ${lens}` && !covered())
      return this.stop('camera')
    const { context: brush, canvas, width, height } = surface
    const now = performance.now()
    const seconds = Math.min(0.05, (now - this.last) / 1000)
    this.last = now
    for (const action of this.held.values()) {
      const [dx, dy] = AIMS[action] ?? [0, 0]
      const step = this.wide * 0.7 * seconds
      this.point(dx * step, dy * step)
    }
    const sharp = canvas.width / width
    const scale = this.scale()
    const dots = scale * sharp
    const r = this.radius()
    const [cx, cy] = this.middle

    brush.save()
    brush.fillStyle = '#0a0b0c'
    brush.fillRect(0, 0, width, height)
    brush.beginPath()
    if (this.tool === 'camera') brush.arc(cx, cy, r, 0, 7)
    else {
      brush.arc(cx - r * 0.62, cy, r, 0, 7)
      brush.arc(cx + r * 0.62, cy, r, 0, 7)
    }
    brush.clip()
    const wide = this.tool === 'camera' ? r : r * 1.62
    const view = {
      x: this.aim.x - wide / scale,
      y: this.aim.y - r / scale,
      wide: (wide * 2) / scale,
      tall: (r * 2) / scale,
    }
    brush.fillStyle = scene.palette.g3 ?? '#588a45'
    brush.fillRect(0, 0, width, height)
    brush.setTransform(
      dots,
      0,
      0,
      dots,
      (cx - wide) * sharp - view.x * dots,
      (cy - r) * sharp - view.y * dots,
    )
    scene.draw(brush, view, dots, moment(), [...items(now), ...(held?.items ?? [])], {
      ...(held ? { clear: held.at } : { me }),
      faint: FAINT,
      still: isCalm(),
      live: true,
      shakes: field.shakes(now),
      quality: quality(),
      under: () => field.drawFlat(brush, scene, now),
    })
    if (this.tool === 'binoculars') field.drawOver(brush, view, now, me, true)
    brush.setTransform(sharp, 0, 0, sharp, 0, 0)

    if (this.tool === 'camera') this.drawFrame(brush, cx, cy, r, now)
    else this.look(brush, cx, cy, seconds)
    brush.restore()
    this.tell()
  }

  /** What each camera shows on top of the view */
  private drawFrame(c: CanvasRenderingContext2D, cx: number, cy: number, r: number, now: number) {
    const { camera } = this.to.context.me
    const { w, h } = frameFor(r * 0.735, portrait)
    const [l, t, right, b] = [cx - w, cy - h, cx + w, cy + h]
    if (camera === 'film-camera') warm(c, c.canvas.width, c.canvas.height)
    // Outside the photo is a little darker
    c.fillStyle = 'rgb(0 0 0 / 0.38)'
    c.beginPath()
    c.rect(cx - r, cy - r, r * 2, r * 2)
    c.rect(l, t, w * 2, h * 2)
    c.fill('evenodd')
    const line = (colour: string, width: number, draw: () => void) => {
      c.strokeStyle = colour
      c.lineWidth = width
      c.beginPath()
      draw()
      c.stroke()
    }
    const corners = (long: number) => () => {
      for (const [x, y, dx, dy] of [
        [l, t, 1, 1],
        [right, t, -1, 1],
        [l, b, 1, -1],
        [right, b, -1, -1],
      ] as const) {
        c.moveTo(x + dx * long, y)
        c.lineTo(x, y)
        c.lineTo(x, y + dy * long)
      }
    }
    const thirds = () => {
      for (const i of [1, 2]) {
        c.moveTo(l + (w * 2 * i) / 3, t)
        c.lineTo(l + (w * 2 * i) / 3, b)
        c.moveTo(l, t + (h * 2 * i) / 3)
        c.lineTo(right, t + (h * 2 * i) / 3)
      }
    }
    const box = (x: number, y: number, half: number) => () =>
      c.rect(x - half, y - half * 0.8, half * 2, half * 1.6)
    if (camera === 'film-camera') {
      line('rgb(255 250 235 / 0.9)', 2, () => c.rect(l, t, w * 2, h * 2))
      line('rgb(255 250 235 / 0.7)', 1.5, () => {
        c.arc(cx, cy, 26, 0, 7)
        c.moveTo(cx + 12, cy)
        c.arc(cx, cy, 12, 0, 7)
        c.moveTo(cx - 12, cy)
        c.lineTo(cx + 12, cy)
      })
    } else if (camera === 'expedition-camera') {
      line('rgb(255 255 255 / 0.25)', 1, thirds)
      line('#f3b545', 2, corners(18))
      for (const [dx, dy] of [
        [0, 0],
        [-0.45, 0],
        [0.45, 0],
        [-0.25, -0.35],
        [0.25, -0.35],
        [-0.25, 0.35],
        [0.25, 0.35],
      ] as const)
        line(dx || dy ? 'rgb(243 181 69 / 0.6)' : '#f3b545', 1.6, box(cx + w * dx, cy + h * dy, 9))
    } else if (camera === 'everyday-camera') {
      line('rgb(255 255 255 / 0.3)', 1, thirds)
      line('#ffffff', 2, corners(18))
      line('#8fe388', 2, box(cx, cy, 22))
    } else {
      line('#ffffff', 5, corners(26))
      line('#ffffff', 2, () => {
        c.moveTo(cx - 9, cy)
        c.lineTo(cx + 9, cy)
        c.moveTo(cx, cy - 9)
        c.lineTo(cx, cy + 9)
      })
    }
    // The shutter: a blink, not a flash, so it's easy on the eyes
    const since = now - this.flash
    if (this.flash && since < 220) {
      c.fillStyle = `rgb(0 0 0 / ${0.85 * (1 - since / 220)})`
      c.fillRect(cx - r, cy - r, r * 2, r * 2)
    }
  }

  /** Hold a singing bird in the middle for a moment to spot it. */
  private look(c: CanvasRenderingContext2D, cx: number, cy: number, seconds: number) {
    const { field, me } = this.to
    const song = [...field.signs.values()].find(
      ({ spot, asked }) =>
        !asked &&
        isSong(spot.kind) &&
        Math.hypot(spot.x - me.x, spot.y - me.y) < 500 &&
        Math.hypot(spot.x - this.aim.x, spot.y - (spot.kind === 'song' ? 90 : 10) - this.aim.y) <
          62,
    )
    this.steady = song ? this.steady + seconds : 0
    c.strokeStyle = 'rgb(255 255 255 / 0.55)'
    c.lineWidth = 1.5
    c.beginPath()
    c.arc(cx, cy, 34, 0, 7)
    c.stroke()
    if (!song) return
    c.strokeStyle = '#ffd45e'
    c.lineWidth = 5
    c.beginPath()
    c.arc(cx, cy, 34, -Math.PI / 2, -Math.PI / 2 + Math.min(1, this.steady / 0.9) * Math.PI * 2)
    c.stroke()
    if (this.steady > 0.9) {
      this.steady = 0
      void field.find(song, me)
    }
  }

  private tell() {
    const { field, context, me } = this.to
    let words = ''
    if (this.tool === 'binoculars') {
      const spotted = field.groups.find(({ fled, spot }) => !fled && isSong(spot.kind))
      const song = field.nearest(me, isSong)
      words = spotted
        ? `${spotted.animal.name}. Switch to your camera`
        : song && song.away < 500
          ? 'Look for the bird under its badge, and hold it in the ring'
          : 'No birdsong near here'
    } else {
      const film = context.me.camera === 'film-camera'
      const left = context.me.film.left || (context.me.film.rolls ? 24 : 0)
      const group = this.nearest()
      const box = group?.members[0] && boxAt(group.members[0], group.animal.colours)
      const { held, scene, me: from } = this.to
      const frame = this.frame
      const near = box && !held && Math.abs(this.aim.x - (box[0] + box[2]) / 2) < frame.w / 2
      const size = near && group ? sizeIn(box, frame, group.animal.cm) : 'big'
      const foot = group?.members[0]?.y ?? 0
      // All of it's in the photo, but something's in front
      const { land, where } = scene
      const whole = { ...(box ? middleOf(box) : this.aim), w: 4000, h: 4000 }
      const blocked = near && shownOf(whole, box, foot, land, from) <= CLEAR
      words = [
        `${Math.round(this.mm)} mm`,
        film && `${left} left on the roll`,
        blocked && 'Something’s in the way. Get under it or behind it too, and you’ll see past',
        held && 'Fit yourself and the fish in, as big as you can',
        !blocked &&
          size === 'tiny' &&
          (group && group.animal.cm < 12
            ? 'Too small to make out. Creep closer, or use a close-up lens'
            : 'Too small to make out. Zoom in, or get closer'),
        !blocked && size === 'small' && 'Small in the photo. Get closer, or use a longer lens',
      ]
        .filter(Boolean)
        .join(' · ')
    }
    if (this.words.textContent !== words) this.words.textContent = words
  }
}
