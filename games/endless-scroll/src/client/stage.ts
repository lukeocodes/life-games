/**
 * Runs the game: sixty ticks a second, layers on top of each other, and the words and menus
 * they share. Layers are drawn from the bottom up, and only the top one hears the player.
 */
import { LINE_HEIGHT, measure, wrap } from './font.ts'
import type { Button, Input } from './input.ts'
import { HEIGHT, type Hue, type Screen, WIDTH } from './screen.ts'
import type { Sound } from './sound.ts'

export type Layer = {
  /** Runs every tick while this is the top layer. */
  update?(): void
  /** Runs every tick, on top or not. */
  tick?(): void
  draw(screen: Screen): void
}

export type Choice = {
  label: string
  /** On the right, such as a price. */
  note?: string
  /** Shown under the menu while this is picked out. */
  about?: string
  off?: boolean
  /** For what's easy to regret: the first tap only picks it out, and says this. */
  again?: string
}
type MenuPlace = {
  x: number
  y: number
  w: number
  /** As tall as this at least. */
  h?: number
  title?: string
  hue?: Hue
  columns?: number
  start?: number
}

export class Stage {
  readonly layers: Layer[] = []
  time = 0
  /** For people who ask for less motion: no shaking or flashing. */
  readonly calm = matchMedia('(prefers-reduced-motion: reduce)').matches
  private waiting: { until: number; done: () => void }[] = []

  constructor(
    readonly screen: Screen,
    readonly input: Input,
    readonly sound: Sound,
    /** Says things aloud to a screen reader. */
    readonly announce: (text: string) => void,
  ) {}

  push(layer: Layer): void {
    this.layers.push(layer)
  }

  remove(layer: Layer): void {
    const i = this.layers.lastIndexOf(layer)
    if (i >= 0) this.layers.splice(i, 1)
  }

  /** Start again with only this layer. */
  show(layer: Layer): void {
    this.layers.length = 0
    this.push(layer)
  }

  tick(): void {
    this.time++
    this.input.poll()
    const { tap } = this.input
    if (tap) {
      const hit = this.screen.hits.findLast(
        ({ x, y, w, h }) => tap.x >= x && tap.y >= y && tap.x < x + w && tap.y < y + h,
      )
      if (hit) {
        this.input.tap = undefined
        hit.press()
      }
    }
    for (const layer of this.layers) layer.tick?.()
    this.layers.at(-1)?.update?.()
    this.input.done()
    for (const wait of this.waiting.filter(({ until }) => until <= this.time)) wait.done()
    this.waiting = this.waiting.filter(({ until }) => until > this.time)
  }

  draw(): void {
    this.screen.clear()
    for (const layer of this.layers) {
      // Only what's on top can be pressed.
      this.screen.hits = []
      layer.draw(this.screen)
    }
  }

  start(): void {
    let last = performance.now()
    let owed = 0
    const frame = (now: number) => {
      owed = Math.min(owed + (now - last) * 0.06, 6)
      last = now
      for (; owed >= 1; owed--) this.tick()
      this.draw()
      requestAnimationFrame(frame)
    }
    requestAnimationFrame(frame)
  }

  wait(ticks: number): Promise<void> {
    return new Promise((done) => {
      this.waiting.push({ until: this.time + ticks, done })
    })
  }

  private pressed = (button: Button) => this.input.pressed.has(button)

  /** Words on a card at the bottom, a page at a time, until the player has read them. */
  async say(text: string, name?: string, hue: Hue = 'red'): Promise<void> {
    const lines = wrap(text, WIDTH - 40)
    const most = name ? 3 : 4
    for (let i = 0; i < lines.length; i += most) {
      const page = lines.slice(i, i + most)
      this.announce(name && i === 0 ? `${name}: ${page.join(' ')}` : page.join(' '))
      await this.page(page, name, hue)
    }
  }

  private page(page: string[], name: string | undefined, hue: Hue): Promise<void> {
    return new Promise((done) => {
      const all = page.join('').length
      let shown = 0
      const h = 64
      const y = HEIGHT - h - 8
      const layer: Layer = {
        update: () => {
          const next = this.pressed('ok') || this.pressed('back') || this.input.tap !== undefined
          if (shown < all) {
            shown = next ? all : shown + 1.2
            if (Math.floor(shown) % 4 === 0) this.sound.play('talk')
          } else if (next) {
            this.remove(layer)
            done()
          }
        },
        draw: (screen) => {
          screen.card(8, y, WIDTH - 16, h)
          if (name) screen.name(name, 18, y + 9, hue)
          let left = Math.floor(shown)
          page.forEach((line, i) => {
            screen.text(
              line.slice(0, Math.max(0, left)),
              18,
              y + (name ? 24 : 10) + i * LINE_HEIGHT,
            )
            left -= line.length
          })
          if (shown >= all && this.time % 40 < 26) screen.text('|', WIDTH - 24, y + h - 14)
        },
      }
      this.push(layer)
    })
  }

  /** A menu on a card. Gives the number picked, or undefined if they went back. */
  choose(choices: Choice[], place: MenuPlace, canLeave = true): Promise<number | undefined> {
    return new Promise((done) => {
      const { x, y, w, title, hue = 'red', columns = 1 } = place
      let at = Math.min(place.start ?? 0, choices.length - 1)
      const rows = Math.ceil(choices.length / columns)
      const top = y + (title ? 25 : 7)
      const about = choices.some((choice) => choice.about)
      const cell = Math.floor((w - 12) / columns)
      const h = Math.max(place.h ?? 0, top - y + rows * 14 + (about ? 30 : 5))
      // Whether a tap picked this one out, so another will take it.
      let tapped = false
      const hint = () => (tapped && !choices[at]?.off ? choices[at]?.again : undefined)
      const tell = () => {
        const { label = '', note, about: more } = choices[at] ?? {}
        this.announce([label, note, more, hint()].filter(Boolean).join('. '))
      }
      const finish = (answer: number | undefined) => {
        this.remove(layer)
        done(answer)
      }
      const pick = (i: number) => {
        at = i
        if (choices[i]?.off) return this.sound.play('no')
        this.sound.play('ok')
        finish(i)
      }
      const leave = () => {
        if (!canLeave) return
        this.sound.play('back')
        finish(undefined)
      }
      const layer: Layer = {
        update: () => {
          const step = (by: number) => {
            const to = at + by
            if (to < 0 || to >= choices.length) {
              // Off the end of a single list comes round to the other end.
              if (columns > 1) return
              at = to < 0 ? choices.length - 1 : 0
            } else at = to
            tapped = false
            this.sound.play('move')
            tell()
          }
          if (this.pressed('up')) step(-columns)
          else if (this.pressed('down')) step(columns)
          else if (columns > 1 && this.pressed('left') && at % columns > 0) step(-1)
          else if (columns > 1 && this.pressed('right') && at % columns < columns - 1) step(1)
          else if (this.pressed('ok')) pick(at)
          else if (this.pressed('back')) leave()
          else if (this.input.tap) leave()
        },
        draw: (screen) => {
          screen.card(x, y, w, h)
          // A tap on the card itself, but not on a choice, does nothing.
          screen.hit(x, y, w, h, () => {})
          if (title) screen.name(title, x + 9, y + 8, hue)
          choices.forEach(({ label, note, off, again }, i) => {
            const cx = x + 6 + (i % columns) * cell
            const cy = top + Math.floor(i / columns) * 14
            const on = i === at
            const { look } = screen
            screen.pill(cx, cy - 1, cell, 13, on)
            const colour = on ? look.onText : off ? look.quiet : look.text
            screen.text(label, cx + 5, cy + 2, { colour })
            if (note) screen.text(note, cx + cell - 5 - measure(note), cy + 2, { colour })
            screen.hit(cx, cy - 1, cell, 14, () => {
              if (again && !(tapped && at === i)) {
                at = i
                tapped = true
                this.sound.play('move')
                tell()
              } else pick(i)
            })
          })
          const more = [choices[at]?.about, hint()].filter(Boolean).join(' ')
          if (more)
            screen.lines(wrap(more, w - 20).slice(0, 2), x + 10, top + rows * 14 + 3, {
              colour: screen.look.quiet,
            })
        },
      }
      this.push(layer)
      tell()
    })
  }

  /** Go dark, change what's underneath, and come back. */
  async fade(change: () => void): Promise<void> {
    let dark = 0
    let way = 1
    const layer: Layer = {
      tick: () => {
        dark = Math.max(0, Math.min(1, dark + way * 0.07))
      },
      draw: (screen) => {
        // In steps, as an old machine would
        screen.dim(Math.round(dark * 6) / 6)
      },
    }
    this.push(layer)
    await this.wait(16)
    change()
    this.remove(layer)
    this.push(layer)
    way = -1
    await this.wait(16)
    this.remove(layer)
  }
}
