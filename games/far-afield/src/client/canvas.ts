import type { Mode } from '../play/trips.ts'

/** What each way of travelling is called on a map, by its colour */
export const WAYS = { 'by-air': 'Plane', 'by-sea': 'Boat', 'by-land': 'Land' }
export const wayColour = (by: Mode) => (by === 'a' ? 'by-air' : by === 's' ? 'by-sea' : 'by-land')

export type Colours = Record<
  | 'sea'
  | 'rim'
  | 'open'
  | 'chosen'
  | 'locked'
  | 'locked-line'
  | 'line'
  | 'ink'
  | 'soft'
  | 'halo'
  | 'accent'
  | keyof typeof WAYS,
  string
>

/** A canvas as sharp as the screen, redrawn at most once a frame and only when asked. */
export class Surface {
  readonly canvas: HTMLCanvasElement
  readonly context: CanvasRenderingContext2D
  width = 1
  height = 1
  /** How much of it is past each end of the window, where nothing that matters should be */
  above = 0
  below = 0
  colours = {} as Colours
  draw: () => void = () => {}
  /** Whether it's time for another picture. If not, the last one stays and it asks again next frame */
  due: (now: number) => boolean = () => true
  /** The most dots to draw for each pixel. More are sharper, and make a phone hotter */
  sharpest = 3
  /** How much of its right and bottom edges something else covers, so the middle's still the middle */
  covered: () => [right: number, bottom: number] = () => [0, 0]
  private waiting = false
  private stale = true

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas
    this.context = canvas.getContext('2d') as CanvasRenderingContext2D
    // Safari takes touches for its own zooming, selecting and swiping back unless it's told not to
    canvas.addEventListener('touchstart', (event) => event.preventDefault(), { passive: false })
    new ResizeObserver(() => this.fit()).observe(canvas.parentElement as HTMLElement)
    matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => this.fit())
    this.fit()
  }

  fit() {
    const { width, height } = (this.canvas.parentElement as HTMLElement).getBoundingClientRect()
    const style = getComputedStyle(this.canvas)
    const sizeOf = (name: string) => Number.parseFloat(style.getPropertyValue(name)) || 0
    this.above = sizeOf('--past-top')
    this.below = sizeOf('--past-bottom')
    // Filling the screen takes no more dots than filling the window, so it's no slower
    const spread = Math.sqrt((height - this.above - this.below) / height) || 1
    const dots = Math.min(this.sharpest, devicePixelRatio || 1) * spread
    const [right, bottom] = this.covered()
    this.width = width - right
    this.height = height - bottom
    this.canvas.width = Math.round(width * dots)
    this.canvas.height = Math.round(height * dots)
    this.context.setTransform(dots, 0, 0, dots, 0, 0)
    const names =
      'sea rim open chosen locked locked-line line ink soft halo accent by-air by-sea by-land'.split(
        ' ',
      )
    this.colours = Object.fromEntries(
      names.map((name) => [name, style.getPropertyValue(`--${name}`).trim()]),
    ) as Colours
    this.redraw(true)
  }

  /** Draw at the next frame that's due, or whether it's due or not if what's there is `stale`. */
  redraw(stale = false) {
    this.stale ||= stale
    if (this.waiting) return
    this.waiting = true
    requestAnimationFrame((now) => {
      this.waiting = false
      if (!this.due(now) && !this.stale) return this.redraw()
      this.stale = false
      this.context.clearRect(0, 0, this.canvas.width, this.canvas.height)
      this.draw()
    })
  }

  label(text: string, x: number, y: number, size = 13, weight = 600) {
    const { context, colours } = this
    context.font = `${weight} ${size}px system-ui, sans-serif`
    context.textAlign = 'center'
    context.lineJoin = 'round'
    context.lineWidth = 3.5
    context.strokeStyle = colours.halo
    context.strokeText(text, x, y)
    context.fillStyle = colours.ink
    context.fillText(text, x, y)
  }

  /** Lines of travel, with a pale edge under them all so that they show up on any land */
  lines(lines: { path: Path2D; by: Mode; dotted?: boolean }[], width = 2.2) {
    const { context, colours } = this
    context.save()
    context.lineCap = 'round'
    context.lineJoin = 'round'
    context.strokeStyle = colours.halo
    context.lineWidth = width + 2.2
    for (const { path } of lines) context.stroke(path)
    context.lineWidth = width
    for (const { path, by, dotted } of lines) {
      context.setLineDash(dotted ? [0.1, width * 2.4] : [])
      context.strokeStyle = colours[wayColour(by)]
      context.stroke(path)
    }
    context.restore()
  }

  /** Somewhere they've been. It's hollow if they only passed through. */
  stop(x: number, y: number, radius: number, stopped: boolean) {
    if (stopped) return this.dot(x, y, radius, this.colours.ink)
    const { context, colours } = this
    this.dot(x, y, radius, colours.halo)
    context.strokeStyle = colours.ink
    context.stroke()
  }

  dot(x: number, y: number, radius: number, fill: string) {
    const { context, colours } = this
    context.beginPath()
    context.arc(x, y, radius, 0, 2 * Math.PI)
    context.fillStyle = fill
    context.fill()
    context.lineWidth = 1.5
    context.strokeStyle = colours.halo
    context.stroke()
  }
}
