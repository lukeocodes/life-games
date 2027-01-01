import {
  body,
  curve,
  dice,
  dot,
  fill,
  type Joint,
  limb,
  line,
  type Mark,
  type Spot,
  shade,
} from './pen.ts'

/** What the animals drawn by rule have in common: legs, ears, eyes and hair. They all face right. */

export const INK = '#241f2b'
export const GLINT = '#f6eedb'

/** A body, a limb or a head with its shadow along the lower right */
export const solid = (
  shape: string,
  colour: string,
  [dx, dy]: [number, number] = [-2, -3],
  on?: Mark[],
): Mark => body(shape, colour, shade(colour, -0.28), dx, dy, on)

/** A leg that ends in a hoof. `top` is where it starts, and a hind one bends back at the hock. */
export function hoofed(
  x: number,
  top: number,
  [wide, thin]: [number, number],
  hind: boolean,
  colour: string,
  hoof: string,
  sock?: string,
): Mark[] {
  const joints: Joint[] = hind
    ? [
        [x, top, wide],
        [x - 9, top * 0.5, thin * 1.5],
        [x - 3, top * 0.26, thin],
        [x, -6, thin],
      ]
    : [
        [x, top, wide],
        [x + 1, top * 0.52, thin * 1.35],
        [x, top * 0.26, thin],
        [x + 1, -6, thin],
      ]
  const w = thin * 0.62
  return [
    solid(
      limb(joints),
      colour,
      [-2, -2],
      sock ? [line(`M${x - 2} ${top * 0.36}V0`, sock, thin * 2.4)] : [],
    ),
    fill(`M${x - w} -9L${x + w} -9L${x + w + 3} 0L${x - w - 1} 0Z`, hoof),
  ]
}

/** A leg that ends in a paw */
export function pawed(
  x: number,
  top: number,
  [wide, thin]: [number, number],
  hind: boolean,
  colour: string,
  sock?: string,
): Mark {
  const back = hind ? thin * 0.7 : 0
  return solid(
    limb([
      [x, top, wide],
      [x - back, top * 0.45, thin * 1.25],
      [x, -thin * 0.55, thin],
      [x + thin * 0.8, -thin * 0.42, thin * 0.84],
    ]),
    colour,
    [-2, -2],
    sock ? [fill(`M${x - 40} ${top * 0.34}h80V4h-80Z`, sock)] : [],
  )
}

/** An ear from its root to its tip, and how wide it is. A round one is as wide at the top. */
export function earAt(
  [x, y]: [number, number],
  [tx, ty]: [number, number],
  wide: number,
  colour: string,
  inside: string,
  round = false,
): Mark {
  const [dx, dy] = [tx - x, ty - y]
  const long = Math.hypot(dx, dy) || 1
  const [nx, ny] = [-dy / long, dx / long]
  const at = (along: number, across: number): Spot => [
    x + dx * along + nx * wide * across,
    y + dy * along + ny * wide * across,
  ]
  const shape = (k: number): string =>
    curve(
      round
        ? [
            at(-0.1, -0.35 * k),
            at(0.55, -0.62 * k),
            at(0.5 + 0.5 * k, 0),
            at(0.55, 0.62 * k),
            at(-0.1, 0.35 * k),
          ]
        : [
            at(-0.1, -0.4 * k),
            at(0.45, -0.55 * k),
            [...(at(0.4 + 0.6 * k, 0) as [number, number]), 'c'],
            at(0.45, 0.55 * k),
            at(-0.1, 0.4 * k),
          ],
    )
  return solid(shape(1), colour, [-1, -1], [fill(shape(0.58), inside)])
}

export const eyeAt = (x: number, y: number, r = 4): Mark[] => [
  dot(x, y, r, INK),
  dot(x + r * 0.35, y - r * 0.4, r * 0.32, GLINT),
]

/** Hair standing along a line, such as a mane. It's shorter at both ends, and `lean` is how far back it falls. */
export function hair(
  along: [number, number][],
  tall: number,
  lean: number,
  colour: string,
  width = 5,
): Mark {
  const steps: [number, number][] = []
  for (let i = 0; i < along.length - 1; i++) {
    const [[ax, ay], [bx, by]] = [along[i] as [number, number], along[i + 1] as [number, number]]
    const many = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / (width * 0.95)))
    for (let n = 0; n < many; n++)
      steps.push([ax + ((bx - ax) * n) / many, ay + ((by - ay) * n) / many])
  }
  const roll = dice(steps.length)
  const d = steps.map(([x, y], i) => {
    const long =
      (0.35 + 0.65 * Math.sin((Math.PI * (i + 0.5)) / steps.length)) * (0.85 + roll() * 0.3)
    return `M${Math.round(x)} ${Math.round(y)}l${Math.round(-lean * long)} ${Math.round(-tall * long)}`
  })
  return line(d.join(''), colour, width)
}

/** Put a head, drawn around where it joins the neck, in its place. */
export const headAt = (x: number, y: number, size: number, marks: Mark[], turn = 0): Mark => {
  const [cos, sin] = [Math.cos(turn) * size, Math.sin(turn) * size]
  return { move: [cos, sin, -sin, cos, x, y], marks }
}
