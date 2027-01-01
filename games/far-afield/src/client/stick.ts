import { el } from './dom.ts'

type Point = [x: number, y: number]

/** How far a thumb moves before it's a drag and not a press, in pixels */
const REST = 9
/** How far for a full walk, and past that for a run */
const WALKING = 44
export const RUNNING = 78

export type Push = { x: number; y: number; share: number; run: boolean }

/** Which way a drag goes, and how fast it asks them to walk, from a creep up to 1. */
export function pushOf(dx: number, dy: number): Push | undefined {
  const far = Math.hypot(dx, dy)
  if (far < REST) return
  const share = Math.min(1, 0.35 + (0.65 * (far - REST)) / (WALKING - REST))
  return { x: dx / far, y: dy / far, share, run: far > RUNNING }
}

/**
 * A joystick that appears wherever they put a thumb down on the map, and goes when they lift it.
 * Lifting without dragging is a press. A mouse only presses, because a computer has keys to walk with.
 */
export class Stick {
  readonly view = el('div', { className: 'stick', ariaHidden: 'true', hidden: true })
  private readonly knob = el('span')
  private from: Point | undefined
  private at: Point = [0, 0]
  private finger = -1
  /** Whether whatever's holding it can walk them, which a mouse can't */
  private walks = false
  /** Whether it's been dragged. Coming back to the middle then stands still, and isn't a press */
  private dragged = false

  constructor(
    canvas: HTMLElement,
    to: {
      busy: () => unknown
      /** They've begun to walk */
      began: () => void
      pressed: (event: PointerEvent) => void
    },
    signal: AbortSignal,
  ) {
    this.view.append(this.knob)
    canvas.addEventListener(
      'pointerdown',
      (event) => {
        if (this.from || event.button || to.busy()) return
        canvas.setPointerCapture(event.pointerId)
        this.finger = event.pointerId
        this.from = this.at = [event.clientX, event.clientY]
        this.dragged = false
        this.walks = event.pointerType !== 'mouse'
      },
      { signal },
    )
    canvas.addEventListener(
      'pointermove',
      (event) => {
        if (!this.from || event.pointerId !== this.finger) return
        this.at = [event.clientX, event.clientY]
        const [dx, dy] = this.drag()
        if (!this.dragged && pushOf(dx, dy)) {
          this.dragged = true
          this.view.hidden = !this.walks
          if (this.walks) to.began()
        }
        if (this.dragged && this.walks) this.show()
      },
      { signal },
    )
    canvas.addEventListener(
      'pointerup',
      (event) => {
        if (!this.from || event.pointerId !== this.finger) return
        const press = !this.dragged
        this.drop()
        if (press) to.pressed(event)
      },
      { signal },
    )
    const lost = (event: PointerEvent) => event.pointerId === this.finger && this.drop()
    canvas.addEventListener('pointercancel', lost, { signal })
    canvas.addEventListener('lostpointercapture', lost, { signal })
  }

  get push(): Push | undefined {
    return this.dragged && this.walks ? pushOf(...this.drag()) : undefined
  }

  private drag(): Point {
    const { from, at } = this
    return from ? [at[0] - from[0], at[1] - from[1]] : [0, 0]
  }

  private show() {
    let [dx, dy] = this.drag()
    const far = Math.hypot(dx, dy)
    // Past the rim it comes along with the thumb, so turning back is as quick from anywhere
    const rim = RUNNING + 16
    if (this.from && far > rim) {
      const by = 1 - rim / far
      this.from = [this.from[0] + dx * by, this.from[1] + dy * by]
      ;[dx, dy] = this.drag()
    }
    const [x, y] = this.from ?? [0, 0]
    this.view.style.transform = `translate(${x}px, ${y}px)`
    this.knob.style.transform = `translate(${dx}px, ${dy}px)`
    this.view.classList.toggle('running', Boolean(this.push?.run))
  }

  /** Let go of it, whether or not they have. */
  drop() {
    this.from = undefined
    this.dragged = false
    this.finger = -1
    this.view.hidden = true
  }
}
