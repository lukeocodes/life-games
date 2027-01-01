import { curve, dot, fill, type Joint, line, type Mark, type Spot } from './pen.ts'

/** Where something is on the screen: how far to their left, how high, and how far in front */
type At = (left: number, up: number, out: number, tilt?: number) => [number, number]
type View = { front: number; side: number; at: At; near: (left: number, out: number) => number }
type Layer = { near: number; marks: Mark[] }

/** How much higher someone is on the saddle than on their feet */
export const LIFT = 10
/** How many parts a turn of the pedals is drawn in */
export const TURNS = 8
const [TYRE, METAL, FRAME] = ['#2f2d35', '#9aa1a6', '#c8431f']
const [PEDALS, CRANK] = [{ up: 14, out: 4 }, 6.5]
const HIP = 46

/** Seen from above a little, so what's near the ground spreads out more, as people's feet do. */
const placed =
  ({ at }: View) =>
  (left: number, up: number, out: number) =>
    at(left, up, out, 0.35 - 0.25 * Math.min(1, up / 50))
const angleOf = (ride: number) => (-ride * 2 * Math.PI) / TURNS

/** Where a knee and a foot are as they pedal. Standing still, the foot nearest us is on the ground. */
export function pedalling(view: View, left: number, ride: number) {
  const nearest = view.side > 0 ? -1 : 1
  const down = ride === 0 && Math.sign(left) === nearest
  const angle = angleOf(ride) + (left > 0 ? Math.PI : 0)
  const foot = down
    ? { left: left + nearest * 7, up: 0, out: 2 }
    : { left, up: PEDALS.up + CRANK * Math.sin(angle), out: PEDALS.out + CRANK * Math.cos(angle) }
  // The knee's out in front of a line from hip to ankle, by as much as their leg has to fold
  const ankle = foot.up + 4
  const half = Math.hypot(foot.out, HIP - ankle) / 2
  const bent = Math.sqrt(Math.max(4, 18.5 ** 2 - half ** 2))
  const knee = {
    left: (left + foot.left) / 2,
    up: (HIP + ankle) / 2 + (bent * foot.out) / (half * 2),
    out: foot.out / 2 + (bent * (HIP - ankle)) / (half * 2),
  }
  const put = placed(view)
  const joint = (at: typeof foot, up: number, wide: number): Joint => [
    ...put(at.left, at.up + up, at.out),
    wide,
  ]
  return { knee, foot, joint, put, hip: { left: left * 0.9, up: HIP, out: 0 } }
}

/** Where each hand goes, from the ground. In a wheelchair they turn the wheel by hand. */
export const grip = (ride: number, chair: boolean) => {
  const angle = angleOf(ride)
  return chair
    ? { left: 9, up: 46 + 4 * Math.sin(angle), out: 24 + 4 * Math.cos(angle) }
    : { left: 12, up: 56, out: 16 }
}

function wheel(view: View, out: number, r: number, ride: number): Mark[] {
  const put = placed(view)
  const rim = (angle: number, far = r) =>
    put(0, r + far * Math.sin(angle), out + far * Math.cos(angle))
  const round = Array.from({ length: 12 }, (_, i): Spot => rim((i * Math.PI) / 6))
  // Each spoke goes right across, and there are three
  const spokes = [0, 1, 2].map((i) => {
    const angle = (i * Math.PI) / 3 + angleOf(ride) / 3
    return `M${rim(angle).join(' ')}L${rim(angle + Math.PI).join(' ')}`
  })
  const [x, y] = put(0, r, out)
  const open = Math.abs(view.side)
  return [
    ...(open > 0.5 ? [line(spokes.join(''), METAL, 1)] : []),
    { stroke: TYRE, d: curve(round), width: open > 0.5 ? 3.4 : 5 },
    dot(x, y, 2, METAL),
  ]
}

const path = (points: [number, number][]) => `M${points.map((each) => each.join(' ')).join('L')}`

/** The handlebars, to go between their body and their hands */
export function bars(view: View, ride: number, chair: boolean): Mark[] {
  const put = placed(view)
  const { left, up, out } = grip(ride, chair)
  if (chair) return [line(path([put(-left - 2, up, out), put(left + 2, up, out)]), TYRE, 3.4)]
  const bar = [-left - 1, -6, 6, left + 1].map((x) =>
    put(x, Math.abs(x) > 6 ? up : 58, Math.abs(x) > 6 ? out : 20),
  )
  const lamp = put(0, 51, 23)
  return [
    line(path([put(0, 44, 19.5), put(0, 58, 20)]), METAL, 3.2),
    line(path(bar), TYRE, 3.4),
    ...(view.front > -0.3 ? [dot(...lamp, 3.4, TYRE), dot(...lamp, 2.1, '#fff3c4')] : []),
  ]
}

/** A bicycle, in layers so that their legs can go either side of it */
export function bicycle(view: View, ride: number): Layer[] {
  const put = placed(view)
  const [back, seat, crank, neck, hub] = [
    put(0, 15, -23),
    put(0, 42, -1),
    put(0, PEDALS.up, PEDALS.out),
    put(0, 38, 20),
    put(0, 15, 25),
  ]
  const turn = angleOf(ride)
  const pedal = (left: number): Layer => {
    const way = left > 0 ? -1 : 1
    const [up, out] = [
      PEDALS.up + way * CRANK * Math.sin(turn),
      PEDALS.out + way * CRANK * Math.cos(turn),
    ]
    return {
      near: view.near(left / 2, 0),
      marks: [
        line(path([put(left / 3, PEDALS.up, PEDALS.out), put(left / 3, up, out)]), METAL, 2.4),
        line(path([put(left / 3, up, out), put(left * 1.5, up, out)]), TYRE, 2.8),
      ],
    }
  }
  const [x, y] = put(0, 44, -1)
  const [wide, [rx, ry]] = [Math.hypot(5 * view.front, 9 * view.side), put(0, 37, -7)]
  return [
    { near: view.near(0, -23), marks: wheel(view, -23, 15, ride) },
    { near: view.near(0, 25) - 0.1, marks: wheel(view, 25, 15, ride) },
    { near: view.near(0, 25), marks: [line(path([neck, hub]), FRAME, 3.2)] },
    {
      near: 0,
      marks: [
        line(`${path([back, seat, neck, crank, back])}${path([crank, seat])}`, FRAME, 3.4),
        line(path([neck, put(0, 46, 19.5)]), FRAME, 4),
        dot(...crank, 3.6, METAL),
        fill(`M${x - wide} ${y - 2}h${wide * 2}l-2 5h${-wide * 2 + 4}z`, TYRE),
      ],
    },
    pedal(6),
    pedal(-6),
    ...(view.front < -0.3
      ? [{ near: view.near(0, -24), marks: [dot(rx, ry, 2.4, '#e8403a')] }]
      : []),
  ]
}

/** What clips to the front of a wheelchair: a wheel that's turned by hand */
export function handcycle(view: View, ride: number): Mark[] {
  const put = placed(view)
  const crank = put(0, 46, 24)
  return [
    ...wheel(view, 36, 12, ride),
    line(path([put(0, 22, 8), put(0, 26, 30)]), FRAME, 3.2),
    line(path([put(0, 12, 36), crank]), FRAME, 3.6),
    dot(...crank, 3.8, METAL),
  ]
}
