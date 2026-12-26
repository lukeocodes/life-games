/** The 256 by 224 picture everything is drawn on, and Life's cards and buttons in pixels. */
import { INK, PAGE, PAPER, type Pix } from '@life-games/art/rpg'
import { canWrite, clip, drawText, LINE_HEIGHT, measure, type TextStyle } from './font.ts'

export const WIDTH = 256
export const HEIGHT = 224

export type Sprite = HTMLCanvasElement

/** Light in town and dark in the Endless Scroll, as Life's own themes are. */
export type Theme = 'light' | 'dark'
const THEMES = {
  light: {
    card: '#ffffff',
    edge: '#d4d4d4',
    drop: '#00000024',
    text: INK,
    quiet: '#525252',
    field: '#f0f2f5',
    on: INK,
    onText: PAPER,
  },
  dark: {
    card: '#171717',
    edge: '#4a4a4a',
    drop: '#00000080',
    text: PAPER,
    quiet: '#a3a3a3',
    field: '#303030',
    on: PAPER,
    onText: INK,
  },
}
export const HUE = {
  red: '#ff3c30',
  blue: '#5263ff',
  orange: '#ff9500',
  purple: '#9b4dff',
  green: '#00c270',
}
export type Hue = keyof typeof HUE

export type Hit = { x: number; y: number; w: number; h: number; press: () => void }

export function sprite(pix: Pix): Sprite {
  const canvas = document.createElement('canvas')
  canvas.width = pix.w
  canvas.height = pix.h
  const ctx = canvas.getContext('2d') as CanvasRenderingContext2D
  ctx.putImageData(new ImageData(new Uint8ClampedArray(pix.data.buffer), pix.w, pix.h), 0, 0)
  return canvas
}

export class Screen {
  readonly ctx: CanvasRenderingContext2D
  theme: Theme = 'light'
  /** Things drawn this frame that a tap can press, topmost last. */
  hits: Hit[] = []

  constructor(readonly canvas: HTMLCanvasElement) {
    canvas.width = WIDTH
    canvas.height = HEIGHT
    this.ctx = canvas.getContext('2d') as CanvasRenderingContext2D
    this.ctx.imageSmoothingEnabled = false
  }

  get look() {
    return THEMES[this.theme]
  }

  clear(colour = PAGE): void {
    this.hits = []
    this.fill(0, 0, WIDTH, HEIGHT, colour)
  }

  fill(x: number, y: number, w: number, h: number, colour: string): void {
    this.ctx.fillStyle = colour
    this.ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h))
  }

  draw(image: Sprite, x: number, y: number): void {
    this.ctx.drawImage(image, Math.round(x), Math.round(y))
  }

  text(text: string, x: number, y: number, style: Partial<TextStyle> = {}): void {
    drawText(this.ctx, text, x, y, { colour: this.look.text, ...style })
  }

  centred(text: string, x: number, y: number, style: Partial<TextStyle> = {}): void {
    this.text(text, x - Math.round((measure(text, style.bold) * (style.size ?? 1)) / 2), y, style)
  }

  right(text: string, x: number, y: number, style: Partial<TextStyle> = {}): void {
    this.text(text, x - measure(text, style.bold), y, style)
  }

  /** Someone's name. One our font has no letters for is written in the browser's own. */
  person(name: string, x: number, y: number, width: number): void {
    if (canWrite(name)) {
      this.text(clip(name, width, true), x, y, { bold: true })
      return
    }
    this.ctx.save()
    this.ctx.beginPath()
    this.ctx.rect(x, y - 3, width, 14)
    this.ctx.clip()
    this.ctx.fillStyle = this.look.text
    this.ctx.font = 'bold 10px sans-serif'
    this.ctx.textBaseline = 'middle'
    this.ctx.fillText(name, x, y + 4)
    this.ctx.restore()
  }

  lines(lines: string[], x: number, y: number, style: Partial<TextStyle> = {}): void {
    lines.forEach((line, i) => {
      this.text(line, x, y + i * LINE_HEIGHT, style)
    })
  }

  /** Round corners, one or two pixels in. */
  private rounded(x: number, y: number, w: number, h: number, colour: string): void {
    this.fill(x + 2, y, w - 4, h, colour)
    this.fill(x + 1, y + 1, w - 2, h - 2, colour)
    this.fill(x, y + 2, w, h - 4, colour)
  }

  /** Everything Life says sits on a card. */
  card(x: number, y: number, w: number, h: number): void {
    this.rounded(x, y + 2, w, h, this.look.drop)
    this.rounded(x, y, w, h, this.look.edge)
    this.rounded(x + 1, y + 1, w - 2, h - 2, this.look.card)
  }

  /** A name with a line of colour under it, the one place Life puts colour. */
  name(text: string, x: number, y: number, hue: Hue): void {
    this.text(text, x, y, { bold: true })
    this.fill(x, y + 9, measure(text, true), 2, HUE[hue])
  }

  pill(x: number, y: number, w: number, h: number, on: boolean): void {
    if (on) this.rounded(x, y, w, h, this.look.on)
  }

  bar(x: number, y: number, w: number, part: number, colour: string): void {
    this.fill(x, y, w, 4, this.look.field)
    const full = part > 0 ? Math.max(1, Math.round(w * Math.min(1, part))) : 0
    this.fill(x, y, full, 4, colour)
  }

  dim(strength = 0.4): void {
    this.fill(0, 0, WIDTH, HEIGHT, `rgba(0,0,0,${strength})`)
  }

  /** Let a tap here do something. Later ones win. */
  hit(x: number, y: number, w: number, h: number, press: () => void): void {
    this.hits.push({ x, y, w, h, press })
  }
}
