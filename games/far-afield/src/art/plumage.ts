import { eyeAt, GLINT, INK, solid } from './limbs.ts'
import type { Look } from './look.ts'
import {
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

/** What the birds have in common: colours, feet, bills and something to perch on. They all face right. */

export { eyeAt, GLINT, INK }

type Feathers = {
  back: string
  belly: string
  head: string
  wing: string
  bill: string
  legs: string
  /** One more colour, for what only some kinds have */
  more: string
}
export const feathers = (colours: string[]): Feathers => {
  const [
    back = '#765',
    belly = '#dcb',
    head = back,
    wing = back,
    bill = '#333',
    legs = '#654',
    more = back,
  ] = colours
  return { back, belly, head, wing, bill, legs, more }
}

/** Anything drawn on the breast or the back */
export function markings(
  look: Look,
  dark: string,
  left: number,
  top: number,
  wide: number,
  tall: number,
) {
  const marks: Mark[] = []
  const roll = dice(wide + tall)
  if (look.has('spots')) {
    let dots = ''
    for (let i = 0; i < 34; i++) {
      const [x, y, r] = [left + roll() * wide, top + roll() * tall, 1.3 + roll() * 1.3]
      dots += `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`
    }
    marks.push(fill(dots, dark))
  }
  if (look.has('bars')) {
    let bars = ''
    for (let y = top; y < top + tall; y += 7) bars += `M${left} ${y}q${wide / 2} 6 ${wide} 0`
    marks.push(line(bars, dark, 1.8))
  }
  return marks
}

export const roundHead = (x: number, y: number, r: number) =>
  curve([
    [x - r, y + 3],
    [x - r * 0.7, y - r * 0.75],
    [x + r * 0.15, y - r],
    [x + r * 0.9, y - r * 0.45],
    [x + r, y + r * 0.3],
    [x + r * 0.4, y + r],
    [x - r * 0.6, y + r * 1.05],
  ])

/** Part of a bird that's another colour, kept inside whatever it's drawn on */
export const patch = (colour: string, ...points: Spot[]): Mark => fill(curve(points), colour)

/** A tail, a neck or a bill, from its root to its tip */
export const taper = (colour: string, ...joints: Joint[]): Mark =>
  solid(limb(joints), colour, [-1, -2])

/** Two legs that end in toes, or in a web for a bird that swims */
export function feet(
  [far, near]: [number, number],
  top: number,
  colour: string,
  width: number,
  toe = 12,
  web = false,
): Mark[] {
  const leg = (x: number, tint: string): Mark[] =>
    web
      ? [
          line(`M${x} ${top}V-2`, tint, width),
          fill(`M${x - 4} 0L${x} -6L${x + toe} -1L${x + toe} 1Z`, tint),
        ]
      : [line(`M${x} ${top}V-1M${x - toe * 0.4} -1H${x + toe}`, tint, width)]
  return [...leg(far, shade(colour, -0.2)), ...leg(near, colour)]
}

/** Two long legs with a knee that bends back */
export function stilts(
  [far, near]: [number, number],
  top: number,
  colour: string,
  width: number,
  toe = 14,
): Mark[] {
  const leg = (x: number, tint: string) =>
    line(`M${x} ${top}L${x - 4} ${top * 0.52}L${x} -2M${x - toe * 0.35} -2H${x + toe}`, tint, width)
  return [leg(far, shade(colour, -0.2)), leg(near, colour)]
}

/** A branch to sit on. `down` is how far a post under it goes, for a bird that isn't up a tree. */
export const branch = (from: number, to: number, down = 0): Mark[] => [
  ...(down
    ? [line(`M${to - 18} 6Q${to - 22} ${down * 0.5} ${to - 18} ${down - 5}`, '#5d3f2d', 11)]
    : []),
  line(`M${from} 7Q${(from + to) / 2} 1 ${to} 5`, '#6d4a34', 9),
]
/** The toes round it */
export const toes = (x: number, colour: string, width = 4): Mark =>
  line(`M${x} -7V4M${x + 7} -7V4M${x + 17} -7V4M${x + 24} -7V4`, colour, width)

/** What a bird floats on */
export const ripples = (from: number, many: number): Mark =>
  line(`M${from} 2q12 -7 24 0${'t24 0'.repeat(many - 1)}`, '#e9f3f5', 3)

/** An eye, with a paler ring on a dark head so it can still be seen */
export function eyeOn(head: string, x: number, y: number, r = 3): Mark[] {
  const dark = Number.parseInt(shade(head, 0).slice(3, 5), 16) < 70
  return [...(dark ? [dot(x, y, r * 1.45, shade(head, 0.35))] : []), ...eyeAt(x, y, r)]
}
