import type { Look } from './look.ts'
import type { Season } from './palette.ts'
import {
  body,
  dice,
  dot,
  fill,
  type Joint,
  limb,
  line,
  type Mark,
  type Palette,
  shade,
} from './pen.ts'
import { isTime, isWinter, mix } from './plants.ts'

/**
 * Grasses, reeds, flowers and ferns. A grass is base blades and a base head, as in
 * `grass blades=arching head=plume`. A flower is a base stem, leaves and head, as in
 * `flower stem=arching leaves=blade head=bell`. Every choice is listed in `shapes.ts`.
 */

type Roll = () => number
type Tip = { x: number; y: number; lean: number; root: number }

/** How high a usual one is, and half as wide as it is */
const USUAL: Record<string, [number, number]> = { grass: [52, 38], flower: [44, 34] }
/** What leaves fade to, and how far */
const FADE: Partial<Record<Season, [string, number]>> = {
  spring: ['#b6dc5a', 0.28],
  autumn: ['#b08d45', 0.42],
  winter: ['#a49a68', 0.5],
  snow: ['#c3c2a8', 0.6],
  dry: ['#cba24b', 0.6],
}

function coloursFor(colours: string[], season?: Season): Palette {
  const [stem = '#5f8038', leaf = '#5f9a3f', bloom = '#fbf4e4', middle = '#f3c145', turned = ''] =
    colours
  const [to, much] = (season && FADE[season]) ?? ['#000000', 0]
  const now = season === 'autumn' && turned ? turned : mix(leaf, to, much)
  return {
    stem: mix(stem, to, much),
    leaf: now,
    leafS: mix(shade(now, -0.26), '#1d4a44', isWinter(season) || season === 'dry' ? 0.06 : 0.2),
    leafL: mix(now, '#f2f08a', 0.34),
    bloom,
    bloomS: shade(bloom, -0.2),
    bloomL: mix(bloom, '#ffffff', 0.45),
    middle,
    middleS: shade(middle, -0.28),
  }
}

const n1 = (n: number) => Math.round(n * 10) / 10

/** A lot of blades, or stalks, as one line */
function blades(roll: Roll, many: number, high: number, wide: number, bend: number, droop = 0) {
  let d = ''
  for (let i = 0; i < many; i++) {
    const x = (roll() - 0.5) * 2 * wide * 0.72
    const tall = high * (0.62 + roll() * 0.4)
    const lean = (roll() - 0.5) * bend + (x / wide) * bend * 0.45
    const top = -tall * (1 - (droop * Math.abs(lean)) / bend)
    d += `M${n1(x)} 0Q${n1(x + lean * 0.25)} ${n1(-tall * 0.85)} ${n1(x + lean)} ${n1(top)}`
  }
  return d
}

/** Stalks that hold something up, from left to right */
function stalks(roll: Roll, many: number, high: number, wide: number, bend: number): Tip[] {
  return Array.from({ length: many }, (_, i) => {
    const root = (((i + 0.5) / many) * 2 - 1) * wide * 0.62 + (roll() - 0.5) * 6
    const lean = (root / wide) * 9 + (roll() - 0.5) * bend
    return { root, x: root + lean, y: -high * (0.72 + roll() * 0.34), lean }
  }).sort((a, b) => a.y - b.y)
}
const stalkLine = (tips: Tip[], colour: string, width: number) =>
  line(
    tips
      .map(({ root, x, y }) => `M${n1(root)} 0Q${n1(root)} ${n1(y * 0.6)} ${n1(x)} ${n1(y)}`)
      .join(''),
    colour,
    width,
  )

// Heads of grass, each at the tip of its stalk

const HEADS: Record<string, (tip: Tip, roll: Roll) => Mark[]> = {
  plume: ({ x, y, lean }) => {
    const joints: Joint[] = [
      [x - lean * 0.1, y + 7, 2],
      [x + lean * 0.1, y - 3, 7.5],
      [x + lean * 0.45, y - 13, 5],
      [x + lean * 0.9 + 2, y - 20, 1.4],
    ]
    return [
      body(limb(joints), 'bloom', 'bloomS', -1.3, -0.8),
      line(`M${n1(x)} ${n1(y + 2)}L${n1(x + lean * 0.5)} ${n1(y - 13)}`, 'bloomL', 1.3),
    ]
  },
  spike: ({ x, y, lean }) => [
    fill(
      limb([
        [x, y + 6, 3.4],
        [x + lean * 0.12, y - 3, 4.8],
        [x + lean * 0.25, y - 13, 1.8],
      ]),
      'bloom',
    ),
    line(`M${n1(x - 0.6)} ${n1(y + 4)}L${n1(x + lean * 0.15)} ${n1(y - 7)}`, 'bloomL', 1.1),
  ],
  oats: ({ x, y, lean }, roll) => {
    const side = lean < 0 ? -1 : 1
    return [0, 1, 2, 3, 4].map((i) => {
      const [px, py] = [x + side * (i % 2 ? 4.5 : -2.5) + side * i, y + i * 4 - 5 + roll() * 2]
      return fill(
        limb([
          [px, py, 1.4],
          [px + side * 1.4, py + 3.4, 3.8],
          [px + side * 2.4, py + 7.5, 1],
        ]),
        i % 2 ? 'bloomS' : 'bloom',
      )
    })
  },
  seeds: ({ x, y }, roll) =>
    Array.from({ length: 8 }, (_, i) =>
      dot(x + (roll() - 0.5) * 13, y + 4 - i * 2.1, 1.7, i % 3 ? 'bloom' : 'bloomS'),
    ),
  tufts: ({ x, y }) => [
    dot(x - 2.4, y + 3, 4, 'bloomS', 5),
    dot(x + 2, y + 1, 4.4, 'bloom', 5.4),
    dot(x + 1, y - 0.6, 2.4, 'bloomL', 3),
  ],
  bulrush: ({ x, y, lean }) => [
    line(`M${n1(x)} ${n1(y)}l${n1(lean * 0.1)} -9`, 'stem', 1.6),
    body(
      limb([
        [x - lean * 0.12, y + 16, 5.4],
        [x - lean * 0.05, y + 8, 6.4],
        [x, y, 5],
      ]),
      'bloom',
      'bloomS',
      -1.4,
      0,
    ),
  ],
  mop: ({ x, y }, roll) => {
    let [low, high] = ['', '']
    for (let i = 0; i < 17; i++) {
      const turn = -Math.PI * (-0.12 + (1.24 * i) / 16)
      const far = 13 + roll() * 4
      const [dx, dy] = [Math.cos(turn) * far, Math.sin(turn) * far * 0.85]
      const one = `M${n1(x)} ${n1(y)}q${n1(dx * 0.6)} ${n1(dy)} ${n1(dx)} ${n1(dy + 4)}`
      if (i % 2) high += one
      else low += one
    }
    return [line(low, 'bloomS', 1.7), line(high, 'bloom', 1.5)]
  },
}

/** How far each kind of blade leans, how much it droops and how wide it is */
const BLADES: Record<string, [number, number, number]> = {
  fine: [24, 0, 3.4],
  arching: [56, 0.45, 3],
  stiff: [9, 0, 3],
}

function drawGrass(look: Look, roll: Roll, high: number, wide: number, season?: Season): Mark[] {
  const full = look.size('full', 1)
  const kind = look.kind('blades') || 'fine'
  const some = (n: number) => Math.max(2, Math.round(n * full))
  const marks: Mark[] = []
  const head = isTime(look.kind('blooms'), season) ? HEADS[look.kind('head')] : undefined
  const tall = head ? 0.8 : 1
  const tips = head ? stalks(roll, some(7), high * 1.05, wide, 10) : []
  if (tips.length) marks.push(stalkLine(tips, 'stem', look.kind('head') === 'mop' ? 2.8 : 2))
  if (kind === 'broad')
    for (const [colour, many, share] of [
      ['leafS', 13, 1],
      ['leaf', 12, 0.88],
      ['leafL', 5, 0.66],
    ] as const)
      for (let i = 0; i < some(many); i++) {
        const x = (roll() - 0.5) * 1.5 * wide
        const up = high * tall * share * (0.7 + roll() * 0.35)
        const lean = (roll() - 0.5) * 12 + (x / wide) * 14
        marks.push(
          fill(
            limb([
              [x, 0, 4.4],
              [x + lean * 0.3, -up * 0.55, 5.2],
              [x + lean, -up, 1.2],
            ]),
            colour,
          ),
        )
      }
  else {
    const [bend, droop, thick] = BLADES[kind] ?? [24, 0, 3.4]
    marks.push(
      line(blades(roll, some(24), high * tall, wide, bend, droop), 'leafS', thick),
      line(blades(roll, some(24), high * tall * 0.88, wide, bend, droop), 'leaf', thick),
      line(blades(roll, some(11), high * tall * 0.74, wide, bend, droop), 'leafL', thick * 0.9),
    )
  }
  // Heads stand clear of the blades, and a few in front of them
  if (head) for (const tip of tips) marks.push(...head(tip, roll))
  return marks
}

// Flower heads

const petals = (x: number, y: number, r: number, many: number, size: number, turn = 0): Mark[] =>
  Array.from({ length: many }, (_, i) => {
    const a = turn + (i / many) * Math.PI * 2
    return dot(
      x + Math.cos(a) * r,
      y + Math.sin(a) * r * 0.85,
      size,
      a > 0.2 && a < 2.6 ? 'bloomS' : 'bloom',
    )
  })
const FLOWERS: Record<string, (tip: Tip, roll: Roll) => Mark[]> = {
  daisy: ({ x, y }, roll) => [
    ...petals(x, y, 4.4, 7, 2.7, roll()),
    dot(x, y - 0.3, 2.9, 'middle', 2.5),
  ],
  cup: ({ x, y }) => [
    fill(`M${n1(x - 5.6)} ${n1(y - 5)}q0 9 5.600 9t5.600 -9z`, 'bloomS'),
    fill(
      `M${n1(x - 5.6)} ${n1(y - 5)}q-.4 7.500 4.400 8q3.600 -1 4 -8.500q-4 -2.600 -8.400 .5z`,
      'bloom',
    ),
    dot(x + 0.6, y - 4.4, 2, 'middle', 1.1),
  ],
  trumpet: ({ x, y }, roll) => [
    ...petals(x, y, 4.6, 6, 2.9, roll()),
    dot(x, y, 3.6, 'middleS'),
    dot(x - 0.4, y - 0.5, 2.7, 'middle'),
  ],
  bell: ({ x, y, lean }) => {
    const side = lean < 0 ? -1 : 1
    return [0, 1, 2, 3].flatMap((i) => {
      const [px, py] = [x + side * (4.5 - i * 0.4), y + i * 6]
      return [
        line(`M${n1(x - side * i * 0.6)} ${n1(py - 1)}L${n1(px)} ${n1(py)}`, 'stem', 1.2),
        fill(
          `M${n1(px - 1.8)} ${n1(py)}h3.600l1.400 6l-1.700 -1.200l-1.500 1.400l-1.500 -1.400l-1.700 1.200z`,
          i % 2 ? 'bloomS' : 'bloom',
        ),
      ]
    })
  },
  spike: ({ root, x, y }) =>
    Array.from({ length: 8 }, (_, i) => {
      const t = i / 8
      const size = 1.5 + t * 2
      const [px, py] = [x + (root - x) * t * 0.28, y + t * Math.min(24, -y * 0.55)]
      return dot(px + (i % 2 ? 2 : -2) * (0.4 + t), py, size, i % 3 === 1 ? 'bloomS' : 'bloom')
    }),
  umbel: ({ x, y }, roll) => {
    const out = [-9, -6, -3, 0, 3, 6, 9]
    return [
      line(out.map((dx) => `M${n1(x)} ${n1(y + 7)}L${n1(x + dx)} ${n1(y)}`).join(''), 'stem', 1),
      ...out.map((dx, i) =>
        dot(x + dx, y - 2.2 + Math.abs(dx) * 0.26 + roll(), 2.8, i % 2 ? 'bloom' : 'bloomS', 2.2),
      ),
      ...[-4, 1, 5].map((dx) => dot(x + dx, y - 3.4 + Math.abs(dx) * 0.2, 1.9, 'bloomL', 1.5)),
    ]
  },
  ball: ({ x, y }) => [
    dot(x, y + 2.6, 3.4, 'leafS', 3),
    dot(x, y - 1.6, 5, 'bloomS', 4.7),
    dot(x - 0.7, y - 2.4, 4, 'bloom', 3.7),
    dot(x - 1.4, y - 4, 1.6, 'bloomL', 1.2),
  ],
  star: ({ x, y }, roll) => {
    const start = roll()
    const point = (i: number, far: number) => {
      const a = start + (i / 12) * Math.PI * 2
      return `${n1(x + Math.cos(a) * far)} ${n1(y + Math.sin(a) * far * 0.85)}`
    }
    const shape = (far: number) =>
      `M${Array.from({ length: 12 }, (_, i) => point(i, i % 2 ? far * 0.36 : far)).join('L')}z`
    return [fill(shape(9), 'bloomS'), fill(shape(7.4), 'bloom'), dot(x, y, 2.2, 'middle', 1.9)]
  },
}

const oval = (x: number, y: number, w: number, h: number, colour: string) => dot(x, y, w, colour, h)
/** A leaf from its stem to its point */
const leafAt = (x: number, y: number, dx: number, dy: number, wide: number, colour: string) =>
  fill(
    limb([
      [x, y, 1.2],
      [x + dx * 0.45, y + dy * 0.6 - 1, wide],
      [x + dx, y + dy, 0.8],
    ]),
    colour,
  )

const each = <T>(many: number, draw: (i: number, many: number) => T): T[] =>
  Array.from({ length: many }, (_, i) => draw(i, many))

function leavesOf(kind: string, roll: Roll, many: number, high: number, wide: number, tips: Tip[]) {
  switch (kind) {
    case 'blade':
      return [
        line(blades(roll, many * 2, high * 0.62, wide, 26), 'leafS', 3.6),
        line(blades(roll, Math.ceil(many * 1.4), high * 0.5, wide, 26), 'leaf', 3.4),
      ]
    case 'broad':
      return tips.flatMap(({ root, x, y }, i) =>
        [0.2, 0.4, 0.58].map((t, j) => {
          const side = (i + j) % 2 ? 1 : -1
          const [px, py] = [root + (x - root) * t * t, y * t]
          return leafAt(px, py, side * (13 - j * 2.5), -4, 6 - j, j % 2 ? 'leafS' : 'leaf')
        }),
      )
    case 'fern':
      return each(Math.max(3, Math.round(many * 0.8)), (i, length) => {
        const a = (i / (length - 1)) * 2 - 1
        const [dx, dy] = [(a + (roll() - 0.5) * 0.2) * wide, -high * (1.05 - Math.abs(a) * 0.4)]
        const root = a * wide * 0.14
        // Up and over, with pairs of leaflets that get shorter towards the tip
        const at = (t: number) =>
          [
            root + dx * t * (0.5 + 0.5 * t),
            dy * t * (1.45 - 0.45 * t * (1 + Math.abs(a) * 0.5)),
          ] as const
        let leaflets = ''
        for (let k = 2; k <= 11; k++) {
          const [x, y] = at(k / 11)
          const far = (12.4 - k) * 0.95
          leaflets += `M${n1(x - far)} ${n1(y + far * 0.25)}L${n1(x)} ${n1(y)}L${n1(x + far)} ${n1(y + far * 0.25)}`
        }
        const [mx, my] = at(0.5)
        const [ex, ey] = at(1)
        return [
          line(`M${n1(root)} 0Q${n1(mx)} ${n1(my)} ${n1(ex)} ${n1(ey)}`, 'stem', 2),
          line(leaflets, i % 2 ? 'leaf' : 'leafS', 2.7),
        ]
      }).flat()
    case 'rosette':
      return each(Math.max(4, many), (i, length) => {
        const a = (i / (length - 1)) * 2 - 1
        return leafAt(
          a * wide * 0.3,
          0,
          a * wide * 0.7,
          -4 - (1 - Math.abs(a)) * 9,
          8,
          i % 2 ? 'leafS' : 'leaf',
        )
      })
    case 'pads':
      return each(Math.max(3, many), (i, length) => {
        const x = ((i + 0.5) / length) * 2 * wide - wide + (roll() - 0.5) * 8
        const y = -3 - ((i * 7) % 5) * 3.4
        const r = 9 + roll() * 4
        return [
          oval(x + 0.8, y + 1.4, r, r * 0.46, 'leafS'),
          fill(
            `M${n1(x)} ${n1(y)}L${n1(x + r)} ${n1(y + 1)}A${n1(r)} ${n1(r * 0.44)} 0 1 1 ${n1(x + r * 0.7)} ${n1(y - r * 0.31)}Z`,
            'leaf',
          ),
          line(`M${n1(x - r * 0.6)} ${n1(y - r * 0.1)}h${n1(r * 0.5)}`, 'leafL', 1.2),
        ]
      }).flat()
    default:
      return []
  }
}

function drawFlower(look: Look, roll: Roll, high: number, wide: number, season?: Season): Mark[] {
  const many = Math.max(2, Math.round(9 * look.size('full', 1)))
  const kind = look.kind('leaves') || 'blade'
  const stem = look.kind('stem') || 'straight'
  const blooming = isTime(look.kind('blooms'), season)
  const head = blooming ? FLOWERS[look.kind('head') || (kind === 'fern' ? '' : 'daisy')] : undefined
  // These sit on the water, or low among their leaves
  const flat = stem === 'none'
  const tips = stalks(
    roll,
    flat ? Math.ceil(many * 0.5) : many,
    high,
    wide,
    stem === 'arching' ? 26 : 9,
  )
  if (flat) for (const tip of tips) tip.y = -6 - roll() * (kind === 'pads' ? 9 : 12)
  const marks: Mark[] = []
  const back = kind === 'broad' ? [] : leavesOf(kind, roll, many, high, wide, tips)
  if (!flat && (head || kind === 'broad')) {
    marks.push(stalkLine(tips, 'stem', 2.3))
    if (stem === 'branched')
      for (const tip of [...tips]) {
        const side = tip.lean < 0 ? 1 : -1
        const twig = { ...tip, x: tip.x + side * 9, y: tip.y * 0.8, lean: side * 6 }
        marks.push(
          line(
            `M${n1(tip.root + (tip.x - tip.root) * 0.4)} ${n1(tip.y * 0.5)}L${n1(twig.x)} ${n1(twig.y)}`,
            'stem',
            1.8,
          ),
        )
        tips.push(twig)
      }
  }
  marks.push(...back)
  if (kind === 'broad') marks.push(...leavesOf(kind, roll, many, high, wide, tips.slice(0, many)))
  if (head) for (const tip of tips) marks.push(...head(tip, roll))
  return marks
}

/** Draw a clump of one grass or flower. The same words, season and seed always give the same one. */
export function drawHerb(look: Look, colours: string[], season?: Season, seed = 0) {
  const [high, wide] = USUAL[look.shape] ?? [44, 34]
  const roll = dice(seed + 500)
  const size = [high * look.size('tall', 1), wide * look.size('wide', 1)] as const
  const draw = look.shape === 'grass' ? drawGrass : drawFlower
  return { marks: draw(look, roll, ...size, season), palette: coloursFor(colours, season) }
}
