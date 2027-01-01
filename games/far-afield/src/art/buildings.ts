import { BUILDINGS } from '../world/town.ts'
import {
  awning,
  box,
  building,
  CREAM,
  door,
  GLASS,
  INK,
  type Local,
  oval,
  pane,
  put,
  small,
  text,
} from './built.ts'
import { LANDMARKS } from './landmarks.ts'
import { fence, localTo, STREETS } from './local.ts'
import { fill, line, type Mark } from './pen.ts'

/** Drawings of a town. Everything stands on 0, and most of it is centred on 0 too. */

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

const FRONTS: Record<string, (look: number, local?: Local) => Mark[]> = {
  picture: (_, local) =>
    building({
      local,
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
  camera: (_, local) => [
    ...building({
      local,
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
  outdoor: (_, local) =>
    building({
      local,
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
  clothes: (_, local) =>
    building({
      local,
      w: 270,
      h: 214,
      wall: '#8d6bb1',
      shade: '#6c4f8c',
      rc: '#e9cfa6',
      rs: '#cbaf84',
      sign: { words: 'Clothes shop', w: 214, y: 176, back: '#4a3263' },
      front: [
        ...pane(22, -104, 126, 78, CREAM, [
          put(
            [
              // A rail with three things on it
              line('M8 -66H118', '#7d5533', 4),
              ...[
                [26, '#e8553b'],
                [63, '#f3c145'],
                [100, '#2f7a68'],
              ].map(([x, colour]) =>
                fill(
                  `M${Number(x) - 7} -60h14l10 10l-6 7l-4 -3v34h-14v-34l-4 3l-6 -7z`,
                  String(colour),
                ),
              ),
            ],
            22,
            -26,
          ),
        ]),
        ...door(170, 108, 56, '#4a3263'),
        ...awning(10, -132, 250, 24, CREAM, '#d96f83'),
      ],
    }),
  passport: (_, local) =>
    building({
      local,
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
  home: (_, local) =>
    building({
      local,
      w: 230,
      h: 140,
      wall: local?.home?.[0] ?? '#f0c987',
      shade: local?.home?.[1] ?? '#cb9a56',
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
  station: (_, local) =>
    building({
      local,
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
  harbour: (_, local) =>
    building({
      local,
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
  { skin: '#e8b795', top: '#7fa052', legs: '#33414f' },
  { skin: '#5a3626', top: '#e2634a', legs: '#33414f' },
]

/** Each stall's awning, and the colours of what it sells. The first has fruit, in colours of its own */
const STALLS: [string, ...string[]][] = [
  ['#2f7a68'],
  ['#c8523a', '#d96f83', '#fbf0d4', '#f3c145', '#a77bc0'],
  ['#3f6fa0', '#a9bcc4', '#d8dfe0', '#e79a82', '#8fa6b0'],
  ['#d9952f', '#7a3fa0', '#3fb0a8', '#c8431f', '#f3c145'],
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
  stall: (look) => {
    // A flower stall, a fish stall and a cloth stall, as well as the one with fruit
    const [stripe, ...sold] = STALLS[look % STALLS.length] as (typeof STALLS)[number]
    const painted = (colour: string, x: number) =>
      look ? (sold[Math.floor(x / 42) % sold.length] ?? colour) : colour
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
    const keeper = PEOPLE[look % PEOPLE.length] as (typeof PEOPLE)[number]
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
          ...fruit.map(([x, colour, up]) => oval(x, -68 - up * 11, 10, 9, painted(colour, x))),
          ...awning(-10, -166, 190, 32, stripe, CREAM),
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

/** Something in a town, as it's drawn in the town with that plan. Without one it's as they all were at first */
export function townThing(kind: string, look: number, town?: string): Mark[] | undefined {
  const local = localTo(town)
  const centred = (marks: Mark[]) => [put(marks, -(BUILDINGS[kind]?.wide ?? 0) / 2, 0)]
  const landmark = LANDMARKS[kind]
  if (landmark) return centred(landmark())
  if (kind === 'house' && local) return centred(local.house(look))
  const front = FRONTS[kind]
  if (front) return centred(front(look, local))
  if (kind === 'fence') return fence(look, local?.fence)
  return STREETS[kind]?.(look, local) ?? STREET[kind]?.(look)
}

const wide = (kind: string, up: number): [number, number, number, number] => {
  const half = (BUILDINGS[kind]?.wide ?? 0) / 2 + 16
  return [half, up, half, 10]
}

/** How far each reaches from its foot: left, up, right and down */
export const TOWN_REACH: Record<string, [number, number, number, number]> = {
  picture: wide('picture', 310),
  camera: wide('camera', 350),
  outdoor: wide('outdoor', 320),
  passport: wide('passport', 340),
  clothes: wide('clothes', 320),
  home: wide('home', 290),
  station: wide('station', 340),
  airport: wide('airport', 310),
  harbour: wide('harbour', 310),
  house: wide('house', 320),
  ...Object.fromEntries(
    Object.keys(LANDMARKS).map((kind) => [kind, wide(kind, (BUILDINGS[kind]?.high ?? 0) + 20)]),
  ),
  lamp: [24, 170, 24, 4],
  bench: [54, 46, 54, 4],
  stall: [98, 172, 98, 4],
  board: [54, 134, 54, 4],
  planter: [44, 62, 44, 4],
  busstop: [90, 162, 90, 4],
  phone: [30, 138, 30, 4],
  postbox: [20, 78, 20, 4],
  flag: [12, 200, 66, 4],
  minibus: [84, 100, 90, 6],
  boat: [60, 58, 60, 6],
  trough: [30, 22, 30, 6],
  // As long as the longest length, whichever way it goes
  fence: [70, 176, 70, 6],
}
