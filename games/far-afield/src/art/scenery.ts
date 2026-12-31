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
} from './pen.ts'

/** Drawings of things that stand up. The foot of each is at 0, 0, and up is negative. */

/** x, y, half its width and half its height */
type Patch = [number, number, number, number]

const lump = (roll: () => number, x: number, y: number, w: number, h: number, points = 9) =>
  curve(
    Array.from({ length: points }, (_, i): Spot => {
      const turn = (i / points) * Math.PI * 2
      const far = 0.88 + roll() * 0.24
      return [x + Math.cos(turn) * w * far, y + Math.sin(turn) * h * far]
    }),
  )

/** An umbrella thorn, with flat layers of leaves. */
function acacia(look: number): Mark[] {
  const roll = dice(look + 100)
  const slab = (x: number, y: number, w: number, h: number) => {
    const points: Spot[] = []
    for (let i = 0; i <= 9; i++)
      points.push([
        x - w / 2 + (w * i) / 9,
        y - Math.sin(Math.PI * ((i / 9) * 0.9) + 0.15) * h * (0.8 + roll() * 0.4),
      ])
    for (let i = 8; i > 0; i--) points.push([x - w / 2 + (w * i) / 9, y + 3 + roll() * 7])
    return curve(points)
  }
  const trunk: Joint[][] = [
    [
      [0, 0, 21],
      [4, -50, 15],
      [-4, -92, 13],
    ],
    [
      [0, -70, 13],
      [-34, -118, 9],
      [-74, -148, 5],
    ],
    [
      [-2, -86, 12],
      [20, -124, 8],
      [66, -150, 5],
    ],
    [
      [-4, -88, 9],
      [-10, -130, 6],
      [-6, -156, 4],
    ],
  ]
  return [
    body(
      trunk.map((joints) => limb(joints)),
      'bark',
      'barkS',
      -3,
      0,
    ),
    ...[slab(-64, -140, 130, 30), slab(58, -142, 140, 32), slab(0, -160, 210, 36)].map((shape) =>
      body(shape, 'leaf', 'leafS', -3, -11),
    ),
    fill(slab(-20, -178, 130, 11), 'leafL'),
    fill(slab(-84, -160, 60, 7), 'leafL'),
    fill(slab(76, -163, 70, 7), 'leafL'),
  ]
}

/** An oak. In winter it's only branches. */
function oak(look: number, leafy: boolean): Mark[] {
  const roll = dice(look + 200)
  const branch = (x: number, y: number, turn: number, long: number, wide: number, more: number) => {
    const x2 = x + Math.cos(turn) * long
    const y2 = y + Math.sin(turn) * long
    const out = [
      limb([
        [x, y, wide],
        [(x + x2) / 2 + (roll() - 0.5) * 6, (y + y2) / 2, wide * 0.8],
        [x2, y2, wide * 0.62],
      ]),
    ]
    if (more)
      for (const bend of [-0.5, 0.12, 0.62])
        out.push(
          ...branch(x2, y2, turn + bend + (roll() - 0.5) * 0.25, long * 0.72, wide * 0.6, more - 1),
        )
    return out
  }
  const up = -Math.PI / 2
  const wood = [
    limb([
      [0, 0, 28],
      [1, -34, 20],
      [-1, -66, 19],
    ]),
    ...branch(0, -60, up - 0.55, 42, 13, 2),
    ...branch(0, -62, up + 0.5, 44, 13, 2),
    ...branch(0, -64, up, 46, 12, 2),
  ].map((d) => fill(d, 'bark'))
  if (!leafy) return wood
  const crown: Patch[] = [
    [-52, -104, 50, 36],
    [54, -106, 52, 36],
    [0, -94, 46, 30],
    [-24, -146, 54, 40],
    [32, -150, 50, 38],
  ]
  const shine: Patch[] = [
    [-34, -164, 30, 14],
    [26, -168, 26, 12],
    [-66, -116, 22, 11],
    [52, -120, 24, 11],
    [4, -128, 24, 10],
  ]
  return [
    ...wood,
    body(
      crown.map((spot) => lump(roll, ...spot)),
      'leaf',
      'leafS',
      -5,
      -12,
    ),
    ...shine.map((spot) => fill(lump(roll, ...spot, 7), 'leafL')),
  ]
}

/** A Scots pine, with an orange trunk and dark clumps. */
function pine(look: number): Mark[] {
  const roll = dice(look + 300)
  const clump = (x: number, y: number, w: number, h: number) =>
    curve(
      [
        [-1, 2 / h],
        [-0.7, -0.7],
        [-0.2, -1],
        [0.4, -0.86],
        [0.9, -0.3],
        [1, 3 / h],
        [0.4, 0.24],
        [-0.4, 0.2],
      ].map(([a = 0, b = 0]): Spot => [x + a * w + roll() * 4, y + b * h + roll() * 4]),
    )
  const wood: Joint[][] = [
    [
      [0, 0, 20],
      [3, -70, 13],
      [-2, -140, 10],
      [0, -206, 6],
    ],
    [
      [2, -96, 6],
      [-36, -122, 3],
    ],
    [
      [0, -112, 6],
      [38, -134, 3],
    ],
    [
      [-1, -144, 5],
      [-28, -164, 3],
    ],
    [
      [-1, -158, 5],
      [26, -180, 3],
    ],
  ]
  const clumps: Patch[] = [
    [-38, -124, 34, 20],
    [40, -138, 36, 22],
    [-30, -168, 36, 22],
    [26, -184, 36, 22],
    [-2, -214, 34, 24],
  ]
  const shine: Patch[] = [
    [-34, -137, 20, 7],
    [40, -152, 22, 8],
    [-32, -183, 20, 8],
    [24, -199, 22, 8],
    [-4, -231, 20, 8],
  ]
  return [
    body(
      wood.map((joints) => limb(joints)),
      'bark',
      'barkS',
      -3,
      0,
    ),
    ...clumps.map((spot) => body(clump(...spot), 'leaf', 'leafS', -3, -8)),
    ...shine.map((spot) => fill(clump(...spot), 'leafL')),
  ]
}

/** A tall tree of the mountain rainforest, with roots like buttresses. */
function fig(look: number): Mark[] {
  const roll = dice(look + 400)
  const wood: Joint[][] = [
    [
      [0, 0, 38],
      [2, -34, 20],
      [0, -90, 17],
    ],
    [
      [-2, -20, 18],
      [-22, 4, 8],
    ],
    [
      [4, -20, 18],
      [26, 3, 8],
    ],
  ]
  const low: Patch[] = [
    [-56, -100, 50, 30],
    [56, -104, 54, 32],
    [0, -92, 52, 30],
  ]
  const high: Patch[] = [
    [-32, -136, 58, 32],
    [38, -138, 56, 32],
  ]
  const shine: Patch[] = [
    [-44, -154, 28, 11],
    [30, -158, 32, 11],
    [-6, -136, 20, 8],
  ]
  return [
    body(
      wood.map((joints) => limb(joints)),
      'bark',
      'barkS',
      -4,
      0,
    ),
    body(
      low.map((spot) => lump(roll, ...spot, 10)),
      'leafS',
      'g4',
      -3,
      -9,
    ),
    body(
      high.map((spot) => lump(roll, ...spot, 10)),
      'leaf',
      'leafS',
      -3,
      -9,
    ),
    ...shine.map((spot) => fill(lump(roll, ...spot, 8), 'leafL')),
    line('M-70 -84Q-60 -50 -66 -30M44 -82Q52 -56 46 -36', 'leafS', 4),
  ]
}

function bush(look: number): Mark[] {
  const roll = dice(look + 500)
  return [
    body(
      [
        lump(roll, -15, -14, 18, 14, 7),
        lump(roll, 14, -15, 19, 15, 7),
        lump(roll, 0, -25, 19, 14, 7),
      ],
      'leaf',
      'leafS',
      -3,
      -6,
    ),
    fill(lump(roll, -5, -31, 11, 5, 7), 'leafL'),
  ]
}

function rock(look: number): Mark[] {
  const roll = dice(look + 600)
  const w = 20 + roll() * 8
  const h = 18 + roll() * 10
  const shape = curve(
    [
      [-w, 2],
      [-w * 0.8, -h * 0.7],
      [-w * 0.1, -h],
      [w * 0.6, -h * 0.8],
      [w, -h * 0.2],
      [w * 0.8, 3],
    ],
    true,
    0.35,
  )
  return [body(shape, 'rock', 'rockS', -4, -5)]
}

const sign = (): Mark[] => [
  line('M0 0V-44', 'bark', 7),
  fill('M-26 -58h46l16 13l-16 13h-46z', 'sign'),
  line('M-14 -45h22', 'ivory', 4),
]

/** How far each foot is from where it rests: standing still, then four steps. */
const STEPS = [0, 8, 0, -8, 0]

/** The player: a hat, a rucksack and a camera. */
const walker = (swing: number): Mark[] => [
  fill(
    limb(
      [
        [-11, -34, 14],
        [-13 + swing / 2, -16, 11],
        [-9 + swing, 0, 11],
      ],
      true,
    ),
    'trouS',
  ),
  fill(
    limb(
      [
        [1, -34, 14],
        [5 - swing / 2, -16, 11],
        [3 - swing, 0, 11],
      ],
      true,
    ),
    'trou',
  ),
  fill(`M${-15 + swing} -4h14v5h-14zM${-2 - swing} -4h14v5h-14z`, 'ink'),
  body(
    curve([
      [-35, -66],
      [-29, -78],
      [-15, -78],
      [-13, -40],
      [-27, -38],
      [-35, -46],
    ]),
    'pack',
    'packS',
    -2,
    -3,
  ),
  body(
    curve([
      [-17, -76],
      [-3, -82],
      [9, -74],
      [13, -52],
      [11, -30],
      [-17, -30],
    ]),
    'shirt',
    'shirtS',
    -3,
    -3,
  ),
  fill(
    curve([
      [-11, -92],
      [-3, -98],
      [9, -94],
      [9, -80],
      [-3, -76],
      [-11, -82],
    ]),
    'skin',
  ),
  fill(
    limb([
      [-9, -70, 12],
      [-3, -54, 10],
      [13, -54, 8],
    ]),
    'shirtS',
  ),
  fill(
    curve(
      [
        [9, -64],
        [23, -64],
        [23, -50],
        [9, -50],
      ],
      true,
      0.1,
    ),
    'ink',
  ),
  dot(24, -57, 5, 'ink'),
  dot(25.5, -57, 2.6, 'lens'),
  fill(
    curve([
      [-23, -94],
      [-1, -102],
      [23, -92],
      [21, -88],
      [-1, -92],
      [-21, -89],
    ]),
    'hat',
  ),
  fill(
    curve([
      [-13, -96],
      [-10, -110],
      [3, -113],
      [13, -106],
      [15, -95],
      [1, -98],
    ]),
    'hat',
  ),
  line('M-12.5 -97Q1 -101 14.500 -96', 'trou', 4),
]

const TREES = { acacia, oak, pine, fig }

export function thing(kind: string, look: number, leafy: boolean): Mark[] {
  if (kind === 'walker') return walker(STEPS[look] ?? 0)
  if (kind === 'bush') return bush(look)
  if (kind === 'rock') return rock(look)
  if (kind === 'sign') return sign()
  return TREES[kind as keyof typeof TREES](look, leafy)
}

/** How far each drawing reaches: left, up, right and down from its foot. */
export const REACH: Record<string, [number, number, number, number]> = {
  acacia: [140, 206, 146, 14],
  oak: [124, 212, 124, 16],
  pine: [84, 252, 88, 12],
  fig: [124, 186, 126, 20],
  bush: [44, 52, 44, 10],
  rock: [36, 34, 36, 10],
  sign: [32, 64, 42, 6],
  walker: [42, 120, 36, 6],
}
