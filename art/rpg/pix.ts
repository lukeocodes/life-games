/** A small picture made of pixels, and the shapes to draw one with. */

export type Colour = string
/** Is this point inside? Points are pixel centres. */
export type Shape = (x: number, y: number) => boolean
export type Paint = Colour | ((x: number, y: number) => Colour | undefined)
/** Dark to light. */
export type Ramp = readonly Colour[]

const known = new Map<Colour, number>()
function pack(colour: Colour): number {
  let value = known.get(colour)
  if (value === undefined) {
    const n = Number.parseInt(colour.slice(1), 16)
    value = ((255 << 24) | ((n & 255) << 16) | (n & 0xff00) | (n >> 16)) >>> 0
    known.set(colour, value)
  }
  return value
}

export class Pix {
  readonly w: number
  readonly h: number
  /** One number a pixel, in the order a canvas reads them. 0 is see-through. */
  readonly data: Uint32Array<ArrayBuffer>

  constructor(w: number, h: number) {
    this.w = w
    this.h = h
    this.data = new Uint32Array(w * h)
  }

  set(x: number, y: number, colour: Colour): this {
    if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.data[y * this.w + x] = pack(colour)
    return this
  }

  solid(x: number, y: number): boolean {
    return x >= 0 && y >= 0 && x < this.w && y < this.h && this.data[y * this.w + x] !== 0
  }

  fill(shape: Shape, paint: Paint): this {
    for (let y = 0; y < this.h; y++)
      for (let x = 0; x < this.w; x++) {
        if (!shape(x + 0.5, y + 0.5)) continue
        const colour = typeof paint === 'string' ? paint : paint(x, y)
        if (colour) this.data[y * this.w + x] = pack(colour)
      }
    return this
  }

  rect(x: number, y: number, w: number, h: number, paint: Paint): this {
    return this.fill((px, py) => px >= x && py >= y && px < x + w && py < y + h, paint)
  }

  /** Rows of letters, each a colour. A space or a dot is left alone. */
  rows(x: number, y: number, rows: readonly string[], colours: Record<string, Colour>): this {
    rows.forEach((row, dy) => {
      ;[...row].forEach((key, dx) => {
        const colour = colours[key]
        if (colour) this.set(x + dx, y + dy, colour)
      })
    })
    return this
  }

  draw(from: Pix, x: number, y: number, flip = false): this {
    for (let sy = 0; sy < from.h; sy++)
      for (let sx = 0; sx < from.w; sx++) {
        const value = from.data[sy * from.w + sx] as number
        const tx = x + (flip ? from.w - 1 - sx : sx)
        const ty = y + sy
        if (value && tx >= 0 && ty >= 0 && tx < this.w && ty < this.h)
          this.data[ty * this.w + tx] = value
      }
    return this
  }

  /** A line one pixel wide round everything drawn so far. */
  outline(colour: Colour): this {
    const edge: number[] = []
    for (let y = 0; y < this.h; y++)
      for (let x = 0; x < this.w; x++)
        if (
          !this.solid(x, y) &&
          (this.solid(x - 1, y) ||
            this.solid(x + 1, y) ||
            this.solid(x, y - 1) ||
            this.solid(x, y + 1))
        )
          edge.push(y * this.w + x)
    for (const i of edge) this.data[i] = pack(colour)
    return this
  }

  /** The same shape in one colour, for a flash or a shadow. */
  tinted(colour: Colour): Pix {
    const out = new Pix(this.w, this.h)
    this.data.forEach((value, i) => {
      if (value) out.data[i] = pack(colour)
    })
    return out
  }
}

export const ellipse =
  (cx: number, cy: number, rx: number, ry = rx): Shape =>
  (x, y) =>
    ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1

export const box =
  (x: number, y: number, w: number, h: number): Shape =>
  (px, py) =>
    px >= x && py >= y && px < x + w && py < y + h

export const both =
  (a: Shape, b: Shape): Shape =>
  (x, y) =>
    a(x, y) && b(x, y)

export const without =
  (a: Shape, b: Shape): Shape =>
  (x, y) =>
    a(x, y) && !b(x, y)

export type Point = readonly [number, number]

export function polygon(points: readonly Point[]): Shape {
  return (x, y) => {
    let inside = false
    for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
      const [ax, ay] = points[i] as Point
      const [bx, by] = points[j] as Point
      if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside
    }
    return inside
  }
}

/** A thick line with round ends through these points. */
export function stroke(points: readonly Point[], width: number): Shape {
  const reach = (width / 2) ** 2
  return (x, y) => {
    for (let i = 0; i < Math.max(1, points.length - 1); i++) {
      const [ax, ay] = points[i] as Point
      const [bx, by] = points[Math.min(i + 1, points.length - 1)] as Point
      const length = (bx - ax) ** 2 + (by - ay) ** 2
      const along =
        length && Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / length))
      if ((ax + along * (bx - ax) - x) ** 2 + (ay + along * (by - ay) - y) ** 2 <= reach)
        return true
    }
    return false
  }
}

/** The points along an SVG path that uses M, L, H, V, Q and C, such as Dot's limbs. */
export function trace(d: string, scale: number, dx = 0, dy = 0): Point[][] {
  const lines: Point[][] = []
  let line: Point[] = []
  let [x, y] = [0, 0]
  const add = () => line.push([x * scale + dx, y * scale + dy])
  for (const [, letter = '', rest = ''] of d.matchAll(/([a-z])([^a-z]*)/gi)) {
    const n = (rest.match(/-?[\d.]+/g) ?? []).map(Number)
    const local = letter === letter.toLowerCase()
    const command = letter.toUpperCase()
    const size = { M: 2, L: 2, H: 1, V: 1, Q: 4, C: 6 }[command] ?? 0
    for (let i = 0; i + size <= n.length && size > 0; i += size) {
      const at = (k: number, base: number) => (n[i + k] as number) + (local ? base : 0)
      if (command === 'M' && i === 0) {
        ;[x, y] = [at(0, x), at(1, y)]
        line = []
        lines.push(line)
      } else if (command === 'H') x = at(0, x)
      else if (command === 'V') y = at(0, y)
      else if (command === 'L' || command === 'M') [x, y] = [at(0, x), at(1, y)]
      else {
        const [x0, y0] = [x, y]
        const ctrl: Point[] = []
        for (let k = 0; k < size; k += 2) ctrl.push([at(k, x0), at(k + 1, y0)])
        const all: Point[] = [[x0, y0], ...ctrl]
        for (let step = 1; step < 12; step++) {
          let row = all
          while (row.length > 1)
            row = row.slice(1).map(([bx, by], k) => {
              const [ax, ay] = row[k] as Point
              return [ax + ((bx - ax) * step) / 12, ay + ((by - ay) * step) / 12] as Point
            })
          ;[x, y] = row[0] as Point
          add()
        }
        ;[x, y] = all.at(-1) as Point
      }
      add()
    }
  }
  return lines
}

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]
/** A colour from the ramp for a brightness of 0 to 1, with a checked edge between two. */
export function shade(ramp: Ramp, bright: number, x: number, y: number, mix = 0.5): Colour {
  const dither = ((BAYER[(y & 3) * 4 + (x & 3)] as number) / 16 - 0.47) * mix
  const i = Math.floor(bright * ramp.length + dither)
  return ramp[Math.max(0, Math.min(ramp.length - 1, i))] as Colour
}

/** Paint for something round, lit from the top left. */
export const ball =
  (cx: number, cy: number, rx: number, ry: number, ramp: Ramp, mix = 0.35) =>
  (x: number, y: number): Colour => {
    const nx = (x + 0.5 - cx) / rx
    const ny = (y + 0.5 - cy) / ry
    const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny))
    return shade(ramp, 0.2 + 0.72 * Math.max(0, -0.45 * nx - 0.62 * ny + 0.64 * nz), x, y, mix)
  }

/** Paint that goes from the ramp's light end at `from` to its dark end at `to`. */
export const slope =
  (axis: 'x' | 'y', from: number, to: number, ramp: Ramp, mix = 0.6) =>
  (x: number, y: number): Colour =>
    shade(ramp, 0.999 - ((axis === 'x' ? x : y) - from) / (to - from), x, y, mix)

/** The same "random" number for the same spot, every time. */
export function speck(x: number, y: number, salt = 0): number {
  let n = Math.imul(x + 101, 374761393) + Math.imul(y + 57, 668265263) + Math.imul(salt, 69069)
  n = Math.imul(n ^ (n >>> 13), 1274126177)
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296
}
