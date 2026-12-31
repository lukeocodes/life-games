import { BUILDINGS } from '../world/town.ts'
import { dice, fill, line, type Mark } from './pen.ts'

/** Drawings of a town. Everything stands on 0, and most of it is centred on 0 too. */

const INK = '#2c211c'
const GLASS = '#5d8f9b'
const CREAM = '#fbf0d4'

const box = (
  x: number,
  y: number,
  w: number,
  h: number,
  colour: string,
  round = 0,
  alpha?: number,
): Mark => {
  const r = Math.min(round, w / 2, h / 2)
  const d = r
    ? `M${x + r} ${y}h${w - 2 * r}q${r} 0 ${r} ${r}v${h - 2 * r}q0 ${r} ${-r} ${r}h${2 * r - w}q${-r} 0 ${-r} ${-r}v${2 * r - h}q0 ${-r} ${r} ${-r}z`
    : `M${x} ${y}h${w}v${h}h${-w}z`
  return { fill: colour, d, ...(alpha === undefined ? {} : { alpha }) }
}
const oval = (x: number, y: number, rx: number, ry: number, colour: string) =>
  fill(`M${x - rx} ${y}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0z`, colour)
const put = (marks: Mark[], x: number, y: number, k = 1): Mark => ({
  move: [k, 0, 0, k, x, y],
  marks,
})
const text = (words: string, x: number, y: number, size: number, colour = CREAM): Mark => ({
  text: words,
  x,
  y,
  size,
  fill: colour,
})

/** A striped awning with a scalloped edge */
function awning(x: number, y: number, w: number, deep: number, a: string, b: string): Mark[] {
  const n = Math.round(w / 26)
  const s = w / n
  return [
    box(x, y + deep + 4, w, 12, '#000000', 0, 0.16),
    ...Array.from({ length: n }, (_, i) =>
      fill(
        `M${x + i * s + 6 - (i / n) * 12} ${y}H${x + i * s + s + 6 - ((i + 1) / n) * 12}L${x + i * s + s} ${y + deep}a${s / 2} 9 0 0 1 ${-s} 0Z`,
        i % 2 ? b : a,
      ),
    ),
  ]
}
const shine = (x: number, y: number, w: number, h: number): Mark[] =>
  [
    [0.12, 0.16],
    [0.36, 0.05],
  ].map(([from = 0, wide = 0]) => ({
    fill: '#ffffff',
    alpha: 0.2,
    d: `M${x + w * from} ${y}h${w * wide}l${-w * 0.12} ${h}h${-w * wide}z`,
  }))
const pane = (x: number, y: number, w: number, h: number, frame: string, goods: Mark[] = []) => [
  box(x - 6, y - 6, w + 12, h + 12, frame, 3),
  box(x, y, w, h, GLASS),
  ...goods,
  ...shine(x, y, w, h),
]
const door = (x: number, h: number, w: number, colour: string, open = false): Mark[] => [
  box(x - 7, -h - 7, w + 14, h + 7, colour, 3),
  ...(open
    ? [
        box(x, -h, w, h, '#6b4229'),
        fill(`M${x + w} 0V${-h}l-16 8V-6z`, colour),
        oval(x + w / 2 - 6, -h + 26, 9, 9, '#f3c66b'),
      ]
    : [
        box(x, -h, w, h, colour),
        box(x + 8, -h + 10, w - 16, h * 0.42, GLASS, 2),
        oval(x + w - 10, -h * 0.42, 4, 4, '#f3c66b'),
      ]),
  box(x - 10, -5, w + 20, 9, '#b9a58c', 2),
]
const small = (x: number, y: number, frame: string): Mark[] => [
  box(x - 5, y - 5, 54, 58, frame, 2),
  box(x, y, 44, 48, GLASS),
  box(x + 20, y, 4, 48, frame),
  box(x - 9, y + 50, 62, 8, frame, 2),
]

type Built = {
  w: number
  h: number
  wall: string
  shade: string
  roof?: 'flat'
  rc?: string
  rs?: string
  rd?: number
  sign?: { words: string; w: number; y: number; back: string; ink?: string }
  front: Mark[]
}

/** A roof seen from above, a front wall, and whatever goes on it */
function building({
  w,
  h,
  wall,
  shade,
  roof,
  rc = '#b9b3a8',
  rs = '#9c958b',
  rd = 74,
  sign,
  front,
}: Built): Mark[] {
  const top: Mark[] =
    roof === 'flat'
      ? [
          fill(`M-6 ${-h}H${w + 6}V${-h - rd}H-6Z`, shade),
          fill(`M8 ${-h - 4}H${w - 8}V${-h - rd + 10}H8Z`, rc),
          box(-8, -h - 4, w + 16, 16, wall, 2),
          box(-8, -h + 10, w + 16, 5, shade),
        ]
      : [
          fill(`M-12 ${-h + 8}H${w + 12}L${w - 2} ${-h - rd}H2Z`, rc),
          ...Array.from({ length: Math.floor(w / 22) - 1 }, (_, i) => {
            const along = (i + 1) / (w / 22)
            return line(
              `M${-12 + along * (w + 24)} ${-h + 6}L${2 + along * (w - 4)} ${-h - rd + 3}`,
              rs,
              3,
            )
          }),
          fill(`M-12 ${-h + 8}H${w + 12}v9H-12z`, rs),
        ]
  const board: Mark[] = sign
    ? [
        box((w - sign.w) / 2, -sign.y - 6, sign.w, 46, '#000000', 4, 0.18),
        box((w - sign.w) / 2, -sign.y - 12, sign.w, 46, sign.back, 4),
        text(sign.words, w / 2, -sign.y + 21, 28, sign.ink),
      ]
    : []
  return [
    fill(`M0 0V${-h}H${w}V0Z`, wall),
    fill(`M${w} 0V${-h}h${-w * 0.09}V0Z`, shade),
    box(0, -16, w, 16, shade),
    box(0, -h + 14, w, 12, '#000000', 0, 0.13),
    ...top,
    ...board,
    ...front,
  ]
}

/** A camera, used on the shop's roof and in its window */
const camera = (colour = INK): Mark[] => [
  box(-50, -62, 100, 62, colour, 9),
  box(-26, -76, 40, 18, colour, 5),
  box(-50, -44, 100, 8, '#e2532b'),
  oval(4, -30, 29, 29, CREAM),
  oval(4, -30, 23, 23, '#3c5f6b'),
  oval(4, -30, 13, 13, '#86b3b8'),
  oval(-3, -37, 6, 6, '#ffffff'),
  box(28, -56, 14, 8, CREAM, 2),
]
const columns = (xs: number[]): Mark[] =>
  xs.flatMap((x) => [
    box(x, -134, 26, 134, '#f8ecd0'),
    box(x + 18, -134, 8, 134, '#c5ad82'),
    box(x - 5, -140, 36, 10, '#f8ecd0', 2),
    box(x - 5, -10, 36, 10, '#d8c49c', 2),
  ])

/** Fronts for houses nobody can go into: warm ones for Kenya, and brick for the UK */
const HOUSES = [
  { wall: '#f0c987', shade: '#cb9a56', rc: '#b5553a', rs: '#964027', door: '#2f6f8a' },
  { wall: '#e9e0cf', shade: '#c2b59b', rc: '#7f8a90', rs: '#67717a', door: '#a83a2a' },
  { wall: '#d58d74', shade: '#ad6650', rc: '#6e6a73', rs: '#575460', door: '#2f7a68' },
  { wall: '#9dbbb4', shade: '#77968f', rc: '#a5684a', rs: '#87513a', door: '#f3c145' },
]

const FRONTS: Record<string, (look: number) => Mark[]> = {
  picture: () =>
    building({
      w: 310,
      h: 202,
      wall: '#e58a6d',
      shade: '#bd6248',
      roof: 'flat',
      rc: '#d9b69a',
      sign: { words: 'Picture desk', w: 226, y: 156, back: '#7a2f2a' },
      front: [
        ...pane(24, -104, 128, 78, CREAM, [
          put(
            [
              [8, -62, 34, 26, '#dfa83c'],
              [50, -70, 42, 32, '#6fae9a'],
              [98, -58, 24, 30, '#c8431f'],
              [16, -28, 46, 24, '#8d6bb1'],
              [72, -30, 34, 24, '#e9bf62'],
            ].flatMap(([x, y, w, h, colour]) => [
              box(Number(x), Number(y), Number(w), Number(h), CREAM),
              box(Number(x) + 3, Number(y) + 3, Number(w) - 6, Number(h) - 6, String(colour)),
            ]),
            24,
            -26,
          ),
        ]),
        ...door(204, 110, 58, '#7a2f2a'),
      ],
    }),
  camera: () => [
    ...building({
      w: 350,
      h: 222,
      wall: '#3f9c98',
      shade: '#2b7274',
      rc: '#c9c2b4',
      rs: '#aaa295',
      sign: { words: 'Camera shop', w: 236, y: 186, back: '#f3c145', ink: INK },
      front: [
        ...pane(26, -104, 150, 78, CREAM, [
          box(26, -32, 150, 6, '#7d5533'),
          put(camera(), 60, -32, 0.5),
          put(camera('#7a2f2a'), 114, -32, 0.38),
          box(26, -76, 150, 4, '#7d5533'),
          box(138, -60, 26, 28, INK, 3),
          box(82, -92, 30, 16, '#a83a2a', 3),
          box(124, -94, 14, 18, INK, 2),
        ]),
        ...door(226, 114, 66, CREAM, true),
        ...awning(14, -138, 322, 30, CREAM, '#e2532b'),
      ],
    }),
    put(camera(), 62, -252, 0.95),
  ],
  outdoor: () =>
    building({
      w: 310,
      h: 198,
      wall: '#a9b55e',
      shade: '#7c8b41',
      rc: '#9f5a3c',
      rs: '#84452e',
      sign: { words: 'Outdoor shop', w: 232, y: 154, back: '#3f5230' },
      front: [
        ...pane(160, -102, 124, 76, CREAM, [
          put(
            [
              fill('M10 0l34 -46l34 46z', '#e58a3c'),
              fill('M44 -46l34 46h-22z', '#c26a28'),
              fill('M36 0l8 -28l8 28z', INK),
              box(90, -34, 22, 34, '#2f7a68', 7),
              box(94, -20, 14, 12, '#246053', 3),
            ],
            160,
            -26,
          ),
        ]),
        ...door(46, 108, 60, '#3f5230'),
      ],
    }),
  passport: () =>
    building({
      w: 330,
      h: 216,
      wall: '#ecdcb9',
      shade: '#c5ad82',
      roof: 'flat',
      rc: '#cbb692',
      sign: { words: 'Passport office', w: 264, y: 176, back: '#2f4a6b' },
      front: [
        ...columns([30, 84, 214, 268]),
        ...door(134, 112, 62, '#2f4a6b'),
        box(8, -4, 314, 10, '#b9a58c', 2),
      ],
    }),
  home: () =>
    building({
      w: 230,
      h: 140,
      wall: '#f0c987',
      shade: '#cb9a56',
      rc: '#b5553a',
      rs: '#964027',
      rd: 92,
      front: [
        ...small(28, -96, '#7a4630'),
        ...door(118, 96, 54, '#2f6f8a'),
        box(24, -30, 58, 14, '#7a4630', 3),
        ...[34, 48, 62, 74].map((x, i) => oval(x, -34, 9, 8, i % 2 ? '#d96f83' : '#5f8f45')),
      ],
    }),
  station: () =>
    building({
      w: 330,
      h: 208,
      wall: '#b8644a',
      shade: '#8f4836',
      rc: '#6e6a73',
      rs: '#575460',
      sign: { words: 'Station', w: 170, y: 166, back: '#2f7a68' },
      front: [
        ...[22, 236].flatMap((x) => [
          fill(`M${x - 6} -20v-62a38 38 0 0 1 76 0v62z`, CREAM),
          fill(`M${x} -26v-56a32 32 0 0 1 64 0v56z`, GLASS),
          box(x + 30, -112, 4, 86, CREAM),
          box(x, -74, 64, 4, CREAM),
        ]),
        ...door(132, 112, 66, '#2f7a68', true),
        // The clock
        oval(165, -236, 26, 26, CREAM),
        oval(165, -236, 21, 21, '#ffffff'),
        line('M165 -236V-250M165 -236L174 -231', INK, 3.5),
      ],
    }),
  airport: () =>
    building({
      w: 360,
      h: 190,
      wall: '#dfe5e6',
      shade: '#aab8bd',
      roof: 'flat',
      rc: '#c3ced1',
      sign: { words: 'Airport', w: 184, y: 150, back: '#2f4a6b' },
      front: [
        ...pane(16, -100, 116, 72, '#2f4a6b'),
        ...pane(228, -100, 116, 72, '#2f4a6b'),
        ...door(146, 108, 68, '#2f4a6b', true),
        // A plane over the roof
        put(
          [
            fill('M-60 0Q-50 -16 -30 -14H40Q58 -12 66 -2Q58 8 40 8H-40Q-56 8 -60 0Z', '#ffffff'),
            fill('M-52 -8L-68 -36H-54L-30 -12Z', '#e2532b'),
            fill('M-8 0L-32 34H-16L26 2Z', '#b9c6cb'),
            ...[-20, -6, 8, 22, 36].map((x) => box(x, -8, 7, 6, GLASS, 2)),
          ],
          300,
          -240,
          0.9,
        ),
      ],
    }),
  harbour: () =>
    building({
      w: 270,
      h: 176,
      wall: '#5f93a8',
      shade: '#41718a',
      rc: '#e9e4d8',
      rs: '#c6bfae',
      sign: { words: 'Harbour', w: 176, y: 136, back: CREAM, ink: '#2b5d86' },
      front: [
        ...small(24, -86, CREAM),
        ...small(96, -86, CREAM),
        ...door(168, 92, 56, CREAM),
        // A lifebelt
        { stroke: '#e2532b', d: 'M118 -196a19 19 0 1 0 38 0a19 19 0 1 0 -38 0', width: 12 },
        line('M124 -209l6 6M144 -189l6 6', '#ffffff', 11),
      ],
    }),
  house: (look) => {
    const { door: painted, ...colours } = HOUSES[look % 4] as (typeof HOUSES)[number]
    return building({
      w: 200,
      h: 150,
      ...colours,
      rd: 86,
      front: [
        ...door(34, 92, 50, painted),
        ...small(122, -90, '#f4eee2'),
        box(150, -254, 26, 34, colours.shade),
        box(146, -258, 34, 8, colours.rs),
      ],
    })
  },
}

const PEOPLE = [
  { skin: '#7a4a33', top: '#f3c145', legs: '#33414f' },
  { skin: '#a9714c', top: '#3f7fb0', legs: '#6b5038' },
]

const STREET: Record<string, (look: number) => Mark[]> = {
  lamp: () => [
    box(-4, -150, 8, 150, '#3d4a4f', 2),
    box(-9, -10, 18, 10, '#3d4a4f', 2),
    fill('M-20 -150h40l-8 -14h-24z', '#3d4a4f'),
    box(-14, -150, 28, 8, '#ffe9ae', 3),
  ],
  bench: () => [
    box(-48, -40, 96, 9, '#a5683c', 2),
    box(-48, -28, 96, 8, '#a5683c', 2),
    box(-51, -16, 102, 8, '#c58250', 2),
    box(-40, -42, 6, 42, '#3d4a4f'),
    box(34, -42, 6, 42, '#3d4a4f'),
  ],
  stall: () => {
    const fruit: [number, string, number][] = [
      [20, '#e58a3c', 0],
      [38, '#e58a3c', 0],
      [29, '#f0a04a', 1],
      [62, '#6f9c3a', 0],
      [80, '#7fb044', 0],
      [71, '#8dbd50', 1],
      [104, '#c8431f', 0],
      [120, '#d9552e', 0],
      [112, '#e2694a', 1],
      [142, '#f3c145', 0],
      [155, '#f3c145', 0],
    ]
    const keeper = PEOPLE[0] as (typeof PEOPLE)[number]
    return [
      put(
        [
          box(12, -150, 7, 150, '#7d5533'),
          box(151, -150, 7, 150, '#7d5533'),
          box(70, -96, 30, 44, keeper.top, 8),
          oval(85, -106, 12, 13, keeper.skin),
          fill('M72 -108q0 -16 13 -16q13 0 13 16q-13 -8 -26 0z', '#c8431f'),
          box(0, -56, 170, 56, '#b77643', 3),
          box(0, -20, 170, 20, '#955a30'),
          box(-5, -62, 180, 12, '#cf935c', 2),
          ...fruit.map(([x, colour, up]) => oval(x, -68 - up * 11, 10, 9, colour)),
          ...awning(-10, -166, 190, 32, '#2f7a68', CREAM),
        ],
        -85,
        0,
      ),
    ]
  },
  board: () => [
    put(
      [
        box(8, -96, 6, 96, '#7d5533'),
        box(86, -96, 6, 96, '#7d5533'),
        box(0, -104, 100, 66, '#955a30', 3),
        box(6, -98, 88, 54, '#cf935c'),
        box(12, -92, 26, 34, CREAM),
        box(44, -90, 22, 28, '#ffffff'),
        box(70, -94, 18, 24, '#f3e3a0'),
        box(16, -86, 18, 12, '#6fae9a'),
        line('M17 -68h16M48 -82h14M48 -75h14M74 -86h10', '#8a7f77', 2),
        text('Jobs', 50, -110, 20, INK),
      ],
      -50,
      0,
    ),
  ],
  planter: (look) => [
    put(
      [
        box(0, -26, 70, 26, '#c0673f', 3),
        box(-3, -30, 76, 8, '#d67d52', 2),
        ...[8, 20, 33, 46, 60].flatMap((x, i) => [
          oval(x, -36 - (i % 2) * 7, 12, 10, '#5f8f45'),
          oval(x + 2, -41 - (i % 2) * 7, 5, 4.5, ['#d96f83', '#f3c145', '#fbf0d4'][look % 3] ?? ''),
        ]),
      ],
      -35,
      0,
    ),
  ],
  busstop: () => [
    put(
      [
        fill('M0 -118H170L156 -156H14Z', '#3f7fb0'),
        box(0, -118, 170, 12, '#2b5d86'),
        box(14, -106, 10, 106, '#5f5a55'),
        box(146, -106, 10, 106, '#5f5a55'),
        box(26, -92, 118, 60, '#86b3b8', 0, 0.55),
        box(36, -30, 98, 9, '#7d5533', 2),
        box(44, -22, 8, 22, '#5f5a55'),
        box(118, -22, 8, 22, '#5f5a55'),
        box(38, -152, 94, 30, CREAM, 4),
        text('Bus', 85, -129, 24, INK),
      ],
      -85,
      0,
    ),
  ],
}

// What gives an animal away

const SIGNS: Record<string, (look: number) => Mark[]> = {
  /** Long grass, tall enough to hide a lion */
  grass: (look) => {
    const chance = dice(look + 300)
    const blades = (colour: string, n: number, high: number, wide: number): Mark =>
      line(
        Array.from({ length: n }, () => {
          const x = (chance() - 0.5) * wide
          const tall = high * (0.65 + chance() * 0.45)
          const lean = (chance() - 0.5) * 22 + x * 0.12
          return `M${x.toFixed(1)} 0Q${(x + lean * 0.3).toFixed(1)} ${(-tall * 0.6).toFixed(1)} ${(x + lean).toFixed(1)} ${(-tall).toFixed(1)}`
        }).join(''),
        colour,
        4,
      )
    return [blades('g4', 24, 50, 74), blades('g3', 26, 44, 80), blades('g1', 14, 38, 70)]
  },
  flowers: (look) => {
    const chance = dice(look + 400)
    const stems = Array.from({ length: 13 }, () => [
      (chance() - 0.5) * 70,
      -16 - chance() * 26,
    ]) as [number, number][]
    return [
      line(stems.map(([x, y]) => `M${x * 0.8} 0Q${x} ${y / 2} ${x} ${y}`).join(''), 'leafS', 2.6),
      ...stems.flatMap(([x, y], i) => [
        oval(x, y, 6.5, 5.5, 'flower'),
        oval(x, y, 2.4, 2.2, i % 2 ? '#f3c145' : '#fbf0d4'),
      ]),
    ]
  },
}

export function townThing(kind: string, look: number): Mark[] | undefined {
  const front = FRONTS[kind]
  if (front) return [put(front(look), -(BUILDINGS[kind]?.wide ?? 0) / 2, 0)]
  return (STREET[kind] ?? SIGNS[kind])?.(look)
}

const wide = (kind: string, up: number): [number, number, number, number] => {
  const half = (BUILDINGS[kind]?.wide ?? 0) / 2 + 16
  return [half, up, half, 10]
}

/** How far each reaches from its foot: left, up, right and down */
export const TOWN_REACH: Record<string, [number, number, number, number]> = {
  picture: wide('picture', 290),
  camera: wide('camera', 340),
  outdoor: wide('outdoor', 286),
  passport: wide('passport', 304),
  home: wide('home', 246),
  station: wide('station', 296),
  airport: wide('airport', 286),
  harbour: wide('harbour', 262),
  house: wide('house', 266),
  lamp: [24, 170, 24, 4],
  bench: [54, 46, 54, 4],
  stall: [98, 172, 98, 4],
  board: [54, 134, 54, 4],
  planter: [44, 62, 44, 4],
  busstop: [90, 162, 90, 4],
  grass: [64, 62, 64, 6],
  flowers: [46, 52, 46, 6],
}
