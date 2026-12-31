import { at } from '../world/random.ts'

/** A drawing is a list of strokes and fills in named colours, so a palette can recolour it. */
export type Mark =
  | { fill: string; d: string }
  | { stroke: string; d: string; width: number }
  /** A flat shape with one shadow along its lower right */
  | { fill: string; shade: string; body: string[]; dx: number; dy: number }
export type Palette = Record<string, string>

/** `'c'` makes a point a corner. */
export type Spot = [number, number, 'c'?]
/** x, y and how wide the limb is there */
export type Joint = [number, number, number]

/** A different number from 0 to 1 each time, but the same ones for the same seed. */
export function dice(seed: number): () => number {
  let n = 0
  return () => at(seed, n++, 7) / 2 ** 32
}

const short = (n: number) => Math.round(n * 10) / 10

/** A smooth line through some points. */
export function curve(points: Spot[], closed = true, tension = 0.5): string {
  const n = points.length
  const point = (i: number) =>
    points[closed ? (i + n) % n : Math.max(0, Math.min(n - 1, i))] as Spot
  const k = tension / 3
  let d = `M${short(point(0)[0])} ${short(point(0)[1])}`
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const [a, b, c, e] = [point(i - 1), point(i), point(i + 1), point(i + 2)]
    const one = b[2] ? b : [b[0] + (c[0] - a[0]) * k, b[1] + (c[1] - a[1]) * k]
    const two = c[2] ? c : [c[0] - (e[0] - b[0]) * k, c[1] - (e[1] - b[1]) * k]
    d += `C${[...one.slice(0, 2), ...two.slice(0, 2), c[0], c[1]].map((v) => short(Number(v))).join(' ')}`
  }
  return d + (closed ? 'Z' : '')
}

/** A tapered limb, such as a branch or an arm. A flat one ends square, like a foot. */
export function limb(joints: Joint[], flat = false): string {
  const joint = (i: number) => joints[Math.max(0, Math.min(joints.length - 1, i))] as Joint
  const spline = (a: number, b: number, c: number, d: number, t: number) =>
    0.5 *
    (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3)
  const line: Joint[] = []
  for (let i = 0; i < joints.length - 1; i++)
    for (let step = 0; step < 3; step++)
      line.push(
        [0, 1, 2].map((k) =>
          spline(
            joint(i - 1)[k] as number,
            joint(i)[k] as number,
            joint(i + 1)[k] as number,
            joint(i + 2)[k] as number,
            step / 3,
          ),
        ) as Joint,
      )
  line.push(joint(joints.length - 1))
  const last = line.length - 1
  const across = line.map((_, i): [number, number] => {
    if (flat && i >= last - 1) return [-1, 0]
    const a = line[Math.max(0, i - 1)] as Joint
    const b = line[Math.min(last, i + 1)] as Joint
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
    return [-(b[1] - a[1]) / long, (b[0] - a[0]) / long]
  })
  const side = (sign: number) =>
    line.map(([x, y, w], i): Spot => {
      const [nx, ny] = across[i] as [number, number]
      return [x + (sign * nx * w) / 2, y + (sign * ny * w) / 2]
    })
  const cap = (i: number, sign: number): Spot => {
    const [x, y, w] = line[i] as Joint
    const [nx, ny] = across[i] as [number, number]
    return [x + (sign * ny * w) / 2.2, y - (sign * nx * w) / 2.2]
  }
  const left = side(1)
  const right = side(-1).reverse()
  if (flat) {
    left[last]?.push('c')
    right[0]?.push('c')
  } else left.push(cap(last, 1))
  return curve([...left, ...right, cap(0, -1)])
}

export const fill = (d: string, colour: string): Mark => ({ fill: colour, d })
export const line = (d: string, colour: string, width: number): Mark => ({
  stroke: colour,
  d,
  width,
})
export const body = (
  shapes: string | string[],
  colour: string,
  shade: string,
  dx: number,
  dy: number,
): Mark => ({ fill: colour, shade, body: [shapes].flat(), dx, dy })
export const dot = (x: number, y: number, r: number, colour: string, ry = r): Mark =>
  fill(`M${x - r} ${y}a${r} ${ry} 0 1 0 ${2 * r} 0a${r} ${ry} 0 1 0 ${-2 * r} 0z`, colour)

export function paint(
  context: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  marks: Mark[],
  palette: Palette,
) {
  const colour = (name: string) => palette[name] ?? '#f0f'
  context.lineCap = 'round'
  context.lineJoin = 'round'
  for (const mark of marks) {
    if ('body' in mark) {
      const shape = new Path2D(mark.body.join(''))
      context.save()
      context.clip(shape)
      context.fillStyle = colour(mark.shade)
      context.fill(shape)
      context.translate(mark.dx, mark.dy)
      context.fillStyle = colour(mark.fill)
      context.fill(shape)
      context.restore()
    } else if ('fill' in mark) {
      context.fillStyle = colour(mark.fill)
      context.fill(new Path2D(mark.d))
    } else {
      context.strokeStyle = colour(mark.stroke)
      context.lineWidth = mark.width
      context.stroke(new Path2D(mark.d))
    }
  }
}
