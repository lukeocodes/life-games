import type { Point } from './projection.ts'

/** Fingers closer together than this count as this far apart, or a pinch would leap about */
const CLOSEST = 12
/** How far a finger wanders in a press, in pixels */
const STILL = 6
/** How soon and how near a second press is a double one */
const AGAIN = 320
const BESIDE = 32
/** How long before letting go counts towards a flick, in milliseconds */
const LATELY = 90
/** The slowest flick, in pixels a millisecond */
const FLICK = 0.2

/** How whatever's under the fingers moved: across, and bigger or smaller around `at` */
export type Move = { dx: number; dy: number; times: number; at: Point }

/** Where each finger is. However many there are, they move one thing between them. */
export class Fingers {
  private readonly down = new Map<number, Point>()

  get many() {
    return this.down.size
  }

  put(id: number, at: Point) {
    this.down.set(id, at)
  }

  lift(id: number): boolean {
    return this.down.delete(id)
  }

  move(id: number, to: Point): Move | undefined {
    if (!this.down.has(id)) return
    const before = this.held()
    this.down.set(id, to)
    const { at, wide } = this.held()
    return {
      dx: at[0] - before.at[0],
      dy: at[1] - before.at[1],
      times: this.many > 1 ? wide / before.wide : 1,
      at,
    }
  }

  /** The middle of them all, and how far they are from it */
  private held(): { at: Point; wide: number } {
    const all = [...this.down.values()]
    const middle = (i: 0 | 1) => all.reduce((sum, each) => sum + each[i], 0) / all.length
    const at: Point = [middle(0), middle(1)]
    const far = all.reduce((sum, [x, y]) => sum + Math.hypot(x - at[0], y - at[1]), 0)
    return { at, wide: Math.max(CLOSEST / 2, far / all.length) }
  }
}

type Hands = {
  ready?: () => boolean
  /** The first finger's down, so whatever was still moving stops */
  hold?: () => void
  /** Dragged with one finger, or dragged and pinched with more */
  move: (move: Move) => void
  press?: (at: Point) => void
  /** Pressed twice. The first time was a press as well */
  twice?: (at: Point) => void
  /** Let go while still moving, this many pixels a millisecond */
  flick?: (vx: number, vy: number) => void
}

/** Drags, pinches, presses and flicks on a canvas, with fingers or a mouse. */
export function listenForHands(canvas: HTMLElement, to: Hands, signal?: AbortSignal) {
  const options = signal ? { signal } : {}
  const fingers = new Fingers()
  /** Where one finger has been lately */
  let trail: { at: Point; when: number }[] = []
  let wandered = 0
  let pinched = false
  let last: { at: Point; when: number } | undefined
  const where = (event: PointerEvent): Point => {
    const box = canvas.getBoundingClientRect()
    return [event.clientX - box.left, event.clientY - box.top]
  }

  canvas.addEventListener(
    'pointerdown',
    (event) => {
      if (to.ready && !to.ready()) return
      if (!fingers.many) {
        wandered = 0
        pinched = false
        to.hold?.()
      } else pinched = true
      fingers.put(event.pointerId, where(event))
      trail = []
      canvas.setPointerCapture(event.pointerId)
    },
    options,
  )
  canvas.addEventListener(
    'pointermove',
    (event) => {
      const at = where(event)
      const move = fingers.move(event.pointerId, at)
      if (!move) return
      wandered += Math.hypot(move.dx, move.dy)
      if (fingers.many === 1) trail.push({ at, when: event.timeStamp })
      // A press that shakes a little doesn't move anything it might be for
      if (pinched || !to.press || wandered > STILL) to.move(move)
    },
    options,
  )
  const lift = (event: PointerEvent) => {
    if (!fingers.lift(event.pointerId) || fingers.many) {
      trail = []
      return
    }
    const now = event.timeStamp
    if (event.type !== 'pointerup') return
    if (!pinched && wandered <= STILL) {
      const at = where(event)
      const again =
        last &&
        now - last.when < AGAIN &&
        Math.hypot(at[0] - last.at[0], at[1] - last.at[1]) < BESIDE
      last = again ? undefined : { at, when: now }
      if (again && to.twice) to.twice(at)
      else to.press?.(at)
      return
    }
    const lately = trail.filter(({ when }) => now - when < LATELY)
    const [first, end] = [lately[0], lately.at(-1)]
    if (!first || !end || end.when <= first.when) return
    // Measured up to now, so stopping before letting go isn't a flick
    const time = now - first.when
    const [vx, vy] = [(end.at[0] - first.at[0]) / time, (end.at[1] - first.at[1]) / time]
    if (Math.hypot(vx, vy) > FLICK) to.flick?.(vx, vy)
  }
  canvas.addEventListener('pointerup', lift, options)
  canvas.addEventListener('pointercancel', lift, options)
  canvas.addEventListener('lostpointercapture', lift, options)
}

/** How much a turn of the wheel zooms. Pinching a laptop's trackpad arrives as one, with Ctrl */
export const wheelTimes = ({ deltaY, ctrlKey }: WheelEvent) =>
  Math.exp(-deltaY * (ctrlKey ? 0.01 : 0.0015))
