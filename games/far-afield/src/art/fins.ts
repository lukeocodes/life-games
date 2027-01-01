import { GLINT, INK, solid } from './limbs.ts'
import type { Look } from './look.ts'
import { curve, dice, dot, fill, line, type Mark, type Spot, shade } from './pen.ts'

/** What the fish have in common. They all face right, lying along 0. */

/** A fin through some points, with rays fanning across it */
export const finOf = (colour: string, points: Spot[], rays = ''): Mark =>
  solid(curve(points), colour, [-1, -2], rays ? [line(rays, shade(colour, -0.2), 1.6)] : [])

/** A tail, joined on at `x`. `reach` is how far back it goes, and `high` how far up and down. */
export function tailFin(
  kind: 'fork' | 'sickle' | 'fan',
  x: number,
  reach: number,
  high: number,
  colour: string,
): Mark {
  const end = x - reach
  if (kind === 'sickle')
    return finOf(colour, [
      [x + 8, 0],
      [x - reach * 0.4, -high * 0.5],
      [end, -high, 'c'],
      [x - reach * 0.45, 0],
      [end, high, 'c'],
      [x - reach * 0.4, high * 0.5],
    ])
  if (kind === 'fan')
    return finOf(
      colour,
      [
        [x + 10, 0],
        [x - reach * 0.4, -high * 0.8],
        [end, -high * 0.85],
        [end - 5, 0],
        [end, high * 0.85],
        [x - reach * 0.4, high * 0.8],
      ],
      `M${x} -2L${end} ${-high * 0.5}M${x} 0H${end}M${x} 2L${end} ${high * 0.5}`,
    )
  return finOf(
    colour,
    [
      [x + 10, 0],
      [x - reach * 0.5, -high * 0.72],
      [end, -high, 'c'],
      [end + reach * 0.12, -high * 0.45],
      [x - reach * 0.55, 0],
      [end + reach * 0.12, high * 0.45],
      [end, high, 'c'],
      [x - reach * 0.5, high * 0.72],
    ],
    `M${x} -2L${end + 6} ${-high * 0.7}M${x} 2L${end + 6} ${high * 0.7}`,
  )
}

/** A fin that runs along the back or the belly, with spines if it's `sharp` */
export function ridge(
  from: [number, number],
  to: [number, number],
  tall: number,
  colour: string,
  sharp = false,
): Mark {
  const [[ax, ay], [bx, by]] = [from, to]
  const many = Math.max(3, Math.round(Math.abs(bx - ax) / 11))
  const at = (t: number, up: number) => `${ax + (bx - ax) * t} ${ay + (by - ay) * t - up}`
  let d = `M${at(0, -tall * 0.3)}`
  for (let i = 0; i <= many; i++) {
    const t = i / many
    // Highest near the head, which is the end it goes to
    const high = tall * (0.45 + 0.55 * Math.sin(Math.PI * (0.12 + t * 0.72)))
    d += `L${at(t, high)}`
    if (sharp && i < many) d += `L${at(t + 0.5 / many, high * 0.72)}`
  }
  return fill(`${d}L${at(1, -tall * 0.3)}Z`, colour)
}

/** An eye, its gill and its mouth. `mouth` is how long it is, and how far down it turns. */
export const faceOf = (
  [x, y]: [number, number],
  r: number,
  nose: [number, number],
  mouth: [number, number],
  skin: string,
): Mark[] => [
  dot(x, y, r, GLINT),
  dot(x + 0.5, y, r * 0.6, INK),
  line(`M${nose[0] - 2} ${nose[1]}l${-mouth[0]} ${mouth[1]}`, shade(skin, -0.45), 2.2),
]
export const gill = (x: number, top: number, bottom: number, skin: string): Mark =>
  line(`M${x} ${top}Q${x - 12} ${(top + bottom) / 2} ${x} ${bottom}`, shade(skin, -0.25), 2.4)

/** What's on a fish's side, between two places along it. `half` is how deep it is from the middle. */
export function flank(
  look: Look,
  [from, to]: [number, number],
  half: number,
  dark: string,
  fin: string,
): Mark[] {
  const marks: Mark[] = []
  const long = to - from
  const roll = dice(Math.round(long + half))
  if (look.has('spots')) {
    let d = ''
    for (let i = 0; i < 44; i++) {
      const mark = dot(from + roll() * long, -half + roll() * half * 1.45, 1.7 + roll() * 2, dark)
      if ('d' in mark) d += mark.d
    }
    marks.push(fill(d, dark))
  }
  if (look.has('bars')) {
    let d = ''
    for (let x = from + long * 0.1; x < to; x += long * 0.15)
      d += `M${x} ${-half - 6}q5 ${half} -1 ${half * 1.6}`
    marks.push(line(d, dark, long * 0.05))
  }
  if (look.has('stripes')) {
    let d = ''
    for (const y of [-0.62, -0.22, 0.18, 0.56])
      d += `M${from} ${y * half * 0.6}Q${from + long * 0.5} ${y * half * 1.5} ${to} ${y * half}`
    marks.push(line(d, fin, 3.6))
  }
  if (look.has('band'))
    marks.push(line(`M${from - 20} 0Q${from + long * 0.5} -4 ${to + 20} 0`, fin, half * 0.34))
  if (look.has('scales')) {
    let d = ''
    for (let y = -half, row = 0; y < half; y += 9, row++)
      for (let x = from + (row % 2) * 6; x < to; x += 12) d += `M${x} ${y}q7 4.5 0 9`
    marks.push(line(d, shade(dark, 0.15), 1.4))
  }
  return marks
}

/** The paler side of a fish, below a line from its tail to its nose */
export const paler = (colour: string, tail: number, nose: number, high = 0): Mark =>
  fill(
    `M${tail - 20} ${high}Q${(tail + nose) / 2} ${high - 12} ${nose + 20} ${high}V120H${tail - 20}Z`,
    colour,
  )
