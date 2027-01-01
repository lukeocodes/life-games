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

/** Snakes, lizards, newts, frogs and turtles, each kind with a body of its own. They all face right. */

type Draw = (look: Look, colours: string[]) => Mark[]

/** Places along a body every so often, with which way it's going there */
function along(spine: Joint[], step: number): { x: number; y: number; r: number; turn: number }[] {
  const places = []
  let left = step
  for (let i = 0; i < spine.length - 1; i++) {
    const [ax, ay, ar] = spine[i] as Joint
    const [bx, by, br] = spine[i + 1] as Joint
    const long = Math.hypot(bx - ax, by - ay)
    for (; left < long; left += step) {
      const k = left / long
      places.push({
        x: Math.round(ax + (bx - ax) * k),
        y: Math.round(ay + (by - ay) * k),
        r: (ar + (br - ar) * k) / 2,
        turn: Math.atan2(by - ay, bx - ax),
      })
    }
    left -= long
  }
  return places
}
const tongue = (x: number, y: number): Mark =>
  line(`M${x} ${y}l11 2l6 -4M${x + 11} ${y + 2}l6 3`, '#c2352b', 1.8)

/** A lizard's leg, out to the side, with long thin toes */
const sprawl = (
  [x, y]: [number, number],
  elbow: [number, number],
  foot: number,
  wide: number,
  colour: string,
  toe = 9,
): Mark[] => [
  line(
    `M${foot} -3l${toe} -4M${foot} -3l${toe + 2} 1M${foot} -3l${toe - 1} 4M${foot} -3l${toe * 0.4} 5`,
    colour,
    Math.max(1.8, wide * 0.22),
  ),
  solid(
    limb([
      [x, y, wide],
      [...elbow, wide * 0.72],
      [foot, -4, wide * 0.5],
    ]),
    colour,
    [-1, -1],
  ),
]
const sprinkle = (
  seed: number,
  many: number,
  [x, y, w, h]: number[],
  colour: string,
  size: number,
): Mark => {
  const roll = dice(seed)
  let d = ''
  for (let i = 0; i < many; i++)
    d += `M${Math.round((x ?? 0) + roll() * (w ?? 0))} ${Math.round((y ?? 0) + roll() * (h ?? 0))}h.1`
  return line(d, colour, size)
}

/** Vipers: short, very thick, and a head like an arrow */
const viper: Draw = (look, [back = '#aa9988', belly = '#ccbbaa', dark = '#332222']) => {
  const wide = look.has('slim') ? 21 : 32
  const spine: Joint[] = [
    [-12, -3, 3],
    [14, -6, 9],
    [34, -16, wide * 0.7],
    [62, -26, wide],
    [92, -17, wide],
    [118, -18, wide * 0.95],
    [140, -30, wide * 0.72],
    [156, -32, wide * 0.5],
    [168, -28, wide * 0.5],
  ]
  let marks = ''
  const places = along(spine, look.has('slim') ? 8 : 15)
  if (look.has('slim'))
    marks = places.map(({ x, y }, i) => `${i ? 'L' : 'M'}${x} ${y - 2 + (i % 2 ? 5 : -5)}`).join('')
  else
    for (const { x, y, r } of places.slice(1, -2))
      marks += `M${x - 5} ${Math.round(y - r)}L${x + 5} ${Math.round(y - 1)}L${x - 5} ${Math.round(y + r)}`
  const big = look.has('slim') ? 0.8 : 1
  return [
    solid(limb(spine), back, [-1, -4], [line(marks, dark, look.has('slim') ? 5 : 5.5)]),
    tongue(166 + 32 * big, -22),
    {
      move: [big, 0, 0, big, 166, -28],
      marks: [
        solid(
          curve([
            [-10, -5],
            [-2, -17],
            [12, -17],
            [30, -3],
            [34, 5],
            [26, 11],
            [4, 13],
            [-10, 8],
          ]),
          back,
          [-1, -2],
          [fill('M-20 6Q10 4 40 5V20H-20Z', belly), line('M18 -6L0 6', dark, 4)],
        ),
        line('M34 6Q20 9 8 7', shade(back, -0.5), 1.8),
        dot(18, -6, 3.4, '#d9a53a'),
        line('M18 -9v6', INK, 1.8),
      ],
    },
  ]
}

/** A python, in a heap */
const python: Draw = (_look, [back = '#a8824a', belly = '#d9bf8a', dark = '#4a3320']) => {
  const coil = (a: number, b: number, y: number, wide: number): Mark => {
    let blots = ''
    for (let x = a + 4; x < b; x += 24) blots += `M${x} ${y - 7}l9 4l-3 8`
    return solid(
      limb([
        [a, y, wide],
        [(a + b) / 2, y + 3, wide * 1.08],
        [b, y, wide],
      ]),
      back,
      [-1, -5],
      [line(blots, dark, 11), line(`M${a - 20} ${y + wide * 0.42}H${b + 20}`, belly, 5)],
    )
  }
  return [
    solid(
      limb([
        [0, -14, 18],
        [-30, -6, 15],
        [-62, -14, 13],
        [-94, -6, 10],
        [-126, -10, 7],
        [-156, -4, 3],
      ]),
      back,
      [-1, -2],
    ),
    coil(10, 138, -17, 34),
    coil(28, 120, -44, 32),
    solid(
      limb([
        [44, -68, 28],
        [84, -72, 30],
        [118, -66, 27],
        [144, -56, 21],
        [160, -56, 17],
      ]),
      back,
      [-1, -4],
      [line('M44 -74l12 5M72 -80l12 7M100 -76l11 6M126 -68l8 5', dark, 10)],
    ),
    tongue(194, -50),
    solid(
      curve([
        [152, -64],
        [166, -70],
        [182, -64],
        [196, -54],
        [192, -47],
        [172, -45],
        [152, -48],
      ]),
      back,
      [-1, -2],
      [fill('M148 -50Q170 -52 200 -52V-40H148Z', belly), line('M196 -56L152 -60', dark, 5)],
    ),
    dot(180, -59, 3, INK),
    dot(181, -60, 1, GLINT),
  ]
}

/** A cobra, reared up with its hood out */
const cobra: Draw = (_look, [back = '#7a5c3a', belly = '#c8a874', dark = '#3c2c1c']) => [
  solid(
    limb([
      [-140, -4, 3],
      [-108, -10, 6],
      [-76, -5, 9],
      [-44, -11, 11],
      [-16, -7, 13],
      [10, -14, 15],
      [44, -9, 18],
      [84, -9, 19],
    ]),
    back,
    [-1, -3],
  ),
  solid(
    limb([
      [20, -24, 16],
      [56, -26, 20],
      [90, -22, 20],
      [104, -10, 19],
      [70, -9, 19],
      [34, -9, 17],
    ]),
    back,
    [-1, -3],
  ),
  solid(
    limb([
      [60, -26, 20],
      [88, -34, 20],
      [100, -56, 20],
      [100, -82, 22],
    ]),
    back,
    [-1, -2],
    [line('M74 -24L96 -36L108 -58L108 -90', belly, 9)],
  ),
  solid(
    curve([
      [90, -60],
      [76, -88],
      [78, -114],
      [96, -128],
      [114, -126],
      [126, -110],
      [124, -86],
      [110, -60],
    ]),
    back,
    [-2, -3],
    [
      fill(
        curve([
          [98, -56],
          [94, -90],
          [102, -124],
          [122, -122],
          [118, -86],
          [108, -56],
        ]),
        belly,
      ),
      line('M97 -74h17M96 -84h22M96 -94h24M98 -104h22', shade(belly, -0.2), 2),
      fill('M92 -112Q106 -102 122 -110L120 -100Q106 -94 93 -102Z', dark),
    ],
  ),
  tongue(138, -122),
  solid(
    curve([
      [92, -130],
      [104, -140],
      [122, -138],
      [138, -128],
      [138, -121],
      [122, -116],
      [98, -118],
    ]),
    back,
    [-1, -2],
    [fill('M88 -119Q116 -124 144 -124V-108H88Z', belly)],
  ),
  dot(122, -129, 3, INK),
  dot(123, -130, 1, GLINT),
]

/** Small quick lizards */
const lizard: Draw = (look, [back = '#776655', belly = '#ccbb99', dark = '#443322']) => {
  const on: Mark[] = [fill('M-120 -2Q40 -10 150 -14V12H-120Z', belly)]
  if (look.has('spots'))
    on.push(
      sprinkle(17, 44, [-30, -34, 160, 20], dark, 4.6),
      line('M6 -18h.1M26 -19h.1M48 -20h.1M70 -20h.1M92 -20h.1', shade(belly, 0.3), 3.4),
    )
  else
    on.push(
      line('M-70 -9Q30 -30 124 -30', dark, 2.6),
      line('M-50 -6Q40 -18 124 -20', dark, 4),
      line('M-50 -9Q40 -23 124 -24', shade(belly, 0.15), 1.8),
    )
  return [
    ...sprawl([30, -14], [44, -12], 48, 10, shade(back, -0.25)),
    ...sprawl([104, -18], [116, -12], 122, 9, shade(back, -0.25)),
    solid(
      limb([
        [-128, -12, 2],
        [-98, -4, 4],
        [-56, -5, 8],
        [-10, -12, 14],
        [30, -18, 21],
        [74, -20, 23],
        [106, -24, 18],
        [122, -29, 16],
      ]),
      back,
      [-1, -4],
      on,
    ),
    ...sprawl([14, -12], [-2, -14], 6, 12, back, 11),
    ...sprawl([96, -16], [84, -10], 94, 10, back),
    solid(
      curve([
        [114, -37],
        [130, -43],
        [146, -38],
        [160, -29],
        [158, -23],
        [140, -19],
        [116, -21],
      ]),
      back,
      [-1, -3],
      [fill('M108 -21Q136 -24 166 -26V-10H108Z', belly)],
    ),
    line('M159 -26Q146 -24 136 -27', shade(back, -0.5), 1.8),
    dot(122, -30, 3, dark, 4),
    ...eyeAt(141, -33, 3.2),
  ]
}

/** An agama, doing press-ups on a rock to show off */
const agama: Draw = (_look, [back = '#3a4fae', head = '#f07a2e', dark = '#2b3a86']) => {
  const tail = shade(back, 0.35)
  return [
    solid(
      curve([
        [-20, 2],
        [-6, -10],
        [40, -16],
        [110, -17],
        [132, -8],
        [140, 2],
      ]),
      '#a39a90',
      [-1, -4],
    ),
    solid(
      limb([
        [30, -34, 12],
        [46, -26, 10],
        [44, -16, 7],
      ]),
      dark,
      [-1, -1],
    ),
    solid(
      limb([
        [98, -54, 11],
        [114, -36, 9],
        [114, -18, 6],
      ]),
      dark,
      [-1, -1],
    ),
    line('M44 -15h12M114 -16h12', dark, 4),
    solid(
      limb([
        [-104, -2, 3],
        [-70, -6, 6],
        [-34, -16, 10],
        [0, -27, 15],
        [26, -36, 24],
        [60, -47, 29],
        [90, -60, 24],
        [106, -72, 19],
      ]),
      back,
      [-1, -4],
      [
        line('M-120 -2L-40 -18', tail, 24),
        line('M-58 -24l6 30M-76 -20l6 28M-94 -16l4 24', dark, 5),
        fill(
          curve([
            [84, -90],
            [126, -90],
            [126, -54],
            [98, -42],
            [84, -56],
          ]),
          head,
        ),
      ],
    ),
    solid(
      limb([
        [20, -32, 15],
        [0, -24, 10],
        [10, -14, 7],
      ]),
      back,
      [-1, -1],
    ),
    solid(
      limb([
        [90, -54, 13],
        [78, -34, 9],
        [88, -17, 7],
      ]),
      back,
      [-1, -1],
    ),
    line('M10 -14h13M8 -14l10 4M88 -16h13M86 -16l10 4', back, 4),
    line('M82 -76l-5 -6M90 -81l-5 -7M98 -86l-4 -8', head, 4),
    solid(
      curve([
        [94, -84],
        [104, -98],
        [122, -100],
        [144, -88],
        [146, -80],
        [130, -73],
        [106, -68],
      ]),
      head,
      [-1, -3],
    ),
    line('M145 -82Q130 -80 120 -84', shade(head, -0.5), 2),
    dot(106, -82, 3.4, shade(head, -0.45)),
    ...eyeAt(124, -90, 3.2),
  ]
}

/** A gecko, seen from above, with a pad on the end of every toe */
const gecko: Draw = (_look, [back = '#cbb9a0', belly = '#e6dac6', dark = '#8a7660']) => {
  const hand = (x: number, y: number, way: number): Mark[] => {
    const tips = [-0.9, -0.3, 0.3, 0.9].map((turn): [number, number] => [
      x + Math.cos(way + turn) * 11,
      y + Math.sin(way + turn) * 11,
    ])
    return [
      line(tips.map(([tx, ty]) => `M${x} ${y}L${tx} ${ty}`).join(''), back, 3),
      ...tips.map(([tx, ty]) => dot(tx, ty, 3.2, belly)),
    ]
  }
  const leg = (joints: Joint[], way: number): Mark[] => {
    const [x, y] = joints[joints.length - 1] ?? [0, 0]
    return [...hand(x, y, way), solid(limb(joints), back, [-1, -1])]
  }
  return [
    ...leg(
      [
        [28, -46, 13],
        [14, -68, 9],
        [-4, -74, 6],
      ],
      -2.6,
    ),
    ...leg(
      [
        [28, -34, 13],
        [26, -12, 9],
        [6, -8, 6],
      ],
      2.7,
    ),
    ...leg(
      [
        [92, -48, 11],
        [102, -70, 8],
        [122, -76, 6],
      ],
      -0.6,
    ),
    ...leg(
      [
        [92, -32, 11],
        [92, -10, 8],
        [112, -6, 6],
      ],
      0.5,
    ),
    solid(
      limb([
        [-88, -22, 3],
        [-62, -20, 8],
        [-30, -32, 13],
        [8, -40, 13],
        [40, -40, 27],
        [70, -40, 29],
        [98, -40, 21],
        [112, -40, 16],
      ]),
      back,
      [-1, -3],
      [
        line(
          'M-66 -34v26M-46 -42v26M-24 -48v30M-2 -54v28M24 -58v34M46 -62v42M68 -62v42M90 -60v40',
          dark,
          5,
        ),
      ],
    ),
    solid(
      curve([
        [104, -50],
        [122, -58],
        [142, -52],
        [154, -40],
        [142, -28],
        [122, -22],
        [104, -30],
      ]),
      back,
      [-1, -3],
      [line('M116 -44h.1M124 -36h.1M132 -42h.1', dark, 4)],
    ),
    ...[-53, -27].flatMap((y) => [dot(133, y, 5, '#e2b53c'), line(`M130 ${y}h6`, INK, 2.4)]),
  ]
}

/** A monitor: a lizard as long as a person, with its neck up and its tongue out */
const monitor: Draw = (_look, [back = '#5c5a40', belly = '#c9bf72', dark = '#333326']) => {
  let rings = ''
  for (let x = -104; x < 110; x += 16)
    rings += `M${x} -50h.1M${x + 7} -40h.1M${x - 2} -32h.1M${x + 5} -22h.1M${x} -12h.1`
  return [
    ...sprawl([34, -26], [52, -18], 56, 17, shade(back, -0.25), 13),
    ...sprawl([106, -32], [122, -20], 126, 15, shade(back, -0.25), 12),
    solid(
      limb([
        [-140, -4, 3],
        [-96, -6, 9],
        [-44, -12, 17],
        [6, -24, 28],
        [52, -32, 38],
        [92, -36, 34],
        [120, -48, 23],
        [140, -66, 18],
        [154, -74, 17],
      ]),
      back,
      [-1, -5],
      [
        fill('M-150 0Q0 -8 92 -19L130 -38L160 -66L180 -40L120 20H-150Z', shade(belly, -0.1)),
        line(rings, belly, 4.6),
      ],
    ),
    ...sprawl([14, -22], [-8, -24], 4, 20, back, 14),
    ...sprawl([98, -30], [84, -16], 96, 17, back, 13),
    tongue(206, -72),
    solid(
      curve([
        [146, -82],
        [162, -88],
        [182, -84],
        [206, -76],
        [206, -69],
        [184, -65],
        [152, -64],
      ]),
      back,
      [-1, -3],
      [fill('M146 -66Q176 -71 214 -72V-50H146Z', belly)],
    ),
    line('M206 -72Q184 -70 170 -72', dark, 2),
    dot(198, -76, 1.6, dark),
    ...eyeAt(174, -79, 3.4),
  ]
}

/** A skink: shiny and smooth, on tiny legs, with a bright tail */
const skink: Draw = (_look, [back = '#3a2f28', side = '#e87a2c', tail = '#2f8ac0']) => [
  ...sprawl([34, -10], [46, -8], 48, 7, shade(back, -0.1), 6),
  ...sprawl([114, -12], [124, -8], 126, 7, shade(back, -0.1), 6),
  solid(
    limb([
      [-118, -8, 3],
      [-84, -4, 8],
      [-40, -8, 15],
      [10, -14, 22],
      [60, -16, 25],
      [110, -18, 23],
      [136, -22, 19],
      [154, -22, 14],
      [164, -20, 9],
    ]),
    back,
    [-1, -4],
    [
      fill('M10 -13L170 -17V8H10Z', side),
      fill('M-130 -30L4 -34Q-8 -12 2 8H-130Z', tail),
      line('M0 -24Q70 -32 156 -30M0 -18Q70 -23 160 -22', '#f0dfae', 2.4),
    ],
  ),
  ...sprawl([22, -8], [8, -8], 14, 8, back, 7),
  ...sprawl([104, -10], [94, -7], 100, 8, back, 6),
  line('M167 -18Q156 -15 148 -18', INK, 1.8),
  ...eyeAt(152, -25, 2.8),
]

/** A newt, with a tail like a paddle */
const newt: Draw = (look, [back = '#776655', belly = '#ee9944', dark = '#554433']) => {
  const arm = (x: number, y: number, foot: number, colour: string): Mark[] => [
    line(`M${foot} -4l8 -3M${foot} -4l9 1M${foot} -4l7 5`, colour, 2.8),
    solid(
      limb([
        [x, y, 10],
        [(x + foot) / 2 - 3, y * 0.5, 7],
        [foot, -4, 6],
      ]),
      colour,
      [-1, -1],
    ),
  ]
  const crest = look.has('crest')
  let teeth = ''
  for (let x = 20; x < 124; x += 10)
    teeth += `L${x} ${-34 - Math.sin(((x - 16) / 112) * Math.PI) * 17}L${x + 5} -36`
  return [
    ...arm(40, -14, 54, shade(back, -0.25)),
    ...arm(112, -16, 128, shade(back, -0.25)),
    ...(crest ? [fill(`M14 -24${teeth}L128 -26Z`, shade(back, 0.15))] : []),
    solid(
      curve([
        [28, -28],
        [0, crest ? -36 : -26],
        [-40, crest ? -42 : -30],
        [-78, -26],
        [-98, -12, 'c'],
        [-70, -4],
        [-30, -2],
        [10, -4],
        [30, -8],
      ]),
      shade(back, crest ? 0.12 : -0.05),
      [-1, -2],
      [
        line('M-98 -13Q-40 -14 30 -18', crest ? '#c8d0d4' : back, 8),
        ...(look.has('spots') ? [sprinkle(5, 16, [-70, -28, 90, 20], dark, 5)] : []),
      ],
    ),
    solid(
      limb([
        [10, -17, 18],
        [40, -19, 25],
        [80, -20, 27],
        [116, -21, 22],
        [132, -22, 20],
      ]),
      back,
      [-1, -4],
      [
        fill('M-4 -11Q70 -16 150 -15V10H-4Z', belly),
        ...(look.has('spots') || crest
          ? [sprinkle(9, 34, [10, -34, 120, 30], dark, crest ? 4 : 5.5)]
          : [
              line('M10 -14Q70 -19 150 -18', shade(belly, 0.55), 3),
              line('M14 -14Q70 -19 150 -18', dark, 2),
            ]),
      ],
    ),
    ...arm(26, -12, 16, back),
    ...arm(104, -12, 96, back),
    solid(
      curve([
        [122, -32],
        [138, -37],
        [156, -31],
        [163, -22],
        [154, -14],
        [136, -11],
        [122, -13],
      ]),
      back,
      [-1, -3],
      [fill('M118 -14Q140 -18 170 -18V0H118Z', belly)],
    ),
    line('M162 -20Q150 -16 142 -19', shade(back, -0.5), 1.8),
    dot(146, -28, 4, '#e2b53c'),
    dot(146.5, -28, 2.4, INK),
  ]
}

/** A crocodile, hauled out on a bank */
const croc: Draw = (_look, [back = '#6a6a46', belly = '#b8b083', dark = '#44452e']) => {
  const leg = (x: number, foot: number, colour: string): Mark[] => [
    line(`M${foot} -4l14 -2M${foot} -4l14 3M${foot} -4l9 5`, colour, 5),
    solid(
      limb([
        [x, -24, 25],
        [(x + foot) / 2 - 7, -14, 16],
        [foot, -5, 11],
      ]),
      colour,
      [-1, -2],
    ),
  ]
  let ridge = ''
  for (let x = -128; x < 118; x += 13) {
    const y = x < 0 ? -12 - ((x + 128) / 128) * 26 : -42 - Math.sin((x / 118) * Math.PI) * 7
    ridge += `M${x} ${y + 7}l4 -14l10 13z`
  }
  return [
    ...leg(40, 58, shade(back, -0.28)),
    ...leg(120, 138, shade(back, -0.28)),
    fill(ridge, dark),
    solid(
      limb([
        [-146, -5, 4],
        [-100, -10, 15],
        [-50, -18, 27],
        [0, -25, 40],
        [56, -28, 48],
        [104, -28, 42],
        [138, -30, 32],
      ]),
      back,
      [-1, -6],
      [
        fill('M-150 -4Q0 -12 160 -18V14H-150Z', belly),
        line('M-90 -22v26M-70 -26v30M-50 -30v30M-30 -36v34', dark, 5),
        line(
          'M4 -36h.1M26 -38h.1M48 -40h.1M70 -40h.1M92 -38h.1M14 -26h.1M36 -28h.1M58 -29h.1M80 -28h.1M102 -27h.1',
          dark,
          8,
        ),
      ],
    ),
    ...leg(14, 4, back),
    ...leg(104, 96, back),
    solid(
      curve([
        [140, -18],
        [180, -16],
        [238, -15],
        [242, -9],
        [200, -4],
        [150, -4],
        [130, -10],
      ]),
      belly,
      [-1, -2],
    ),
    solid(
      curve([
        [126, -46],
        [146, -52],
        [160, -54],
        [170, -42],
        [204, -33],
        [230, -33],
        [244, -26],
        [240, -17],
        [190, -17],
        [140, -15],
        [126, -22],
      ]),
      back,
      [-1, -4],
      [line('M182 -30h.1M196 -27h.1M210 -26h.1M176 -22h.1', dark, 5)],
    ),
    fill(
      'M172 -19l4 9l4 -9zM188 -19l4 10l4 -10zM204 -19l4 9l4 -9zM219 -19l4 10l4 -10zM232 -19l3 8l4 -9z',
      GLINT,
    ),
    dot(237, -31, 4, dark, 3),
    dot(158, -46, 5.5, '#d9a53a'),
    line('M158 -50v8', INK, 2.6),
  ]
}

/** Frogs: smooth, with a pointed nose and long legs folded up ready to jump */
const frog: Draw = (look, [back = '#778855', belly = '#ddddaa', dark = '#445533']) => {
  const fat = look.has('fat')
  const big = fat ? 1.16 : 1
  return [
    {
      move: [big, 0, 0, fat ? 1.08 : 1, 0, 0],
      marks: [
        line('M92 -4l15 -3M92 -4l16 2M92 -4l11 5', shade(back, -0.25), 3.6),
        solid(
          limb([
            [82, -24, 13],
            [90, -14, 9],
            [92, -4, 7],
          ]),
          shade(back, -0.25),
          [-1, -1],
        ),
        solid(
          fat
            ? curve([
                [-4, -16],
                [8, -44],
                [40, -64],
                [76, -68],
                [106, -58],
                [116, -44],
                [106, -24],
                [82, -8],
                [40, -4],
                [4, -6],
              ])
            : curve([
                [-2, -16],
                [8, -38],
                [34, -58],
                [60, -66],
                [86, -66],
                [116, -47],
                [108, -36],
                [88, -22],
                [60, -8],
                [10, -5],
              ]),
          back,
          [-2, -4],
          [
            fill(
              curve([
                [124, -42],
                [96, -40],
                [70, -32],
                [50, -4],
                [70, 10],
                [124, 0],
              ]),
              belly,
            ),
            ...(fat
              ? [line('M10 -40l10 -5M30 -56l12 -4M26 -36l12 -3M52 -52l12 -2', dark, 6)]
              : [
                  line('M4 -34Q34 -52 78 -54', shade(back, 0.3), 3),
                  line('M20 -44h.1M34 -56h.1M44 -42h.1M56 -58h.1', dark, 7),
                  fill(
                    curve([
                      [78, -54],
                      [100, -52],
                      [92, -42],
                      [78, -40],
                    ]),
                    dark,
                  ),
                ]),
          ],
        ),
        line('M10 -3l30 -2M12 -3l32 2M10 -2l25 4', back, 4.4),
        solid(
          limb([
            [10, -20, 24],
            [34, -26, 22],
            [48, -20, 12],
          ]),
          back,
          [-1, -3],
          [line('M14 -36l6 20M28 -38l5 20M40 -34l3 18', dark, 4.5)],
        ),
        solid(
          limb([
            [46, -19, 11],
            [24, -10, 10],
            [6, -4, 8],
          ]),
          back,
          [-1, -2],
          [line('M36 -22l2 12M22 -18l3 12', dark, 4)],
        ),
        line('M70 -3l15 -3M70 -3l16 2M70 -3l11 5', back, 4),
        solid(
          limb([
            [72, -28, 16],
            [64, -15, 10],
            [70, -4, 8],
          ]),
          back,
          [-1, -2],
        ),
        dot(86, -63, 9.5, back),
        dot(87, -63, 7, '#e2b53c'),
        dot(88, -63, 4.4, INK, 3.4),
        dot(89.5, -64.5, 1.3, GLINT),
        line(fat ? 'M115 -42Q96 -32 76 -42' : 'M115 -45Q98 -37 80 -42', shade(back, -0.5), 2),
      ],
    },
  ]
}

/** Toads: squat, and covered in warts */
const toad: Draw = (look, [back = '#886655', belly = '#ccbb99', dark = '#664433']) => [
  line('M112 -3l11 -2M112 -3l11 3M112 -3l6 5', shade(back, -0.25), 4),
  solid(
    limb([
      [98, -24, 17],
      [114, -16, 12],
      [112, -4, 9],
    ]),
    shade(back, -0.25),
    [-1, -1],
  ),
  solid(
    curve([
      [-4, -12],
      [0, -36],
      [24, -54],
      [56, -61],
      [86, -64],
      [112, -58],
      [122, -42],
      [114, -24],
      [92, -9],
      [50, -3],
      [8, -3],
    ]),
    back,
    [-2, -4],
    [
      fill(
        curve([
          [130, -34],
          [104, -32],
          [78, -22],
          [56, 0],
          [80, 12],
          [130, 4],
        ]),
        belly,
      ),
      sprinkle(23, 34, [0, -56, 84, 44], dark, 5),
      sprinkle(29, 18, [4, -58, 80, 40], shade(back, 0.3), 3.4),
      ...(look.has('stripe') ? [line('M-2 -34Q30 -60 96 -62', belly, 5)] : []),
    ],
  ),
  solid(
    curve([
      [56, -56],
      [72, -58],
      [82, -50],
      [72, -44],
      [58, -47],
    ]),
    shade(back, 0.12),
    [-1, -1],
  ),
  line('M10 -3l24 -1M8 -3l25 3', back, 5),
  solid(
    limb([
      [8, -20, 25],
      [30, -19, 21],
      [20, -6, 11],
    ]),
    back,
    [-1, -3],
    [sprinkle(31, 9, [0, -30, 38, 22], dark, 4.4)],
  ),
  line('M84 -3l12 -2M84 -3l12 3M84 -3l7 5', back, 4.4),
  solid(
    limb([
      [82, -28, 21],
      [70, -14, 14],
      [84, -4, 10],
    ]),
    back,
    [-1, -2],
  ),
  dot(98, -60, 10, back),
  dot(99, -59, 7, '#d98a32', 6),
  dot(100, -59, 4.6, INK, 2.4),
  line('M121 -40Q104 -30 84 -36', shade(back, -0.5), 2.2),
]

/** A clawed frog, seen from above as it swims: flat, with enormous back feet */
const clawedFrog: Draw = (_look, [back = '#6a6a4e', belly = '#d9d2b0', dark = '#4a4a36']) => {
  const side = (s: number): Mark[] => {
    const at = (x: number, y: number) => `${x} ${-62 + s * y}`
    return [
      fill(
        `M${at(-22, 48)}L${at(-58, 46)}Q${at(-50, 54)} ${at(-56, 60)}Q${at(-46, 62)} ${at(-42, 72)}Q${at(-34, 64)} ${at(-24, 60)}Z`,
        shade(back, 0.25),
      ),
      line(
        `M${at(-22, 50)}L${at(-58, 46)}M${at(-22, 50)}L${at(-57, 60)}M${at(-22, 50)}L${at(-42, 73)}`,
        back,
        3,
      ),
      line(`M${at(-58, 46)}h-3M${at(-57, 60)}h-3M${at(-42, 73)}l-2 ${s * 3}`, INK, 3),
      solid(
        limb([
          [14, -62 + s * 16, 28],
          [38, -62 + s * 42, 20],
          [6, -62 + s * 46, 14],
          [-24, -62 + s * 50, 8],
        ]),
        back,
        [-1, -2],
      ),
      line(
        `M${at(98, 24)}L${at(112, 30)}L${at(126, 24)}M${at(124, 25)}l8 ${s * 3}M${at(124, 25)}l8 ${s * -3}`,
        shade(back, 0.1),
        4.4,
      ),
    ]
  }
  return [
    ...side(-1),
    ...side(1),
    solid(
      curve([
        [-4, -62],
        [8, -86],
        [44, -94],
        [84, -86],
        [112, -72],
        [118, -62],
        [112, -52],
        [84, -38],
        [44, -30],
        [8, -38],
      ]),
      back,
      [-1, -4],
      [
        sprinkle(43, 26, [0, -90, 100, 56], dark, 7),
        line('M14 -84l10 6M34 -88l8 7M14 -40l10 -6M34 -36l8 -7', belly, 2),
      ],
    ),
    ...[-72, -52].flatMap((y) => [dot(98, y, 5, '#e2b53c'), dot(98.5, y, 3, INK)]),
    line('M114 -65h.1M114 -59h.1', dark, 2.4),
  ]
}

/** A reed frog, hanging on to a reed with the pads on its toes */
const reedFrog: Draw = (_look, [back = '#e8d48a', belly = '#f6efc9', dark = '#5a2f22']) => {
  const pads = (x: number, y: number): Mark[] => [
    line(`M${x - 9} ${y - 7}L${x} ${y}L${x + 9} ${y - 5}M${x} ${y}l2 9`, '#e0785a', 4),
    line(`M${x - 9} ${y - 7}h.1M${x + 9} ${y - 5}h.1M${x + 2} ${y + 9}h.1`, '#e0785a', 8),
  ]
  return [
    fill(
      curve([
        [58, -40],
        [96, -74],
        [124, -72, 'c'],
        [98, -58],
        [64, -28],
      ]),
      '#6d9a45',
    ),
    line('M52 2Q56 -70 66 -150', '#86a84e', 11),
    line('M50 2Q54 -70 64 -150', '#a3c065', 3),
    ...pads(66, -94),
    solid(
      limb([
        [46, -84, 12],
        [58, -82, 8],
        [66, -93, 6],
      ]),
      shade(back, -0.2),
      [-1, -1],
    ),
    solid(
      curve([
        [6, -34],
        [2, -56],
        [12, -82],
        [32, -102],
        [54, -112],
        [70, -104],
        [68, -90],
        [54, -74],
        [46, -50],
        [32, -30],
        [16, -26],
      ]),
      back,
      [-2, -3],
      [
        fill(
          curve([
            [76, -100],
            [58, -84],
            [48, -60],
            [36, -24],
            [60, -30],
            [80, -80],
          ]),
          belly,
        ),
        line('M10 -42Q8 -72 42 -102', dark, 5),
        line('M20 -38Q22 -66 50 -92', dark, 4.4),
      ],
    ),
    ...pads(58, -34),
    solid(
      limb([
        [14, -38, 20],
        [36, -56, 15],
        [40, -38, 10],
        [56, -35, 6],
      ]),
      back,
      [-1, -2],
      [line('M14 -52L36 -66', dark, 4)],
    ),
    ...pads(61, -70),
    solid(
      limb([
        [38, -76, 12],
        [46, -64, 9],
        [60, -69, 6],
      ]),
      back,
      [-1, -1],
    ),
    dot(50, -106, 9.5, back),
    dot(51, -107, 7.4, '#c9792f'),
    dot(52, -107, 5, INK, 3.4),
    dot(54, -109, 1.5, GLINT),
    line('M70 -98Q62 -92 54 -94', shade(back, -0.45), 1.8),
  ]
}

/** Terrapins, and a tortoise as flat as a pancake */
const turtle: Draw = (look, [shell = '#667744', skin = '#ccbb88', dark = '#443322']) => {
  const k = look.has('flat') ? 0.5 : 1
  const leg = (x: number, colour: string): Mark[] => [
    solid(
      limb([
        [x, -20, 21],
        [x + 2, -5, 16],
      ]),
      colour,
      [-1, -2],
    ),
    line(`M${x + 2} 0h.1M${x + 7} 0h.1M${x + 11} -1h.1`, GLINT, 3),
  ]
  const up = (y: number) => -14 + (y + 14) * k
  const plates: Spot[][] = [
    [
      [22, -46],
      [38, -56],
      [46, -32],
      [32, -20],
      [18, -28],
    ],
    [
      [46, -60],
      [74, -60],
      [78, -34],
      [64, -24],
      [50, -34],
    ],
    [
      [82, -58],
      [98, -46],
      [104, -28],
      [92, -20],
      [82, -34],
    ],
  ]
  return [
    fill(`M6 -14l-18 8l20 2z`, skin),
    ...leg(40, shade(skin, -0.25)),
    ...leg(104, shade(skin, -0.25)),
    solid(
      limb([
        [104, -20, 20],
        [124, -28, 16],
        [138, -34, 16],
      ]),
      skin,
      [-1, -2],
      [line('M108 -30L136 -40M110 -24L138 -33', dark, 1.8)],
    ),
    ...leg(24, skin),
    ...leg(90, skin),
    solid(
      curve([
        [2, -12],
        [14, up(-44)],
        [58, up(-68)],
        [104, up(-46)],
        [120, -14],
        [60, -8],
      ]),
      shell,
      [-2, -6],
      plates.map((plate) =>
        fill(
          curve(
            plate.map(([x, y]): Spot => [x, up(y)]),
            true,
            0.25,
          ),
          shade(shell, 0.22),
        ),
      ),
    ),
    line('M0 -12Q60 -4 122 -13', dark, 5),
    solid(
      curve([
        [130, -42],
        [142, -46],
        [156, -40],
        [160, -33],
        [150, -26],
        [132, -26],
      ]),
      skin,
      [-1, -2],
    ),
    line('M159 -33Q150 -30 144 -32', shade(skin, -0.5), 1.8),
    ...eyeAt(147, -38, 3),
  ]
}

/** Sea turtles, flying through the water */
const seaTurtle: Draw = (look, [shell = '#667744', skin = '#ccbb88', dark = '#443322']) => {
  const scales = (x: number, y: number): Mark =>
    line(
      `M${x} ${y}h.1M${x - 9} ${y + 12}h.1M${x - 18} ${y + 24}h.1M${x - 2} ${y + 14}h.1M${x - 11} ${y + 27}h.1M${x - 26} ${y + 36}h.1`,
      dark,
      7,
    )
  const hawk = look.has('hook')
  return [
    solid(
      limb([
        [104, -62, 20],
        [122, -86, 17],
        [110, -116, 5],
      ]),
      shade(skin, -0.25),
      [-1, -2],
    ),
    solid(
      limb([
        [16, -46, 16],
        [-10, -52, 15],
        [-28, -60, 5],
      ]),
      shade(skin, -0.25),
      [-1, -2],
    ),
    solid(
      limb([
        [112, -56, 24],
        [132, -62, 20],
        [144, -66, 18],
      ]),
      skin,
      [-1, -3],
    ),
    fill(
      curve([
        [6, -40],
        [60, -28],
        [116, -40],
        [96, -24],
        [50, -20],
        [16, -28],
      ]),
      shade(skin, 0.3),
    ),
    solid(
      hawk
        ? curve([
            [-8, -38, 'c'],
            [6, -60],
            [44, -84],
            [88, -86],
            [120, -66],
            [124, -50],
            [90, -36],
            [40, -32],
            [6, -32, 'c'],
            [10, -38],
          ])
        : curve([
            [-2, -42],
            [14, -66],
            [52, -88],
            [92, -86],
            [120, -66],
            [122, -50],
            [90, -36],
            [40, -32],
            [8, -34],
          ]),
      shell,
      [-2, -6],
      [
        line(
          'M4 -48Q60 -60 122 -58M30 -80L40 -54L26 -34M62 -92L64 -58L54 -30M94 -90L90 -58L84 -30',
          shade(shell, 0.4),
          3,
        ),
        ...(hawk
          ? [
              line(
                'M44 -72l8 8M50 -76l7 8M74 -74l6 8M80 -76l6 8M22 -60l6 6M46 -48l4 8M74 -48l4 8M100 -66l6 6',
                dark,
                3,
              ),
            ]
          : []),
      ],
    ),
    solid(
      limb([
        [20, -36, 17],
        [-2, -24, 17],
        [-22, -14, 5],
      ]),
      skin,
      [-1, -2],
    ),
    solid(
      limb([
        [102, -46, 26],
        [94, -18, 22],
        [62, 10, 15],
        [36, 26, 4],
      ]),
      skin,
      [-2, -3],
      [scales(98, -24)],
    ),
    solid(
      curve([
        [136, -76],
        [150, -82],
        [168, -76],
        ...(hawk
          ? ([
              [184, -62, 'c'],
              [172, -60],
            ] as Spot[])
          : ([[177, -64]] as Spot[])),
        [162, -54],
        [140, -54],
      ]),
      skin,
      [-1, -3],
      [line('M146 -78h.1M156 -78h.1M150 -70h.1', dark, 6)],
    ),
    line('M174 -62Q164 -60 158 -62', shade(skin, -0.5), 2),
    ...eyeAt(162, -69, 3.6),
  ]
}

export const REPTILES: Record<string, Draw> = {
  viper,
  python,
  cobra,
  lizard,
  agama,
  gecko,
  monitor,
  skink,
  newt,
  croc,
  frog,
  toad,
  'clawed-frog': clawedFrog,
  'reed-frog': reedFrog,
  turtle,
  'sea-turtle': seaTurtle,
}
