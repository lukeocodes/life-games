/** Keys, taps and gamepads, turned into six buttons and a place that was tapped. */

export type Button = 'up' | 'down' | 'left' | 'right' | 'ok' | 'back'
export const DIRECTIONS = ['up', 'down', 'left', 'right'] as const

const KEYS: Record<string, Button> = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
  KeyW: 'up',
  KeyS: 'down',
  KeyA: 'left',
  KeyD: 'right',
  Enter: 'ok',
  Space: 'ok',
  KeyZ: 'ok',
  KeyE: 'ok',
  Escape: 'back',
  Backspace: 'back',
  KeyX: 'back',
}

export class Input {
  readonly held = new Set<Button>()
  /** Pressed since the last tick. */
  pressed = new Set<Button>()
  tap: { x: number; y: number } | undefined
  /** Called on the first touch or key, when a browser starts to allow sound. */
  onFirst: () => void = () => {}
  private pad = new Set<Button>()

  constructor(canvas: HTMLCanvasElement) {
    addEventListener('keydown', (event) => {
      const button = KEYS[event.code]
      if (!button || event.ctrlKey || event.metaKey || event.altKey) return
      // A real button on the page keeps its own keys.
      if (event.target instanceof HTMLButtonElement && button === 'ok') return
      event.preventDefault()
      this.onFirst()
      if (!event.repeat) this.pressed.add(button)
      this.held.add(button)
    })
    addEventListener('keyup', (event) => {
      const button = KEYS[event.code]
      if (button) this.held.delete(button)
    })
    addEventListener('blur', () => this.held.clear())
    canvas.addEventListener('pointerdown', (event) => {
      this.onFirst()
      const place = canvas.getBoundingClientRect()
      this.tap = {
        x: ((event.clientX - place.left) / place.width) * canvas.width,
        y: ((event.clientY - place.top) / place.height) * canvas.height,
      }
    })
  }

  poll(): void {
    const now = new Set<Button>()
    for (const pad of navigator.getGamepads?.() ?? []) {
      if (!pad) continue
      const on = (i: number) => pad.buttons[i]?.pressed === true
      const [x = 0, y = 0] = pad.axes
      if (on(12) || y < -0.5) now.add('up')
      if (on(13) || y > 0.5) now.add('down')
      if (on(14) || x < -0.5) now.add('left')
      if (on(15) || x > 0.5) now.add('right')
      if (on(0)) now.add('ok')
      if (on(1)) now.add('back')
    }
    for (const button of now)
      if (!this.pad.has(button)) {
        this.pressed.add(button)
        this.held.add(button)
      }
    for (const button of this.pad) if (!now.has(button)) this.held.delete(button)
    this.pad = now
  }

  /** Forget this tick's presses. */
  done(): void {
    this.pressed = new Set()
    this.tap = undefined
  }
}
