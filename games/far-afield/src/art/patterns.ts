import { at } from '../world/random.ts'
import { type Box, boxOf } from './box.ts'
import type { Look } from './look.ts'
import {
  curve,
  dot,
  fill,
  type Joint,
  line,
  type Mark,
  type Palette,
  type Spot,
  shade,
} from './pen.ts'

/** What a pattern's drawn in if nobody says */
export const PATTERN_INK = '#241f2b'

/** One pattern, over a box. `u` is about how far apart its marks are. */
type Weave = (box: Box, u: number, colour: string) => Mark[]

/** Every place on a grid that reaches the box, each nudged a little. It's one grid for the whole
 * animal, so a pattern carries on from its body to its legs. */
function* places(
  [left, top, right, bottom]: Box,
  gap: number,
): Generator<[number, number, number]> {
  for (let j = Math.floor(top / gap) - 1; j <= bottom / gap + 1; j++)
    for (let i = Math.floor(left / gap) - 1; i <= right / gap + 1; i++) {
      const by = at(7, i, j)
      yield [
        (i + (j % 2 ? 0.5 : 0) + ((by % 64) / 64 - 0.5) * 0.45) * gap,
        (j + (((by >>> 8) % 64) / 64 - 0.5) * 0.45) * gap,
        by >>> 16,
      ]
    }
}

/** Stripes go across whatever they're on: down a body, and round a leg. */
const stripes =
  (gap: number, thick: number): Weave =>
  ([left, top, right, bottom], u, colour) => {
    const [wide, high] = [right - left, bottom - top]
    const step = gap * u
    let d = ''
    if (high > wide * 1.15)
      for (let y = Math.floor(top / step) * step; y < bottom + step; y += step)
        d += `M${left - 2} ${y}Q${left + wide / 2} ${y + step * 0.5} ${right + 2} ${y - step * 0.1}`
    else
      for (let x = Math.floor(left / step) * step; x < right + step; x += step)
        d += `M${x} ${top - 2}Q${x + step * 0.7} ${top + high * 0.5} ${x - step * 0.2} ${bottom + 2}`
    return [line(d, colour, thick * u)]
  }

const circles =
  (gap: number, size: number): Weave =>
  (box, u, colour) => {
    let d = ''
    for (const [x, y, by] of places(box, gap * u)) {
      const mark = dot(x, y, size * u * (0.75 + (by % 32) / 64), colour)
      if ('d' in mark) d += mark.d
    }
    return [fill(d, colour)]
  }

const WEAVES: Record<string, Weave> = {
  stripes: stripes(1.15, 0.44),
  'fine-stripes': stripes(0.6, 0.2),
  bands: stripes(2.6, 1.15),
  spots: circles(1.05, 0.27),
  speckles: circles(0.55, 0.09),
  rosettes: (box, u, colour) => {
    let [rings, middles] = ['', '']
    for (const [x, y, by] of places(box, 1.4 * u)) {
      const r = u * (0.38 + (by % 32) / 220)
      // Two halves that don't quite meet
      const turn = ((by >>> 5) % 64) / 10
      for (const from of [turn, turn + Math.PI]) {
        const [a, b] = [from, from + 2.3]
        rings += `M${x + r * Math.cos(a)} ${y + r * Math.sin(a)}Q${x + 1.75 * r * Math.cos((a + b) / 2)} ${y + 1.75 * r * Math.sin((a + b) / 2)} ${x + r * Math.cos(b)} ${y + r * Math.sin(b)}`
      }
      const middle = dot(x, y, r * 0.75, colour)
      if ('d' in middle) middles += middle.d
    }
    return [{ fill: colour, d: middles, alpha: 0.35 }, line(rings, colour, 0.24 * u)]
  },
  patches: (box, u, colour) => {
    let d = ''
    for (const [x, y, by] of places(box, 2.5 * u)) {
      const points = Array.from({ length: 7 }, (_, i): Spot => {
        const r = u * (0.6 + (at(by, i, 3) % 64) / 95)
        const turn = (i / 7) * Math.PI * 2
        return [x + r * 1.2 * Math.cos(turn), y + r * Math.sin(turn)]
      })
      d += curve(points)
    }
    return [fill(d, colour)]
  },
  net: ([left, top, right, bottom], u, colour) => {
    // Bricks with their corners nudged, which leaves crooked lines between them
    const [wide, high] = [1.7 * u, 1.45 * u]
    const corner = (i: number, j: number): [number, number] => {
      const by = at(11, i, j)
      return [
        (i / 2 + ((by % 64) / 64 - 0.5) * 0.34) * wide,
        (j + (((by >>> 8) % 64) / 64 - 0.5) * 0.4) * high,
      ]
    }
    let d = ''
    for (let j = Math.floor(top / high) - 1; j <= bottom / high + 1; j++)
      for (let k = Math.floor(left / wide) - 1; k <= right / wide + 1; k++) {
        const i = k * 2 + (j & 1)
        const all = [
          corner(i, j),
          corner(i + 1, j),
          corner(i + 2, j),
          corner(i + 2, j + 1),
          corner(i + 1, j + 1),
          corner(i, j + 1),
        ]
        const [x, y] = [0, 1].map((k) => all.reduce((sum, each) => sum + (each[k] ?? 0), 0) / 6)
        d += `M${all.map((p) => `${(x ?? 0) + (p[0] - (x ?? 0)) * 0.84} ${(y ?? 0) + (p[1] - (y ?? 0)) * 0.84}`).join('L')}Z`
      }
    return [fill(d, colour)]
  },
  scales: ([left, top, right, bottom], u, colour) => {
    const step = 0.8 * u
    let d = ''
    for (let j = Math.floor(top / step) - 1; j <= bottom / step + 1; j++)
      for (let i = Math.floor(left / step) - 1; i <= right / step + 1; i++) {
        const x = (i + (j & 1) / 2) * step
        d += `M${x} ${j * step}q${step / 2} ${step * 1.1} ${step} 0`
      }
    return [line(d, colour, 0.13 * u)]
  },
}
export const PATTERNS = Object.keys(WEAVES)

/** The pattern each of these was drawn with, to take it off or put another in its place */
const OWN: Record<string, (mark: Mark) => boolean> = {
  zebra: (mark) => 'stroke' in mark,
  grevy: (mark) => 'stroke' in mark,
  leopard: (mark) => 'd' in mark && ['~0', '~1'].includes(mark.d),
  cheetah: (mark) => 'd' in mark && mark.d === '~2',
  giraffe: (mark) => 'fill' in mark && ['girB', 'girBD'].includes(mark.fill),
}

/** Some patterns were drawn by hand for one body, so anything else with that body has them too */
const HORSES = ['pony', 'zebra', 'grevy']
const CATS = ['lion', 'lioness', 'leopard', 'cheetah']
const BY_HAND: Record<string, { on: string[]; from: string }> = {
  stripes: { on: HORSES, from: 'zebra' },
  'fine-stripes': { on: HORSES, from: 'grevy' },
  rosettes: { on: CATS, from: 'leopard' },
}

/** Which hue a colour is, and how strong, whatever its light */
const hueOf = (colour: string) => {
  const n = Number.parseInt(colour.slice(1, 7), 16)
  const parts = [n >> 16, (n >> 8) & 255, n & 255]
  const most = Math.max(...parts, 1)
  return parts.map((part) => part / most)
}
const long = (colour: string) =>
  colour.length === 4 ? colour.replace(/[^#]/g, '$&$&') : colour.slice(0, 7)

/** Put a pattern on everything in a drawing that's the colour of its coat. */
export function patterned(
  marks: Mark[],
  shape: string,
  look: Look,
  palette: Palette,
  drawings: Record<string, Mark[]>,
): Mark[] {
  const kind = look.kind('pattern')
  if (!kind || kind === 'own') return marks
  const own = OWN[shape]
  const plain = own ? without(marks, own) : marks
  const weave = WEAVES[kind]
  if (!weave) return plain
  const ink = look.kind('pattern-colour') || PATTERN_INK
  const size = look.size('pattern-size', 1)

  const hand = BY_HAND[kind]
  if (size === 1 && hand?.on.includes(shape)) {
    const theirs = OWN[hand.from]
    const found = new Map<string, Mark[]>()
    for (const each of bodiesIn(drawings[hand.from] ?? []))
      found.set(each.body.join(''), each.over?.filter((mark) => theirs?.(mark)) ?? [])
    const all = [...found.values()]
    // The spots of a leopard are one big sheet, so they fit any part of a cat
    const sheet = kind === 'rosettes' ? all[0] : undefined
    const tint = (mark: Mark): Mark =>
      'stroke' in mark
        ? { ...mark, stroke: mark.stroke === 'ink2' ? shade(ink, 0.2) : ink }
        : { ...mark, fill: ink, alpha: 0.35 }
    const added = onto(
      plain,
      (each) => (sheet ?? found.get(each.body.join('')) ?? []).map(tint),
      true,
    )
    if (all.length) return added
  }

  const bodies = bodiesIn(plain)
  const boxFor = (each: Body) => boxOf([fill(each.body.join(''), '')])
  let [most, coat, across] = [0, '', 0]
  for (const each of bodies) {
    const [left, top, right, bottom] = boxFor(each)
    const area = (right - left) * (bottom - top)
    if (area > most) [most, coat, across] = [area, each.fill, Math.max(right - left, bottom - top)]
  }
  const paint = (name: string) => long(palette[name] ?? name)
  const wanted = hueOf(paint(coat))
  const matches = (each: Body) =>
    hueOf(paint(each.fill)).every((part, i) => Math.abs(part - (wanted[i] ?? 0)) < 0.13)
  return onto(plain, (each) =>
    matches(each) ? weave(boxFor(each), (across / 13) * size, ink) : [],
  )
}

type Body = Extract<Mark, { body: string[] }>
const bodiesIn = (marks: Mark[]): Body[] =>
  marks.flatMap((mark) => ('body' in mark ? [mark] : 'marks' in mark ? bodiesIn(mark.marks) : []))
const without = (marks: Mark[], gone: (mark: Mark) => boolean): Mark[] =>
  marks.map((mark) =>
    'body' in mark && mark.over
      ? { ...mark, over: mark.over.filter((each) => !gone(each)) }
      : 'marks' in mark
        ? { ...mark, marks: without(mark.marks, gone) }
        : mark,
  )
/** Add to each body, under whatever's on it already, such as a pale belly, or on top of it. */
const onto = (marks: Mark[], add: (each: Body) => Mark[], top = false): Mark[] =>
  marks.map((mark) => {
    // A head that moves on its own keeps its pale nose
    if ('marks' in mark) return { ...mark, marks: onto(mark.marks, add) }
    if (!('body' in mark)) return mark
    const more = add(mark)
    if (!more.length) return mark
    if (top) return { ...mark, over: [...(mark.over ?? []), ...more] }
    return mark.inner
      ? { ...mark, inner: [...more, ...mark.inner] }
      : { ...mark, over: [...more, ...(mark.over ?? [])] }
  })

/** Where horns go on each hand-drawn head, and how big they are */
const HEADS: Record<string, [x: number, y: number, size: number]> = {
  pony: [190, -188, 0.9],
  zebra: [190, -188, 0.9],
  grevy: [190, -188, 0.9],
  lion: [190, -126, 0.8],
  lioness: [190, -126, 0.8],
  leopard: [190, -126, 0.8],
  cheetah: [191, -143, 0.65],
  hind: [236, -232, 1],
  fox: [160, -80, 0.6],
  badger: [142, -40, 0.45],
  squirrel: [60, -68, 0.4],
  hedgehog: [104, -22, 0.35],
}
export const HORNED = Object.keys(HEADS)
/** Horns for a hand-drawn animal. They go behind it, so its head covers where they start. */
export function hornsOn(shape: string, horns: Mark[]): Mark[] {
  const [x, y, size] = HEADS[shape] ?? [0, 0, 0]
  return size && horns.length ? [{ move: [size, 0, 0, size, x, y], marks: horns }] : []
}

/** A single horn, straight up from the forehead */
export const SINGLE: Joint[] = [
  [8, -14, 11],
  [16, -44, 7],
  [24, -80, 1.5],
]
