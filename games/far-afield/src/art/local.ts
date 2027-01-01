import { GATE_LOOK, GOING_AWAY } from '../world/town.ts'
import { box, building, CREAM, door, GLASS, INK, type Local, oval, put, small } from './built.ts'
import { dice, fill, line, type Mark, shade } from './pen.ts'

/** What makes one town look different from another: its walls, its roofs, its houses and its streets. */

/** Courses of bricks or blocks, as thin lines of mortar */
const courses =
  (high: number, wide: number, colour: string, alpha: number) =>
  (w: number, h: number): Mark[] => {
    let d = ''
    for (let y = high, row = 0; y < h; y += high, row++) {
      d += `M0 ${-y}H${w}`
      for (let x = row % 2 ? wide : wide / 2; x < w; x += wide) d += `M${x} ${-y}v${high}`
    }
    return [{ stroke: colour, d, width: 1.6, alpha }]
  }
/** Blocks of stone, no two quite the same shade */
const blocks =
  (high: number, wide: number, light: string, dark: string) =>
  (w: number, h: number, seed: number): Mark[] => {
    const roll = dice(seed)
    const paths = ['', '']
    for (let y = high; y <= h; y += high)
      for (let x = -roll() * wide; x < w; ) {
        const long = wide * (0.6 + roll() * 0.7)
        const [from, to] = [Math.max(0, x), Math.min(w, x + long)]
        const n = Math.floor(roll() * 5)
        if (n < 2 && to > from)
          paths[n] += `M${from + 1} ${-y + 1}H${to - 1}v${high - 2}H${from + 1}z`
        x += long
      }
    return [
      { fill: light, d: paths[0] as string, alpha: 0.35 },
      { fill: dark, d: paths[1] as string, alpha: 0.28 },
      ...courses(high, wide, dark, 0.3)(w, h),
    ]
  }

const chimney = (x: number, y: number, brick: string, pots = 3): Mark[] => [
  box(x, y - 34, pots * 12 + 6, 46, brick),
  box(x - 3, y - 38, pots * 12 + 12, 8, shade(brick, -0.25)),
  ...Array.from({ length: pots }, (_, i) => box(x + 5 + i * 12, y - 52, 8, 15, '#c9784f', 2)),
]
const chimneys =
  (brick: string, pots?: number) =>
  (w: number, h: number, deep: number): Mark[] => [
    ...chimney(14, -h - deep + 12, brick, pots),
    ...(w > 260 ? chimney(w - 62, -h - deep + 12, brick, pots) : []),
  ]

/** A tall sash window */
const sash = (x: number, y: number, w: number, h: number, frame = CREAM): Mark[] => [
  box(x - 4, y - 4, w + 8, h + 8, frame),
  box(x, y, w, h, GLASS),
  box(x, y + h / 2 - 2, w, 4, frame),
  box(x + w / 2 - 1.5, y, 3, h, frame),
  box(x - 7, y + h + 3, w + 14, 6, frame),
]
/** The same window in rows, from the left of each and the top of each row */
const windows = (xs: number[], ys: number[], w: number, h: number, frame?: string): Mark[] =>
  ys.flatMap((y) => xs.flatMap((x) => sash(x, y, w, h, frame)))
/** A door with a round top, and light over it */
const arched = (x: number, w: number, h: number, paint: string, frame: string): Mark[] => [
  fill(`M${x - 7} 0V${-h}a${w / 2 + 7} ${w / 2 + 7} 0 0 1 ${w + 14} 0V0z`, frame),
  fill(`M${x} ${-h}a${w / 2} ${w / 2} 0 0 1 ${w} 0z`, GLASS),
  box(x, -h + 3, w, h - 3, paint),
  box(x + 7, -h + 12, w - 14, h * 0.32, shade(paint, -0.2), 2),
  box(x + 7, -h * 0.5, w - 14, h * 0.34, shade(paint, -0.2), 2),
  oval(x + w - 9, -h * 0.46, 3.5, 3.5, '#f3c66b'),
  box(x - 10, -5, w + 20, 9, '#b9a58c', 2),
]
const one = <T>(from: readonly T[], look: number): T => from[look % from.length] as T

type Style = Local & {
  house: (look: number) => Mark[]
  /** What's round its fields */
  fence: 'rail' | 'stone' | 'poles'
  flag?: Mark[]
}

const DOORS = ['#1f4a63', '#8f2f2a', '#2f6a4a', '#33303a'] as const

const LONDON: Style = {
  home: ['#b9744f', '#8f5538'],
  roof: ['#5f6570', '#4b505a'],
  wall: courses(9, 24, '#3a2018', 0.13),
  top: chimneys('#a5603f'),
  fence: 'rail',
  // A terrace: yellow or red brick over white plaster, with a fanlight and railings
  house: (look) => {
    const brick = one(['#c9a671', '#b06a4c', '#bf9560', '#a45a42'], look)
    return building({
      local: LONDON,
      w: 200,
      h: 206,
      wall: brick,
      shade: shade(brick, -0.22),
      rd: 52,
      front: [
        box(0, -92, 200, 92, '#f3ecdc'),
        box(0, -98, 200, 9, '#ded3bc'),
        box(-4, -206, 208, 12, '#ded3bc'),
        ...windows([24, 86, 148], [-184, -142 + 6], 28, 32),
        ...arched(28, 44, 62, one(DOORS, look + 3), '#ded3bc'),
        ...windows([112, 156], [-76], 26, 46, '#ffffff'),
        line(
          'M92 -24H200M98 -24V0M110 -24V0M122 -24V0M134 -24V0M146 -24V0M158 -24V0M170 -24V0M182 -24V0M194 -24V0',
          INK,
          3,
        ),
      ],
    })
  },
}

const GREY = blocks(17, 40, '#e2d5bd', '#6f6354')
const EDINBURGH: Style = {
  home: ['#cbb890', '#9f8d69'],
  roof: ['#59616c', '#464d57'],
  wall: blocks(17, 40, '#f4ead4', '#5f5548'),
  top: chimneys('#a0937c', 4),
  fence: 'stone',
  flag: [box(0, 0, 60, 38, '#2a5fa8'), line('M2 2L58 36M58 2L2 36', '#ffffff', 7)],
  // A tall tenement, with a stepped gable in the middle of its roof
  house: (look) => {
    const stone = one(['#b3a68e', '#a89a84', '#bdae92', '#9f9586'], look)
    const dark = shade(stone, -0.24)
    const steps = 'M52 -208V-226H62V-240H72V-254H82V-268H118V-254H128V-240H138V-226H148V-208z'
    return [
      ...building({
        local: { ...EDINBURGH, wall: GREY },
        w: 200,
        h: 212,
        wall: stone,
        shade: dark,
        rd: 48,
        front: [
          ...windows([22, 86, 150], [-192, -140], 28, 36, '#e9e2d2'),
          ...windows([92], [-88 + 4], 0.1, 0.1, stone),
          ...arched(24, 42, 58, one(['#7a2230', '#1f4a63', '#2b4a3a', '#3a3346'], look), dark),
          ...windows([96, 148], [-78], 30, 46, '#e9e2d2'),
          box(0, -98, 200, 6, dark),
        ],
      }),
      fill(steps, stone),
      fill('M118 -208V-268H118V-254H128V-240H138V-226H148V-208z', dark),
      ...sash(88, -244, 24, 30, '#e9e2d2'),
    ]
  },
}

const LERWICK: Style = {
  home: ['#f3ecdc', '#cdc3ab'],
  roof: ['#69707a', '#535a64'],
  wall: blocks(14, 30, '#e6e0d2', '#5b5750'),
  top: chimneys('#98918a', 2),
  fence: 'stone',
  flag: [box(0, 0, 60, 38, '#2b74b8'), box(18, 0, 8, 38, '#ffffff'), box(0, 15, 60, 8, '#ffffff')],
  // Low and thick-walled, with small windows and a chimney at each end
  house: (look) => {
    const wash = one(['#f1ece0', '#a9a399', '#e9dfc6', '#b4aca0'], look)
    const bare = look % 2 === 1
    return building({
      local: { ...LERWICK, ...(bare ? {} : { wall: () => [] }) },
      w: 200,
      h: 124,
      wall: wash,
      shade: shade(wash, -0.2),
      rd: 70,
      front: [
        ...sash(20, -92, 26, 34, '#ffffff'),
        ...sash(154, -92, 26, 34, '#ffffff'),
        ...door(80, 78, 42, one(['#2b6f9c', '#c8402f', '#2f7a58', '#e0a92e'], look)),
        ...chimney(158, -182, shade(wash, -0.14), 2),
        // Dormers, to get a bedroom under the roof
        ...[34, 120].flatMap((x) => [
          fill(`M${x - 5} -132V-158L${x + 20} -178L${x + 45} -158V-132z`, shade(wash, -0.08)),
          line(`M${x - 9} -155L${x + 20} -179L${x + 49} -155`, '#4b525c', 7),
          box(x + 6, -158, 28, 24, '#ffffff'),
          box(x + 9, -155, 22, 18, GLASS),
        ]),
      ],
    })
  },
}

const CARDIFF: Style = {
  home: ['#b9a79b', '#8f7e74'],
  roof: ['#6b6475', '#554f60'],
  wall: blocks(13, 26, '#eadcc8', '#5d4a44'),
  top: chimneys('#b06a4e', 3),
  fence: 'rail',
  flag: [
    box(0, 0, 60, 19, '#ffffff'),
    box(0, 19, 60, 19, '#2f8a4a'),
    fill(
      'M9 22l6 -7l-3 -6l8 3l5 -7l4 8l12 -3l-3 6l9 5l7 -5l-3 8l-8 3l2 7l-6 -5l-9 0l-1 6l-5 -5l-7 1z',
      '#c8322b',
    ),
  ],
  // A terrace in grey stone, with brick corners and a painted bay window
  house: (look) => {
    const stone = one(['#a89c94', '#b5a596', '#9c9592', '#ad9d8d'], look)
    const paint = one(['#f0c54e', '#7fb8c9', '#e88f86', '#8fbf8a'], look)
    const brick = '#e3c07a'
    return building({
      local: CARDIFF,
      w: 200,
      h: 164,
      wall: stone,
      shade: shade(stone, -0.22),
      rd: 72,
      front: [
        ...[0, 188].map((x) => box(x, -164, 12, 164, brick)),
        box(0, -164, 200, 9, brick),
        ...[28, 118].flatMap((x) => [
          box(x - 11, -146, 50, 56, brick),
          ...sash(x, -140, 28, 40, '#ffffff'),
        ]),
        ...arched(24, 42, 58, paint, brick),
        // The bay, with its own little roof
        fill('M88 0V-74H178V0z', shade(paint, 0.35)),
        fill('M178 0V-74L190 -66V0z', shade(paint, -0.1)),
        fill('M82 -74L94 -90H176L194 -68H82z', '#6b6475'),
        ...[98, 140].flatMap((x) => sash(x, -62, 28, 36, '#ffffff')),
        box(88, -14, 90, 14, stone),
      ],
    })
  },
}

const BELFAST: Style = {
  home: ['#b55a41', '#8a402e'],
  roof: ['#57525d', '#45414b'],
  wall: courses(9, 24, '#431a12', 0.2),
  top: chimneys('#9c4a36'),
  fence: 'rail',
  // Red brick with cream bands, like the streets by the shipyard
  house: (look) => {
    const brick = one(['#a84b36', '#b55a41', '#9c4433', '#ad5340'], look)
    const band = '#ead9b4'
    return building({
      local: BELFAST,
      w: 200,
      h: 172,
      wall: brick,
      shade: shade(brick, -0.24),
      rd: 66,
      front: [
        box(0, -172, 200, 8, band),
        box(0, -92, 200, 7, band),
        box(0, -62, 200, 4, band),
        ...[30, 132].flatMap((x) => [
          box(x - 9, -154, 50, 10, band),
          ...sash(x, -142, 32, 40, '#f6f1e4'),
        ]),
        ...arched(34, 44, 58, one(['#22578a', '#2f7a4a', '#f0b93a', '#1f2a3a'], look), band),
        box(116, -84, 66, 10, band),
        ...sash(124, -72, 50, 44, '#f6f1e4'),
        ...[126, 142, 158, 172].map((x, i) => oval(x, -22, 9, 7, i % 2 ? '#e86f83' : '#5f8f45')),
      ],
    })
  },
}

const NAIROBI: Style = {
  home: ['#f0c987', '#cb9a56'],
  roof: ['#b9543a', '#98422d'],
  top: (w, h, deep) =>
    w < 300
      ? []
      : [
          // A tank on the roof, for when the water's off
          box(w - 74, -h - deep - 22, 44, 40, '#2c3238', 6),
          box(w - 78, -h - deep - 26, 52, 9, '#3c444b', 4),
          box(w - 74, -h - deep - 6, 44, 4, '#4a535b'),
        ],
  fence: 'poles',
  flag: [
    box(0, 0, 60, 38, '#1f1c1f'),
    box(0, 11, 60, 16, '#ffffff'),
    box(0, 13, 60, 12, '#b5322c'),
    box(0, 27, 60, 11, '#2c7a45'),
    oval(30, 19, 6, 13, '#8f2420'),
    line('M30 7V31', '#ffffff', 2),
  ],
  // Flats with a balcony each, and washing out to dry
  house: (look) => {
    const wall = one(['#efc27a', '#e7a07c', '#d8dccb', '#f0dba4'], look)
    const rail = one(['#2f7a86', '#a8452f', '#4f7a3a', '#7a4a8a'], look)
    const flat = (y: number, i: number): Mark[] => [
      box(20, y, 72, 44, shade(wall, -0.3)),
      box(28, y + 6, 24, 38, GLASS),
      box(58, y + 6, 28, 24, GLASS),
      box(14, y + 30, 84, 20, rail, 2),
      box(14, y + 48, 84, 6, shade(rail, -0.3)),
      ...['#f6f1e6', '#e2634a', '#f3c145'].map((each, n) =>
        box(24 + ((n * 22 + i * 9) % 60), y + 20, 13, 17, each),
      ),
      ...small(124, y + 4, CREAM),
    ]
    return building({
      w: 200,
      h: 214,
      wall,
      shade: shade(wall, -0.2),
      roof: 'flat',
      rc: shade(wall, -0.12),
      rd: 46,
      front: [
        ...flat(-198, 0),
        ...flat(-134, 1),
        box(0, -72, 200, 7, shade(wall, -0.25)),
        ...door(34, 60, 44, rail),
        box(108, -58, 74, 58, '#8a8f92'),
        line('M108 -46h74M108 -34h74M108 -22h74M108 -10h74', '#6f7477', 3),
        box(134, -266, 40, 34, '#2c3238', 6),
        box(130, -270, 48, 8, '#3c444b', 4),
      ],
    })
  },
}

const MOMBASA: Style = {
  home: ['#f6efdf', '#cdbf9f'],
  roof: ['#c9a56a', '#a88449'],
  wall: (w, h, seed) => {
    // Coral stone shows where the plaster's thin
    const roll = dice(seed)
    const d = Array.from({ length: 9 }, () => {
      const [x, y] = [roll() * (w - 34), -20 - roll() * (h - 40)]
      return `M${x} ${y}h${12 + roll() * 20}v5h${-10 - roll() * 9}z`
    })
    return [{ fill: '#8a7152', d: d.join(''), alpha: 0.22 }]
  },
  fence: 'poles',
  flag: NAIROBI.flag as Mark[],
  // White walls, a carved door with brass studs, and a wooden balcony to catch the breeze
  house: (look) => {
    const wall = one(['#f6efdf', '#f2e2c4', '#e6ece6', '#f3e9d6'], look)
    const wood = one(['#6b4026', '#7d5230', '#5a3a2a', '#2f6a72'], look)
    const pale = shade(wood, 0.22)
    return [
      ...building({
        local: MOMBASA,
        w: 200,
        h: 196,
        wall,
        shade: shade(wall, -0.18),
        roof: 'flat',
        rc: shade(wall, -0.1),
        rd: 50,
        front: [
          // The balcony
          box(18, -176, 164, 10, wood),
          box(24, -166, 152, 50, shade(wood, -0.35)),
          ...[24, 61, 98, 135, 170].map((x) => box(x, -168, 7, 54, wood)),
          box(18, -134, 164, 24, pale),
          line(Array.from({ length: 15 }, (_, i) => `M${26 + i * 11} -134v22`).join(''), wood, 4),
          box(14, -112, 172, 9, wood),
          box(20, -103, 164, 7, '#000000', 0, 0.14),
          // The door
          box(28, -92, 66, 92, pale, 3),
          box(35, -85, 52, 85, wood),
          box(59, -85, 4, 85, pale),
          ...[-72, -52, -32, -14].flatMap((y) =>
            [43, 52, 70, 79].map((x) => oval(x, y, 2.8, 2.8, '#e9bf62')),
          ),
          box(24, -5, 74, 9, '#b9a58c', 2),
          // A window with a pointed arch
          fill('M122 -34V-64Q124 -80 142 -88Q160 -80 162 -64V-34z', wood),
          fill('M128 -38V-62Q130 -74 142 -80Q154 -74 156 -62V-38z', GLASS),
          line('M142 -80V-38M128 -58H156', wood, 4),
        ],
      }),
      // Battlements along the front of the roof
      ...[4, 34, 64, 94, 124, 154, 180].map((x) => box(x, -212, 17, 16, wall, 3)),
    ]
  },
}

const STYLES: Record<string, Style> = {
  london: LONDON,
  edinburgh: EDINBURGH,
  lerwick: LERWICK,
  cardiff: CARDIFF,
  belfast: BELFAST,
  nairobi: NAIROBI,
  mombasa: MOMBASA,
}
/** How a town looks, by the name of its plan */
export const localTo = (town: string | undefined): Style | undefined => STYLES[town ?? '']

const TUFTS = (from: number, to: number): string => {
  let d = ''
  for (let x = from; x < to; x += 17) d += `M${x} 2l-3 -9M${x + 3} 2l1 -11M${x + 6} 2l4 -8`
  return d
}

/** A length of fence, a length that goes away from us, or an open gate. Each tile's 32 across */
export function fence(look: number, kind: Style['fence'] = 'rail'): Mark[] {
  const wood = kind === 'poles' ? '#8a6a48' : '#94704a'
  const pale = shade(wood, 0.22)
  const post = (x: number, y: number, high = 40): Mark[] => [
    box(x - 4, y - high, 8, high, wood, 2),
    box(x - 4, y - high, 4, high, pale, 2),
  ]
  if (look >= GATE_LOOK)
    // Swung back into the field, so there's a way in
    return [
      ...post(3, 0, 48),
      ...post(61, 0, 48),
      fill('M5 -42L22 -62V-26L5 -6z', shade(wood, -0.12)),
      fill('M8 -34L19 -47V-41L8 -28zM8 -20L19 -33V-27L8 -14z', '#6f8a4a'),
    ]
  if (look > GOING_AWAY) {
    const long = (look - GOING_AWAY) * 32
    if (kind === 'stone') return stoneAway(long)
    const rails = kind === 'poles' ? [-32, -21, -10] : [-31, -16]
    return [
      ...rails.map((y) => box(-2.5, y - long + 2, 5, long, shade(wood, -0.1))),
      ...Array.from({ length: look - GOING_AWAY }, (_, i) =>
        post(0, -long + 32 * (i + 1) - 4),
      ).flat(),
    ]
  }
  const long = look * 32
  const left = -long / 2
  if (kind === 'stone') return stoneAcross(left, long)
  const posts = Array.from({ length: look }, (_, i) => post(left + 16 + i * 32, 0)).flat()
  if (kind === 'poles')
    return [
      ...[-33, -22, -11].map((y, i) =>
        line(`M${left} ${y}q${long / 2} ${i % 2 ? 4 : -4} ${long} 0`, i % 2 ? pale : wood, 5),
      ),
      ...posts,
      line(TUFTS(left + 6, -left), '#7f8f4a', 2.2),
    ]
  return [
    box(left, -34, long, 7, pale),
    box(left, -29, long, 2, wood),
    box(left, -19, long, 7, pale),
    box(left, -14, long, 2, wood),
    ...posts,
    line(TUFTS(left + 6, -left), '#6f9a4a', 2.2),
  ]
}

const STONE = ['#a8a297', '#979186', '#b8b2a5', '#8b867c'] as const
/** A wall with no mortar, and stones on end along its top */
function stoneAcross(left: number, long: number): Mark[] {
  const roll = dice(long)
  const marks = [box(left, -30, long, 32, '#77726a')]
  for (let row = 0; row < 3; row++)
    for (let x = left; x < left + long - 2; ) {
      const wide = Math.min(12 + roll() * 12, left + long - x)
      marks.push(
        box(x + 0.8, -9.5 - row * 10, wide - 1.6, 8.8, one(STONE, Math.floor(roll() * 4)), 3),
      )
      x += wide
    }
  for (let x = left; x < left + long - 3; x += 8)
    marks.push(box(x + 0.5, -40 + roll() * 3, 7, 12, one(STONE, Math.floor(roll() * 4)), 2))
  return marks
}
function stoneAway(long: number): Mark[] {
  const roll = dice(long + 1)
  const marks = [box(-9, -32 - long + 2, 18, long + 30, '#77726a', 3)]
  for (let y = -34 - long + 4; y < -36; y += 9)
    marks.push(box(-8, y, 16, 8, one(STONE, Math.floor(roll() * 4)), 3))
  for (let row = 0; row < 3; row++)
    marks.push(
      box(-8, -9.5 - row * 10, 9, 8.8, one(STONE, row), 3),
      box(1.5, -9.5 - row * 10, 6.5, 8.8, one(STONE, row + 2), 3),
    )
  return marks
}

const wheel = (x: number): Mark[] => [oval(x, -13, 14, 14, INK), oval(x, -13, 6, 6, '#b9c0c2')]

/** What's only in some streets */
export const STREETS: Record<string, (look: number, style?: Style) => Mark[]> = {
  phone: () => [
    box(-24, -116, 48, 116, '#c42f2a', 3),
    box(-26, -124, 52, 12, '#a62420', 3),
    fill('M-22 -124Q0 -136 22 -124z', '#c42f2a'),
    box(-17, -112, 34, 8, '#fff6e0'),
    box(-17, -98, 34, 74, '#bcd5d6'),
    line(
      'M-17 -86h34M-17 -74h34M-17 -62h34M-17 -50h34M-17 -38h34M-8 -98V-24M8 -98V-24',
      '#c42f2a',
      3,
    ),
    box(17, -116, 7, 116, '#000000', 0, 0.16),
    box(-27, -6, 54, 8, '#8f1f1c', 1),
  ],
  postbox: () => [
    box(-15, -62, 30, 62, '#c42f2a', 3),
    box(6, -62, 9, 62, '#000000', 0, 0.16),
    fill('M-18 -62Q-16 -74 0 -75Q16 -74 18 -62z', '#a62420'),
    box(-10, -52, 20, 5, INK, 2),
    box(-7, -43, 14, 14, '#fff6e0', 1),
    box(-17, -7, 34, 8, '#2a2326', 1),
  ],
  flag: (_, style) => [
    box(-3, -190, 6, 190, '#d9dcd8', 2),
    box(1, -190, 2, 190, '#a5aaa8'),
    oval(0, -192, 5, 5, '#e9bf62'),
    box(-9, -8, 18, 9, '#a39a8c', 2),
    put(
      style?.flag ?? [
        box(0, 0, 60, 38, '#2a3f7c'),
        line('M0 0L60 38M60 0L0 38', '#ffffff', 8),
        line('M0 0L60 38M60 0L0 38', '#c8322b', 3),
        line('M30 0V38M0 19H60', '#ffffff', 12),
        line('M30 0V38M0 19H60', '#c8322b', 7),
      ],
      3,
      -186,
    ),
  ],
  // A matatu, which is never plain
  minibus: () => [
    box(-78, -74, 150, 62, '#7a3fa0', 12),
    fill('M52 -74Q78 -70 84 -40V-14H52z', '#7a3fa0'),
    box(-78, -40, 162, 9, '#f3c145'),
    box(-78, -30, 162, 5, '#3fb0a8'),
    box(-70, -68, 30, 24, GLASS, 4),
    box(-36, -68, 30, 24, GLASS, 4),
    box(-2, -68, 30, 24, GLASS, 4),
    fill('M34 -68H56Q68 -64 73 -44H34z', GLASS),
    box(-66, -82, 110, 8, '#d9dcd8', 3),
    box(-54, -96, 34, 15, '#c9784f', 3),
    box(-16, -92, 24, 11, '#5f8f45', 3),
    box(-78, -16, 164, 7, '#3a2a48', 3),
    oval(80, -26, 5, 5, '#ffe9ae'),
    ...wheel(-48),
    ...wheel(50),
  ],
  // A small boat drawn up on the quay
  boat: () => [
    box(-44, -6, 90, 8, '#000000', 4, 0.2),
    fill('M-54 -34Q0 -24 56 -38Q48 -4 24 -2H-28Q-48 -6 -54 -34z', '#2b6f9c'),
    fill('M-54 -34Q0 -24 56 -38L54 -30Q0 -16 -52 -27z', CREAM),
    fill('M-44 -32Q0 -24 46 -34Q0 -40 -44 -32z', '#7d5533'),
    line('M-20 -32L-34 -50M14 -33L34 -52', '#c58250', 4),
  ],
  trough: () => [
    box(-26, -16, 52, 16, '#8b9094', 3),
    box(-23, -18, 46, 7, '#9fc6cf', 3),
    box(-20, -2, 7, 5, '#6a6f73'),
    box(13, -2, 7, 5, '#6a6f73'),
  ],
}
