import type { Look } from './look.ts'
import type { Season } from './palette.ts'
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
  type Palette,
  type Spot,
  shade,
} from './pen.ts'

/**
 * Trees and bushes, each put together from a base trunk, base leaves, base blossom and base fruit,
 * as `tree trunk=forked leaves=layered blossom=dots`. Every choice is listed in `shapes.ts`. The
 * foot is at 0, 0, and up is negative.
 */

/** A lump of leaves: its middle, half its width and half its height */
type Lump = [number, number, number, number]

/** How big a usual one is: how high, half as wide as it is, and how thick its trunk is */
const USUAL: Record<string, [high: number, wide: number, thick: number]> = {
  tree: [200, 112, 24],
  bush: [48, 38, 6],
}

type Leaves = {
  /** How much of the height has no leaves on */
  clear: number
  /** Where the lumps go. Across is from -1 to 1, and down is from 0 at the top to 1. */
  lumps: Lump[]
}
const LEAVES: Record<string, Leaves> = {
  round: {
    clear: 0.25,
    lumps: [
      [-0.52, 0.6, 0.46, 0.27],
      [0.53, 0.58, 0.47, 0.27],
      [0, 0.74, 0.46, 0.24],
      [-0.28, 0.32, 0.48, 0.3],
      [0.32, 0.31, 0.45, 0.28],
      [0.02, 0.2, 0.42, 0.22],
    ],
  },
  tall: {
    clear: 0.14,
    lumps: [
      [0, 0.8, 0.66, 0.2],
      [-0.2, 0.6, 0.66, 0.26],
      [0.2, 0.52, 0.66, 0.26],
      [-0.08, 0.34, 0.6, 0.24],
      [0.03, 0.19, 0.44, 0.2],
    ],
  },
  cone: { clear: 0.12, lumps: [[0, 0.5, 0.8, 0.5]] },
  layered: {
    clear: 0.64,
    lumps: [
      [-0.5, 0.72, 0.48, 0.24],
      [0.44, 0.66, 0.54, 0.25],
      [-0.02, 0.32, 0.8, 0.3],
    ],
  },
  clumps: {
    clear: 0.42,
    lumps: [
      [-0.56, 0.82, 0.42, 0.13],
      [0.58, 0.7, 0.42, 0.14],
      [-0.42, 0.46, 0.46, 0.15],
      [0.38, 0.33, 0.44, 0.15],
      [-0.03, 0.14, 0.44, 0.15],
    ],
  },
  airy: {
    clear: 0.3,
    lumps: [
      [-0.66, 0.68, 0.27, 0.14],
      [0.64, 0.62, 0.29, 0.14],
      [-0.12, 0.8, 0.27, 0.12],
      [0.26, 0.84, 0.23, 0.1],
      [-0.5, 0.4, 0.3, 0.15],
      [0.5, 0.34, 0.29, 0.14],
      [0.02, 0.52, 0.32, 0.14],
      [-0.2, 0.2, 0.31, 0.14],
      [0.2, 0.13, 0.27, 0.12],
    ],
  },
  weeping: {
    clear: 0.16,
    lumps: [
      [-0.45, 0.3, 0.5, 0.2],
      [0.46, 0.3, 0.5, 0.2],
      [0, 0.18, 0.56, 0.19],
    ],
  },
  fronds: { clear: 0.62, lumps: [[0, 0.42, 0.95, 0.42]] },
  fans: {
    clear: 0.5,
    lumps: [
      [-0.55, 0.5, 0.4, 0.32],
      [0.56, 0.44, 0.4, 0.32],
      [0.02, 0.28, 0.42, 0.33],
    ],
  },
  tufts: {
    clear: 0.42,
    lumps: [
      [-0.6, 0.6, 0.5, 0.4],
      [0.62, 0.54, 0.5, 0.4],
      [-0.24, 0.32, 0.52, 0.42],
      [0.3, 0.28, 0.5, 0.4],
    ],
  },
  arms: { clear: 0.36, lumps: [[0, 0.5, 0.85, 0.5]] },
}

type Frame = {
  high: number
  wide: number
  thick: number
  clear: number
  leaves: string
  trunk: string
}

function frameOf(look: Look): Frame {
  const [high, wide, thick] = USUAL[look.shape] ?? (USUAL.tree as [number, number, number])
  const leaves = look.kind('leaves') || 'round'
  return {
    high: high * look.size('tall', 1),
    wide: wide * look.size('wide', 1),
    thick: thick * look.size('thick', 1),
    // Bushes have leaves nearly all the way down
    clear: look.size('clear', (LEAVES[leaves]?.clear ?? 0.3) * (look.shape === 'bush' ? 0.3 : 1)),
    leaves,
    trunk: look.kind('trunk') || (look.shape === 'bush' ? 'many' : 'straight'),
  }
}

/** What an animal can hide behind: half the width and height of the leafy part, and how high it is. */
export function crownOf(look: Look): [number, number, number] {
  const { high, wide, clear, leaves } = frameOf(look)
  const deep = high * (1 - clear)
  const thin = { cone: 0.6, fronds: 0.6, arms: 0.7, tall: 0.8 }[leaves] ?? 0.88
  return [wide * thin, (deep / 2) * 0.88, high * clear + deep / 2]
}

/** Two colours mixed: 0 is the first and 1 is the second. */
export function mix(a: string, b: string, much: number): string {
  const [one, two] = [a, b].map((colour) => Number.parseInt(shade(colour, 0).slice(1), 16))
  return `#${[16, 8, 0]
    .map((by) => {
      const [p, q] = [((one ?? 0) >> by) & 255, ((two ?? 0) >> by) & 255]
      return Math.round(p + (q - p) * much)
        .toString(16)
        .padStart(2, '0')
    })
    .join('')}`
}

export const isWinter = (season?: Season) => season === 'winter' || season === 'snow'
/** Whether it's the time of year for something. With no season, everything's shown at once. */
export const isTime = (when: string, season?: Season) =>
  !when ||
  when === 'always' ||
  !season ||
  when === season ||
  (when === 'winter' && isWinter(season))

function coloursFor(look: Look, colours: string[], season?: Season): Palette {
  const [bark = '#6b5044', leaf = '#4f8d42', bloom = '#f6dfe6', fruit = '#c0392b', turned = ''] =
    colours
  const now =
    season === 'spring'
      ? mix(leaf, '#bfe05e', 0.36)
      : season === 'autumn'
        ? turned || mix(leaf, '#8a7c3f', 0.22)
        : season === 'dry'
          ? mix(leaf, '#b09a4e', 0.3)
          : isWinter(season)
            ? mix(leaf, '#5b6f6a', 0.3)
            : leaf
  const snowy = season === 'snow'
  return {
    bark,
    barkS: shade(bark, -0.3),
    barkL: mix(bark, '#ffffff', 0.35),
    barkD: look.kind('bark') === 'banded' ? '#3a3230' : shade(bark, -0.45),
    leaf: now,
    leafS: mix(shade(now, -0.26), '#1d4a44', 0.22),
    leafD: mix(shade(now, -0.4), '#1d3f40', 0.3),
    leafL: snowy ? '#f4f8fa' : mix(now, '#eaf07a', 0.32),
    bloom,
    bloomS: mix(shade(bloom, -0.16), '#8a5a8a', 0.16),
    bloomL: mix(bloom, '#ffffff', 0.45),
    fruit,
    fruitS: shade(fruit, -0.3),
  }
}

/** Points round a lump, a little uneven */
const lump = (roll: () => number, [x, y, w, h]: Lump, points = 9) =>
  curve(
    Array.from({ length: points }, (_, i): Spot => {
      const turn = (i / points) * Math.PI * 2
      const far = 0.9 + roll() * 0.22
      return [x + Math.cos(turn) * w * far, y + Math.sin(turn) * h * far]
    }),
  )

/** A flat layer of leaves, domed on top and ragged underneath */
function slab(roll: () => number, [x, y, w, h]: Lump) {
  const points: Spot[] = []
  for (let i = 0; i <= 9; i++)
    points.push([
      x - w + (2 * w * i) / 9,
      y + h * 0.5 - Math.sin(Math.PI * ((i / 9) * 0.9 + 0.05)) * h * 1.5 * (0.8 + roll() * 0.35),
    ])
  for (let i = 8; i > 0; i--) points.push([x - w + (2 * w * i) / 9, y + h * (0.6 + roll() * 0.4)])
  return curve(points)
}

/** A clump of needles: domed, and nearly flat underneath */
const clump = (roll: () => number, [x, y, w, h]: Lump) =>
  curve(
    [
      [-1, 0.5],
      [-0.72, -0.4],
      [-0.2, -0.95],
      [0.4, -0.8],
      [0.9, -0.1],
      [1, 0.55],
      [0.4, 0.9],
      [-0.4, 0.85],
    ].map(
      ([a = 0, b = 0]): Spot => [
        x + a * w * (0.94 + roll() * 0.12),
        y + b * h * (0.9 + roll() * 0.2),
      ],
    ),
  )

/** Pointed leaves out from one spot, between two angles */
function spikes(
  roll: () => number,
  [x, y, w, h]: Lump,
  many: number,
  inner: number,
  from: number,
  to: number,
) {
  const points: Spot[] = []
  for (let i = 0; i <= many * 2; i++) {
    const turn = from + ((to - from) * i) / (many * 2)
    const far = i % 2 ? 0.86 + roll() * 0.24 : inner
    points.push([x + Math.cos(turn) * w * far, y + Math.sin(turn) * h * far, 'c'])
  }
  return curve(points, true, 0.2)
}

/** One long leaf of a palm, notched along its lower edge */
function frond(x: number, y: number, dx: number, dy: number, droop: number): string {
  const at = (t: number): [number, number] => [x + dx * t, y + dy * t + droop * t * t]
  const long = Math.hypot(dx, dy)
  const upper: Spot[] = []
  const lower: Spot[] = []
  for (let i = 0; i <= 6; i++) upper.push(at(i / 6))
  for (let i = 6; i >= 1; i--) {
    const t = i / 6.6
    const deep = Math.sin(Math.PI * Math.min(1, t + 0.12)) * long * 0.27 + long * 0.04
    const [a, b] = at(t)
    const [c, d] = at(t - 0.06)
    lower.push([a + dx * 0.05, b + deep, 'c'], [c, d + deep * 0.35, 'c'])
  }
  return curve([...upper, ...lower], true, 0.4)
}

type Wood = { limbs: Joint[][]; from: (x: number, y: number) => Joint }

/** The trunk, and where on it a branch to a lump of leaves would start. */
function trunkOf(
  frame: Frame,
  lumps: Lump[],
  roll: () => number,
  bend: (y: number) => number,
): Wood {
  const { high, wide, thick: t, clear, trunk, leaves } = frame
  const base = -high * clear
  const deep = high * (1 - clear)
  // A trunk that carries on to the top, or one that ends among its branches
  const top = { cone: 0.03, clumps: 0.1, tall: 0.25, fronds: 0.45, arms: 0.35 }[leaves] ?? 0.42
  const tip = base - deep * (1 - top)
  const up = (y: number, w: number): Joint => [bend(y), y, w]
  const stem = (x: number, wide: number, end = tip): Joint[] => [
    [x, 0, wide],
    [x + bend(end * 0.35), end * 0.35, wide * 0.68],
    [x * 0.6 + bend(end * 0.7), end * 0.7, wide * 0.55],
    [bend(end), end, wide * 0.32],
  ]
  /** How thick it is part way up */
  const from = (x: number, y: number): Joint => {
    const start = Math.max(tip * 0.94, Math.min(base * 0.86, y + Math.abs(x - bend(y)) * 0.55))
    return up(start, Math.min(t * 0.5, t * (0.62 - 0.4 * (start / tip))))
  }
  const along: Wood = { limbs: [stem(0, t)], from }
  if (trunk === 'forked') {
    const split = base * 0.55
    const way = (side: number): Joint[] => [
      up(split * 0.9, t * 0.72),
      [bend(split) + side * wide * 0.16, split * 1.35, t * 0.56],
      [bend(tip) + side * wide * 0.36, tip * 0.86, t * 0.34],
    ]
    return {
      limbs: [[[0, 0, t], up(split * 0.5, t * 0.8), up(split, t * 0.84)], way(-1), way(1)],
      from: (x: number, y: number): Joint => {
        const side = x < bend(y) ? -1 : 1
        const h = Math.max(tip * 0.84, Math.min(split * 1.5, y + 10))
        const far = Math.min(1, (h / tip - split / tip) / (1 - split / tip))
        return [bend(h) + side * wide * (0.12 + 0.24 * far), h, t * 0.36]
      },
    }
  }
  if (trunk === 'spreading') {
    const split = base * 0.8
    return {
      limbs: [[[0, 0, t * 1.25], up(split * 0.5, t * 0.95), up(split * 1.12, t * 0.9)]],
      from: (): Joint => up(split, t * 0.62),
    }
  }
  if (trunk === 'many') {
    const foot = (i: number) => (i - (lumps.length - 1) / 2) * t * 0.62
    return {
      limbs: lumps.map(([x, y], i): Joint[] => [
        [foot(i), 0, t * 0.6],
        [foot(i) * 1.6 + x * 0.3, y * 0.5, t * 0.44],
        [x, y, t * 0.22],
      ]),
      from: (x: number, y: number): Joint => [x, y, t * 0.2],
    }
  }
  if (trunk === 'buttress')
    return {
      limbs: [
        stem(0, t * 1.1),
        ...[-1, 1].flatMap((side): Joint[][] => [
          [
            [side * t * 0.1, -t * 2.1, t * 0.5],
            [side * t * 0.55, -t * 0.8, t * 0.5],
            [side * t * 1.35, 3, t * 0.26],
          ],
          [
            [side * t * 0.1, -t * 1.2, t * 0.5],
            [side * t * 0.75, 5, t * 0.3],
          ],
        ]),
      ],
      from,
    }
  if (trunk === 'bottle') {
    const neck = base * 0.96
    return {
      limbs: [
        [
          [0, 0, t * 2.7],
          up(neck * 0.35, t * 2.75),
          up(neck * 0.75, t * 2.2),
          up(neck * 1.06, t * 1.3),
        ],
      ],
      from: (x: number): Joint => [
        bend(neck) + Math.sign(x) * Math.min(t * 0.7, Math.abs(x) * 0.3),
        neck * 0.97,
        t * 0.7,
      ],
    }
  }
  if (trunk === 'stilts') {
    const knee = -high * 0.2
    return {
      limbs: [
        [up(knee * 0.7, t * 0.7), up((knee + tip) / 2, t * 0.7), up(tip, t * 0.3)],
        ...[-1.9, -1.15, -0.45, 0.4, 1.1, 1.85].map((far): Joint[] => [
          up(knee * (1.05 + roll() * 0.35), t * 0.34),
          [far * t * 0.8, knee * 0.75, t * 0.24],
          [far * t * 1.25, 2, t * 0.2],
        ]),
      ],
      from,
    }
  }
  return along
}

/** A limb that ends flat where it meets the ground */
const standing = (joints: Joint[]) =>
  Math.abs(joints[0]?.[1] ?? 1) < 6 ? limb([...joints].reverse(), true) : limb(joints)

/** Marks on the bark, which are kept inside the trunk */
function barkOf(kind: string, { high, thick }: Frame, roll: () => number): Mark[] {
  const out: Mark[] = []
  const down = (every: number, draw: (y: number, i: number) => Mark) => {
    for (let i = 0; i * every < high; i++)
      out.push(draw(-i * every - every * (0.2 + roll() * 0.6), i))
  }
  const t = thick
  if (kind === 'banded')
    down(t * 0.75, (y, i) =>
      line(`M${i % 2 ? -t * 0.7 : t * 0.02} ${y}h${t * (0.3 + roll() * 0.4)}`, 'barkD', t * 0.13),
    )
  if (kind === 'ringed')
    down(t * 0.62, (y) =>
      line(`M${-high} ${y}q${high} ${t * 0.3} ${2 * high} 0`, 'barkS', t * 0.12),
    )
  if (kind === 'cracked')
    for (const x of [-0.3, 0, 0.26])
      down(t * 1.5, (y) =>
        line(`M${t * x} ${y}q${t * 0.12} ${-t * 0.4} 0 ${-t * 0.8}`, 'barkS', t * 0.1),
      )
  if (kind === 'flaky')
    down(t * 0.7, (y, i) =>
      dot(t * (i % 2 ? -0.24 : 0.16), y, t * 0.2, i % 3 ? 'barkL' : 'barkS', t * 0.28),
    )
  return out
}

/** Thin branches with nothing on them, for when the leaves are down */
function twigs(roll: () => number, [x, y, w, h]: Lump, thick: number): Mark[] {
  const out: Mark[] = []
  const start = [x, y + h * 0.7] as const
  for (let i = 0; i < 6; i++) {
    const turn = -Math.PI * (0.02 + (0.96 * (i + 0.2 + roll() * 0.6)) / 6)
    const [ex, ey] = [x + Math.cos(turn) * w * 1.05, y + h * 0.3 + Math.sin(turn) * h * 1.35]
    const [mx, my] = [(start[0] + ex) / 2, (start[1] + ey) / 2 - h * 0.16]
    const side = (roll() - 0.5) * w * 0.5
    out.push(
      line(
        `M${start[0]} ${start[1]}Q${mx} ${my} ${ex} ${ey}M${mx} ${my}L${mx + side} ${my - h * 0.5}`,
        'bark',
        Math.max(1.2, thick * 0.1),
      ),
    )
  }
  return out
}

function leavesOf(frame: Frame, lumps: Lump[], roll: () => number, dress: Dress): Mark[] {
  const { high, wide, thick, clear, leaves } = frame
  const { leaf, leafS, leafL, leafD } = dress
  // The size of the shadow along each lump's edge
  const d = high / 40
  const shine = ([x, y, w, h]: Lump, flat = 1): Lump => [
    x - w * 0.14,
    y - h * 0.5,
    w * 0.5,
    h * 0.26 * flat,
  ]
  if (leaves === 'layered')
    return [
      ...lumps.map((each) => body(slab(roll, each), leaf, leafS, -d * 0.6, -d * 1.6)),
      ...lumps.map((each) => fill(slab(roll, shine(each)), leafL)),
    ]
  if (leaves === 'clumps')
    return [
      ...lumps.map((each) => body(clump(roll, each), leaf, leafS, -d * 0.6, -d * 1.6)),
      ...lumps.map((each) => fill(clump(roll, shine(each)), leafL)),
    ]
  if (leaves === 'airy')
    return [
      ...lumps.map((each) => body(lump(roll, each, 8), leaf, leafS, -d * 0.6, -d * 1.1)),
      ...lumps
        .filter((_, i) => i % 3 !== 2)
        .map((each) => fill(lump(roll, shine(each, 1.2), 6), leafL)),
    ]
  if (leaves === 'cone') {
    const [x = 0] = lumps[0] ?? []
    const [low, deep] = [-high * clear, high * (1 - clear)]
    const many = Math.max(3, Math.round(deep / wide / 0.42))
    const out: Mark[] = []
    for (let i = 0; i < many; i++) {
      const w = wide * 0.86 * (1 - i / (many + 0.35)) + wide * 0.06
      const y = low - (deep * i) / (many + 0.55)
      const tall = (deep / many) * 1.55
      const hem = [-1, -0.62, -0.25, 0.2, 0.58, 1].map(
        (a, j): Spot => [
          x + a * w * (0.95 + roll() * 0.1),
          y - Math.abs(a) * w * 0.1 + (j % 2 ? -d : d) * 0.9,
        ],
      )
      const top = Math.max(y - tall, low - deep)
      const point = i === many - 1 ? 0.02 : 0.24
      const tier = curve([...hem, [x + w * point, top], [x - w * point, top]], true, 0.42)
      out.push(body(tier, leaf, i ? leafS : leafD, -d * 0.7, -d * 1.5))
      out.push(fill(lump(roll, [x - w * 0.3, y - tall * 0.42, w * 0.26, tall * 0.11], 6), leafL))
    }
    return out
  }
  if (leaves === 'weeping') {
    const strands: string[] = []
    const lights: Mark[] = []
    const low = -high * clear
    for (let i = 0; i < 11; i++) {
      const a = -1 + (2 * i) / 10
      const x = (lumps[2]?.[0] ?? 0) + a * wide * 0.9
      const y = -high * (0.8 - Math.abs(a) * 0.12)
      const end = low * (0.7 + roll() * 0.9) - Math.abs(a) * high * 0.03
      const w = wide * 0.22
      strands.push(
        limb([
          [x * 0.94, y, w],
          [x, (y + end) / 2, w * 1.05],
          [x * 1.03, end, w * 0.3],
        ]),
      )
      if (i % 2)
        lights.push(
          line(`M${x - 3} ${y * 0.9}Q${x + 2} ${(y + end) / 2} ${x} ${end * 1.5}`, leafL, d),
        )
    }
    return [
      body(strands, leafS, leafD, -d * 0.5, -d),
      body(
        lumps.map((each) => lump(roll, each)),
        leaf,
        leafS,
        -d * 0.8,
        -d * 1.8,
      ),
      ...lights,
      ...lumps.map((each) => fill(lump(roll, shine(each), 7), leafL)),
    ]
  }
  if (leaves === 'fronds') {
    const [x, y, w, h] = lumps[0] as Lump
    const top = y + h * 0.1
    const ways = [-1, 0.98, -0.5, 0.46, -0.94, 0.9, -0.62, 0.6, -0.22, 0.24]
    return ways.map((a, i) => {
      const turn = a + (roll() - 0.5) * 0.12
      const low = i < 4
      const rise = w * (low ? 0.12 : 0.62 - Math.abs(turn) * 0.12)
      const droop = w * (low ? 0.72 : 0.12 + Math.abs(turn) * 0.5)
      const shape = frond(x, top, turn * w * (low ? 0.8 : 1), -rise, droop)
      return low ? body(shape, leafS, leafD, 0, -d) : body(shape, leaf, leafS, 0, -d * 1.4)
    })
  }
  if (leaves === 'fans')
    return lumps.flatMap((each) => [
      fill(spikes(roll, each, 15, 0.62, -Math.PI * 1.32, Math.PI * 0.32), leafS),
      fill(
        spikes(
          roll,
          [each[0], each[1], each[2] * 0.82, each[3] * 0.86],
          12,
          0.5,
          -Math.PI * 1.2,
          Math.PI * 0.2,
        ),
        leaf,
      ),
      fill(
        spikes(
          roll,
          [each[0] - each[2] * 0.12, each[1] - each[3] * 0.1, each[2] * 0.5, each[3] * 0.62],
          8,
          0.4,
          -Math.PI,
          -0.2,
        ),
        leafL,
      ),
    ])
  if (leaves === 'tufts')
    return lumps.flatMap(([x, y, w, h]) => [
      fill(spikes(roll, [x, y + h * 0.4, w, h], 9, 0.3, -Math.PI * 1.12, Math.PI * 0.12), leafS),
      fill(
        spikes(roll, [x, y + h * 0.3, w * 0.8, h * 1.05], 7, 0.26, -Math.PI * 0.98, -0.06),
        leaf,
      ),
      fill(
        spikes(
          roll,
          [x - w * 0.06, y + h * 0.2, w * 0.45, h * 0.85],
          4,
          0.24,
          -Math.PI * 0.85,
          -0.5,
        ),
        leafL,
      ),
    ])
  if (leaves === 'arms') {
    const [x, , w] = lumps[0] as Lump
    const [low, deep] = [-high * clear, high * (1 - clear)]
    const arm = (a: number, i: number): Joint[] => [
      [x * 0.4, low * (0.85 + Math.abs(a) * 0.1), thick * 0.5],
      [x + a * w * 0.72, low - deep * 0.1 * (1 + (i % 2)), thick * 0.52],
      [x + a * w * 0.98, low - deep * 0.45, thick * 0.5],
      [x + a * w, low - deep * (0.98 - a * a * 0.22 - (i % 2) * 0.07), thick * 0.36],
    ]
    const back = [-0.82, 0.8, -0.38, 0.42, 0.04]
    const front = [-1, 0.98, -0.6, 0.6, -0.2, 0.22]
    return [
      body(
        back.map((a, i) => limb(arm(a, i))),
        leafS,
        leafD,
        -d * 0.5,
        -d * 0.4,
      ),
      body(
        front.map((a, i) => limb(arm(a, i + 1))),
        leaf,
        leafS,
        -d * 0.6,
        -d * 0.4,
      ),
      ...front.map((a, i) => {
        const [, , p, q] = arm(a, i + 1) as [Joint, Joint, Joint, Joint]
        return line(
          `M${p[0] - thick * 0.1} ${p[1]}L${q[0] - thick * 0.08} ${q[1] + thick * 0.2}`,
          leafL,
          thick * 0.1,
        )
      }),
    ]
  }
  // Round and tall ones are one mass, with the lowest lumps in the shade of the rest
  const back = lumps.filter(([, y]) => y > -high * (clear + (1 - clear) * 0.36))
  return [
    body(
      back.map((each) => lump(roll, [each[0], each[1] + d * 1.4, each[2], each[3]])),
      leafS,
      leafD,
      -d * 0.8,
      -d * 1.4,
    ),
    body(
      lumps.map((each) => lump(roll, each)),
      leaf,
      leafS,
      -d,
      -d * 2.4,
    ),
    ...lumps.map((each) => fill(lump(roll, shine(each), 7), leafL)),
  ]
}

/** Which colours the leaves are painted in. A tree covered in blossom uses the blossom's. */
type Dress = { leaf: string; leafS: string; leafL: string; leafD: string }
const GREEN: Dress = { leaf: 'leaf', leafS: 'leafS', leafL: 'leafL', leafD: 'leafD' }
const COVERED: Dress = { leaf: 'bloom', leafS: 'bloomS', leafL: 'bloomL', leafD: 'bloomS' }

/** Somewhere on a lump, away from its edge and from the ones before it */
const within = (roll: () => number, [x, y, w, h]: Lump, i: number, count: number) => {
  const turn = i * 2.4 + roll() * 0.9
  const far = Math.sqrt((i + 0.3 + roll() * 0.4) / count) * 0.86
  return [x + Math.cos(turn) * w * far, y + Math.sin(turn) * h * far] as const
}

/** Blossom or fruit, scattered over the leaves */
function hung(kind: string, lumps: Lump[], roll: () => number, size: number): Mark[] {
  // As much on each part, however few parts there are
  const many = Math.max(2, Math.round(26 / lumps.length))
  const each = (count: number, draw: (x: number, y: number, i: number) => Mark[]) =>
    lumps.flatMap((lump) =>
      Array.from({ length: count }, (_, i) => draw(...within(roll, lump, i, count), i)).flat(),
    )
  const s = size
  switch (kind) {
    case 'dots':
      return each(many, (x, y, i) => [
        dot(x, y, s * (0.8 + roll() * 0.4), i % 3 ? 'bloom' : 'bloomL'),
      ])
    case 'clusters':
      return each(Math.ceil(many * 0.6), (x, y) => [
        body(lump(roll, [x, y, s * 2.9, s * 2.2], 7), 'bloom', 'bloomS', -s * 0.4, -s * 0.6),
        fill(lump(roll, [x - s * 0.5, y - s * 0.7, s * 1.3, s * 0.8], 6), 'bloomL'),
      ])
    case 'candles':
      return each(Math.ceil(many * 0.55), (x, y) => [
        fill(
          limb([
            [x, y + s * 2, s * 2.1],
            [x, y - s * 0.4, s * 1.6],
            [x, y - s * 3.2, s * 0.6],
          ]),
          'bloom',
        ),
        line(`M${x - s * 0.3} ${y + s}V${y - s * 2}`, 'bloomL', s * 0.5),
      ])
    case 'hanging':
      return each(Math.ceil(many * 0.6), (x, y) => [
        fill(
          limb([
            [x, y, s * 1.6],
            [x + s * 0.3, y + s * 2.6, s * 1.4],
            [x, y + s * 5.4, s * 0.5],
          ]),
          'bloom',
        ),
      ])
    case 'berries':
      return each(Math.ceil(many * 0.6), (x, y) => [
        dot(x - s * 0.8, y, s * 0.75, 'fruit'),
        dot(x + s * 0.8, y + s * 0.2, s * 0.75, 'fruitS'),
        dot(x, y + s * 1.1, s * 0.75, 'fruit'),
      ])
    case 'round':
      return each(Math.ceil(many * 0.35), (x, y) => [
        dot(x, y, s * 1.35, 'fruitS'),
        dot(x - s * 0.25, y - s * 0.25, s * 1.05, 'fruit'),
      ])
    case 'cones':
      return each(Math.ceil(many * 0.35), (x, y) => [dot(x, y, s * 0.85, 'fruit', s * 1.5)])
    case 'pods':
      return each(Math.ceil(many * 0.4), (x, y) => [
        line(`M${x} ${y}q${s * 1.6} ${s * 2} 0 ${s * 4}`, 'fruit', s * 0.95),
      ])
    case 'sausages':
      return lumps.flatMap((each, i) => {
        const [x, y, w, h] = each
        const from = [x + (i % 2 ? 0.4 : -0.35) * w, y + h * 0.6] as const
        const long = s * (6 + roll() * 5)
        return [
          line(`M${from[0]} ${from[1]}v${long}`, 'fruitS', s * 0.4),
          body(
            limb([
              [from[0], from[1] + long, s * 1.8],
              [from[0], from[1] + long + s * 4, s * 2.4],
              [from[0], from[1] + long + s * 7.5, s * 1.5],
            ]),
            'fruit',
            'fruitS',
            -s * 0.4,
            0,
          ),
        ]
      })
    default:
      return []
  }
}

/** Draw one plant. The same words, season and seed always give the same drawing. */
export function drawPlant(look: Look, colours: string[], season?: Season, seed = 0) {
  const frame = frameOf(look)
  const { high, wide, thick, clear, trunk, leaves } = frame
  const roll = dice(seed + 100)
  // Half of them are the other way round. They're still lit from the same side
  const side = seed % 2 ? -1 : 1
  const bend = (y: number) => {
    const t = -y / high
    if (trunk === 'leaning') return side * high * 0.24 * t ** 1.6
    if (trunk === 'twisted') return side * Math.sin(t * 7.5) * thick * 0.75 * Math.min(1, t * 3)
    return 0
  }
  const deep = high * (1 - clear)
  const nudge = () => (roll() - 0.5) * 0.12
  const lumps = (LEAVES[leaves]?.lumps ?? []).map(([x, y, w, h]): Lump => {
    const down = -high * clear - deep * (1 - y)
    return [
      side * (x + (x ? nudge() : 0)) * wide + bend(down),
      down + nudge() * deep * 0.5,
      w * wide,
      h * deep,
    ]
  })
  const { limbs, from } = trunkOf(frame, lumps, roll, bend)
  // These hold up all their own leaves
  const whole = leaves === 'cone' || leaves === 'fronds' || leaves === 'arms'
  const many = trunk === 'many'
  const branches: Joint[][] =
    whole || many
      ? []
      : lumps.map(([x, y, , h]): Joint[] => {
          const start = from(x, y)
          const end: Joint = [x, y + h * 0.35, thick * 0.16]
          const middle: Joint = [
            start[0] + (end[0] - start[0]) * 0.55,
            start[1] + (end[1] - start[1]) * 0.42,
            (start[2] + end[2]) / 2,
          ]
          return [start, middle, end]
        })
  const wood = body(
    [...limbs.map(standing), ...branches.map((joints) => limb(joints))],
    'bark',
    'barkS',
    -thick * 0.16,
    0,
    barkOf(look.kind('bark'), frame, roll),
  )
  const palette = coloursFor(look, colours, season)
  const bare = look.kind('bare')
  const isBare = season !== undefined && bare !== '' && isTime(bare, season)
  const blossom = isTime(look.kind('blooms'), season) ? look.kind('blossom') : ''
  const covered = blossom === 'covered'
  const fruit = isTime(look.kind('fruits'), season) ? look.kind('fruit') : ''
  const size = look.shape === 'bush' ? 1.9 : 4.2
  const marks: Mark[] = [wood]
  if (isBare && !covered) for (const each of lumps) marks.push(...twigs(roll, each, thick))
  else marks.push(...leavesOf(frame, lumps, roll, covered ? COVERED : GREEN))
  if (blossom && !covered) marks.push(...hung(blossom, lumps, roll, size))
  // Coconuts and dates hang where the leaves meet
  const near =
    leaves === 'fronds'
      ? lumps.map(([x, y, w, h]): Lump => [x, y + h * 0.3, w * 0.16, h * 0.3])
      : lumps
  if (fruit) marks.push(...hung(fruit, near, roll, size))
  return { marks, palette }
}
