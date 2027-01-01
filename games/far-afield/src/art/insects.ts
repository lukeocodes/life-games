import { eyeAt, GLINT, INK, solid } from './limbs.ts'
import type { Look } from './look.ts'
import { curve, dot, fill, limb, line, type Mark, type Spot, shade } from './pen.ts'

/** Small things that aren't just another butterfly, beetle or spider */

type Draw = (look: Look, colours: string[]) => Mark[]

const GLASS = '#ffffffa0'
const both = (draw: (at: (x: number, y: number, corner?: 'c') => Spot, side: number) => Mark[]) =>
  [-1, 1].flatMap((side) =>
    draw((x, y, corner) => (corner ? [side * x, y, corner] : [side * x, y]), side),
  )

/** Swallowtails: long front wings with black veins, and mostly tails on the back ones */
const swallowtail: Draw = (look, [wing = '#ffee77', edge = '#222222', spot = '#4488cc']) => {
  const tails = look.has('tails')
  const plain = look.has('plain')
  return [
    ...both((at, s) => {
      const top: Mark[] = []
      const base: Mark[] = []
      if (look.has('spots')) {
        top.push(
          line(
            `M${s * 24} -72h.1M${s * 38} -70h.1M${s * 40} -88h.1M${s * 54} -92h.1M${s * 54} -76h.1M${s * 68} -94h.1M${s * 66} -80h.1`,
            wing === '#2a2620' ? edge : spot,
            7.5,
          ),
        )
        base.push(
          line(
            `M${s * 20} -36h.1M${s * 33} -33h.1M${s * 46} -31h.1`,
            wing === '#2a2620' ? edge : spot,
            9,
          ),
          dot(s * 20, -16, 5, '#d64'),
        )
      } else if (look.has('bands')) {
        top.push(line(`M${s * 20} -54L${s * 66} -94`, spot, 9))
        base.push(line(`M${s * 20} -56L${s * 26} -4`, spot, 10))
      } else if (plain) {
        top.push(
          fill(curve([at(48, -112), at(96, -112), at(84, -60), at(66, -72)]), edge),
          dot(s * 70, -88, 3.6, wing),
        )
        base.push(line(`M${s * 54} -34Q${s * 44} -10 ${s * 16} -4`, edge, 8))
      } else {
        top.push(
          line(
            `M${s * 4} -50L${s * 74} -98M${s * 4} -50L${s * 76} -84M${s * 4} -50L${s * 70} -68M${s * 4} -50L${s * 56} -56`,
            edge,
            2.4,
          ),
          line(`M${s * 26} -78l${s * 6} 12M${s * 40} -88l${s * 8} 13`, edge, 6),
        )
        base.push(
          line(`M${s * 58} -38Q${s * 48} -10 ${s * 14} -4`, edge, 15),
          line(`M${s * 52} -34Q${s * 44} -14 ${s * 22} -7`, spot, 6),
          dot(s * 15, -10, 5.5, '#d5402b'),
        )
      }
      return [
        ...(tails
          ? [
              solid(
                limb([
                  [s * 34, -10, 11],
                  [s * 40, 4, 6],
                  [s * 44, 14, 8],
                ]),
                edge,
                [0, 0],
              ),
            ]
          : []),
        solid(
          curve([
            at(3, -52),
            at(34, -56),
            at(58, -42),
            at(54, -22),
            at(38, -6),
            at(20, 0),
            at(8, -14),
          ]),
          wing,
          [0, 0],
          [...base, line(`M${s * 62} -44Q${s * 56} -8 ${s * 20} 2`, edge, 6)],
        ),
        solid(
          curve([
            at(3, -62),
            at(34, -92),
            at(74, -108),
            at(82, -98),
            at(72, -64),
            at(40, -50),
            at(4, -48),
          ]),
          wing,
          [0, 0],
          [
            ...top,
            line(`M${s * 80} -104Q${s * 80} -76 ${s * 66} -56`, edge, 9),
            line(`M${s * 3} -64Q${s * 34} -96 ${s * 76} -110`, edge, 6),
          ],
        ),
      ]
    }),
    line('M0 -66Q-5 -92 -16 -106M0 -66Q5 -92 16 -106', INK, 2),
    line('M-16 -106h.1M16 -106h.1', INK, 5),
    solid(
      limb([
        [0, -66, 9],
        [0, -52, 11],
        [0, -10, 5],
      ]),
      edge === '#f0e08a' ? INK : edge,
      [-1, -1],
    ),
  ]
}

const feathery = both((_at, s) => [
  line(`M${s * 3} -70Q${s * 10} -84 ${s * 26} -90`, INK, 2),
  line(
    `M${s * 8} -79l${s * -2} -7M${s * 13} -84l${s * -1} -8M${s * 18} -87v-8M${s * 12} -82l${s * 7} 3M${s * 17} -86l${s * 8} 3`,
    INK,
    1.6,
  ),
])
/** Moths, at rest with their wings spread flat: thick, furry, and feathers for feelers */
const moth: Draw = (look, [wing = '#998877', edge = '#332222', spot = '#ffffff']) => {
  const narrow = look.has('narrow')
  const eyes = look.has('eyes')
  const blotches = look.has('blotches')
  return [
    ...(narrow ? [line('M-3 -70Q-12 -88 -22 -92M3 -70Q12 -88 22 -92', INK, 4)] : feathery),
    ...both((at, s) => [
      solid(
        curve(
          narrow
            ? [at(4, -46), at(30, -40), at(38, -22), at(24, -4), at(8, -14)]
            : [at(4, -48), at(40, -46), at(62, -26), at(50, -2), at(26, 2), at(8, -16)],
        ),
        narrow ? spot : eyes || blotches ? edge : shade(wing, 0.25),
        [0, 0],
        [
          ...(eyes
            ? [
                line(`M${s * 60} -20Q${s * 44} 2 ${s * 20} 0`, shade(edge, -0.3), 5),
                dot(s * 38, -24, 9, INK),
                dot(s * 38, -24, 5.5, '#f0dfae'),
              ]
            : []),
          ...(blotches
            ? [line(`M${s * 40} -20h.1M${s * 26} -10h.1M${s * 48} -8h.1`, '#223', 9)]
            : []),
        ],
      ),
      solid(
        curve(
          narrow
            ? [at(3, -62), at(30, -66), at(62, -48), at(66, -32), at(46, -26), at(14, -36)]
            : [
                at(3, -64),
                at(34, -78),
                at(78, -76),
                at(86, -66),
                at(72, -40),
                at(40, -34),
                at(6, -40),
              ],
        ),
        wing,
        [s * -1, -2],
        [
          ...(eyes
            ? [
                line(`M${s * 80} -80Q${s * 76} -54 ${s * 64} -32`, shade(wing, 0.5), 5),
                dot(s * 48, -58, 8, INK),
                dot(s * 48, -58, 5, '#f0dfae'),
                line(`M${s * 20} -80Q${s * 28} -58 ${s * 20} -36`, shade(wing, -0.35), 4),
              ]
            : []),
          ...(look.has('spots')
            ? [
                line(
                  `M${s * 18} -56h.1M${s * 20} -45h.1M${s * 34} -56h.1M${s * 36} -42h.1M${s * 52} -47h.1M${s * 56} -35h.1`,
                  spot,
                  8,
                ),
              ]
            : []),
          ...(blotches
            ? [
                line(
                  `M${s * 20} -82L${s * 26} -54L${s * 8} -44M${s * 26} -54L${s * 50} -60L${s * 54} -82M${s * 50} -60L${s * 46} -32M${s * 50} -60L${s * 88} -54`,
                  spot,
                  6,
                ),
              ]
            : []),
        ],
      ),
    ]),
    solid(
      limb([
        [0, -50, narrow ? 12 : 21],
        [0, -28, narrow ? 11 : 17],
        [0, 2, 6],
      ]),
      narrow ? wing : shade(edge, 0.12),
      [-1, -1],
      narrow ? [] : [line('M-14 -30h28M-14 -20h28M-14 -10h28', shade(edge, -0.35), 4)],
    ),
    solid(
      curve([
        [-11, -66],
        [0, -74],
        [11, -66],
        [12, -50],
        [0, -42],
        [-12, -50],
      ]),
      shade(wing, narrow ? 0 : 0.18),
      [-1, -1],
    ),
  ]
}

/** Hawk-moths: wings like a jet's, and a body like a torpedo */
const hawkmoth: Draw = (_look, [wing = '#dd5588', second = '#8a8a4a', third = '#eeaabb']) => [
  ...both((at, s) => [
    line(`M${s * 3} -74Q${s * 12} -82 ${s * 28} -80`, third, 3.6),
    solid(
      curve([at(5, -50), at(30, -46), at(46, -30), at(30, -20), at(8, -28)]),
      wing,
      [0, 0],
      [fill(curve([at(4, -54), at(34, -50), at(20, -34), at(4, -30)]), shade(wing, -0.45))],
    ),
    solid(
      curve([
        at(4, -68),
        at(34, -74),
        at(86, -56),
        at(98, -40, 'c'),
        at(66, -42),
        at(36, -40),
        at(6, -46),
      ]),
      second,
      [s * -1, -2],
      [
        line(`M${s * 20} -66Q${s * 50} -62 ${s * 94} -40`, wing, 5),
        line(`M${s * 10} -46L${s * 72} -42`, wing, 6),
      ],
    ),
  ]),
  solid(
    curve([
      [-11, -62],
      [0, -84],
      [11, -62],
      [13, -46],
      [9, -20],
      [0, 4, 'c'],
      [-9, -20],
      [-13, -46],
    ]),
    second,
    [-1, -2],
    [line('M0 -90V6', wing, 4), line('M-14 -34h28M-14 -24h28M-14 -14h28', third, 2.6)],
  ),
  ...both((_at, s) => [dot(s * 7, -73, 3.4, INK)]),
]

/** Dragonflies, seen from above with all four wings out */
const dragonfly: Draw = (look, [main = '#2288cc', second = '#55aa44', third = '#ccddee']) => {
  let joints = ''
  for (let y = -66; y < 0; y += 10) joints += `M-9 ${y}h18`
  return [
    ...both((at, s) => [
      fill(
        curve([at(4, -84), at(38, -88), at(80, -80), at(84, -70), at(60, -64), at(6, -72)]),
        GLASS,
      ),
      fill(
        curve([at(4, -98), at(40, -112), at(84, -116), at(90, -107), at(60, -96), at(6, -88)]),
        GLASS,
      ),
      line(
        `M${s * 4} -96Q${s * 40} -112 ${s * 86} -114M${s * 4} -84Q${s * 40} -88 ${s * 80} -79`,
        shade(third, -0.45),
        2,
      ),
      line(`M${s * 72} -113l${s * 8} -1M${s * 66} -83l${s * 8} 2`, INK, 4),
    ]),
    solid(
      limb([
        [0, -74, 8],
        [0, -60, 8],
        [0, -20, 7],
        [0, 0, 8],
      ]),
      main,
      [-1, -1],
      [line(joints, look.has('bands') ? second : shade(main, -0.35), look.has('bands') ? 4 : 1.8)],
    ),
    solid(
      curve([
        [-9, -96],
        [0, -104],
        [9, -96],
        [10, -82],
        [0, -72],
        [-10, -82],
      ]),
      look.has('bands') ? main : second,
      [-1, -1],
      look.has('bands') ? [line('M-5 -100v26M5 -100v26', second, 3.4)] : [],
    ),
    ...both((_at, s) => [
      dot(s * 6, -108, 7.4, shade(second, -0.2)),
      dot(s * 6 + 1, -111, 1.8, GLINT),
    ]),
  ]
}

/** Demoiselles and damselflies: thin as a pin, on a reed with their wings shut */
const demoiselle: Draw = (_look, [main = '#2266aa', band = '#113366', glass = '#a8c8e0']) => [
  line('M84 2Q82 -40 90 -96', '#7f9f4a', 6),
  fill(
    curve([
      [78, -70],
      [52, -96],
      [8, -112],
      [-20, -106],
      [-16, -92],
      [24, -74],
    ]),
    shade(glass, 0.25),
  ),
  solid(
    curve([
      [80, -66],
      [46, -86],
      [0, -92],
      [-26, -82],
      [-18, -70],
      [30, -60],
    ]),
    glass,
    [0, 0],
    [
      fill(
        curve([
          [40, -96],
          [8, -104],
          [-8, -78],
          [14, -54],
          [42, -60],
        ]),
        band,
      ),
      line('M80 -64Q30 -80 -26 -80M76 -62Q30 -68 -18 -72', shade(band, 0.2), 1.6),
    ],
  ),
  solid(
    limb([
      [76, -62, 9],
      [40, -52, 5],
      [0, -40, 4.4],
      [-34, -28, 6],
    ]),
    main,
    [-1, -1],
    [line('M56 -66v20M40 -62v20M22 -56v20M4 -50v20M-14 -44v20', shade(main, -0.4), 1.8)],
  ),
  line('M84 -60l2 14M90 -62l-3 20M78 -58l8 4', INK, 2),
  solid(
    limb([
      [74, -62, 11],
      [92, -68, 13],
    ]),
    main,
    [-1, -1],
  ),
  dot(99, -73, 7, band, 8),
  dot(101, -76, 1.8, GLINT),
]

/** A honeybee, slimmer than a bumblebee and with a waist */
const honeybee: Draw = (_look, [main = '#aa7722', second = '#553322', third = '#eecc88']) => [
  line('M58 -24l-8 22M66 -24l2 24M74 -26l12 22', second, 3.6),
  fill(
    curve([
      [58, -42],
      [44, -76],
      [20, -84],
      [14, -72],
      [36, -50],
    ]),
    '#ffffffa8',
  ),
  solid(
    curve([
      [-4, -10, 'c'],
      [6, -32],
      [28, -44],
      [48, -40],
      [54, -30],
      [42, -18],
      [20, -10],
    ]),
    main,
    [-1, -3],
    [line('M12 -50l8 50M26 -52l8 46M40 -52l6 40', second, 6)],
  ),
  solid(
    curve([
      [50, -34],
      [58, -48],
      [74, -50],
      [84, -40],
      [80, -26],
      [64, -22],
      [52, -26],
    ]),
    third,
    [-1, -3],
  ),
  fill(
    curve([
      [66, -46],
      [62, -80],
      [40, -98],
      [30, -90],
      [46, -62],
    ]),
    '#ffffffc8',
  ),
  solid(
    curve([
      [80, -42],
      [90, -46],
      [100, -38],
      [98, -26],
      [88, -22],
      [80, -28],
    ]),
    second,
    [-1, -1],
  ),
  line('M94 -44l8 -10l8 2', INK, 2.6),
  ...eyeAt(92, -35, 4),
  dot(48, -6, 5, '#e8a92c'),
]

/** A dung beetle, pushing its ball along backwards */
const dungBeetle: Draw = (_look, [main = '#2a2624', second = '#1c1918', third = '#4a4440']) => [
  solid(
    curve([
      [60, -40],
      [70, -66],
      [98, -80],
      [126, -68],
      [138, -40],
      [126, -12],
      [98, 0],
      [70, -12],
    ]),
    '#8a6a42',
    [-3, -5],
    [
      line(
        'M78 -52l12 4M104 -66l10 6M90 -26l14 2M116 -36l8 8M100 -46l8 2M80 -34l5 6M108 -14l9 -2',
        '#6a4e2e',
        4,
      ),
    ],
  ),
  line('M36 -34L60 -52L72 -50M30 -26L54 -28L66 -24M12 -16L8 -8L-4 0', shade(main, 0.2), 5),
  solid(
    curve([
      [6, -14],
      [14, -32],
      [36, -48],
      [56, -50],
      [62, -38],
      [50, -20],
      [28, -10],
    ]),
    main,
    [-1, -3],
    [line('M12 -24Q34 -40 60 -44M16 -18Q38 -30 60 -34', third, 2.4)],
  ),
  solid(
    curve([
      [-6, -14],
      [0, -28],
      [14, -34],
      [22, -22],
      [16, -10],
      [2, -6],
    ]),
    second,
    [-1, -2],
    [line('M2 -24l8 -4', third, 3)],
  ),
  solid(
    curve([
      [-18, -4],
      [-14, -16],
      [-4, -20],
      [2, -10],
      [-6, -2],
    ]),
    main,
    [-1, -1],
  ),
  line('M18 -14L14 -4L2 0M4 -10L-4 -2L-12 1', shade(main, 0.2), 5),
  dot(-7, -13, 2, GLINT),
]

/** A tarantula: all hair, on legs as thick as its body */
const tarantula: Draw = (_look, [main = '#d9882c', second = '#a85f1f', third = '#3a2a1c']) => {
  let legs = ''
  let knees = ''
  for (const s of [-1, 1])
    for (const [i, [kx, ky, fx, fy]] of [
      [28, -84, 42, -106],
      [46, -68, 70, -78],
      [48, -44, 72, -30],
      [32, -30, 46, -4],
    ].entries()) {
      legs += `M${s * 8} ${-62 + i * 5}L${s * (kx ?? 0)} ${ky}L${s * (fx ?? 0)} ${fy}`
      knees += `M${s * (kx ?? 0)} ${ky}h.1`
    }
  return [
    line(legs, shade(third, 0.25), 15),
    line(legs, third, 10),
    line(knees, main, 9),
    line('M-5 -74L-10 -92M5 -74L10 -92', second, 8),
    solid(
      curve([
        [0, -44],
        [18, -34],
        [20, -14],
        [0, 0],
        [-20, -14],
        [-18, -34],
      ]),
      main,
      [-2, -3],
      [line('M0 -40V-4M-12 -32L0 -26L12 -32M-14 -20L0 -14L14 -20', second, 3.4)],
    ),
    solid(
      curve([
        [0, -80],
        [15, -72],
        [16, -52],
        [0, -42],
        [-16, -52],
        [-15, -72],
      ]),
      second,
      [-2, -2],
      [line('M0 -62L-10 -72M0 -62L10 -72M0 -62L-12 -56M0 -62L12 -56', main, 2.4)],
    ),
    line('M-3 -73h.1M3 -73h.1', INK, 4),
  ]
}

/** A coconut crab, as big as a dustbin lid, facing you on legs like tent poles */
const coconutCrab: Draw = (_look, [main = '#6a4a6a', second = '#a8603a', dark = '#3a2a3c']) => {
  const under = shade(main, -0.25)
  const legs = both((_at, s) =>
    [
      [34, 100, -96, 112, 5],
      [30, 78, -112, 84, 0],
      [24, 54, -118, 56, 3],
    ].map(([from = 0, kx = 0, ky = 0, fx = 0, fy = 0], i) =>
      solid(
        limb([
          [s * from, -62, 15],
          [s * kx, ky, 14],
          [s * (kx + fx) * 0.52, ky * 0.45, 10],
          [s * fx, fy, 3],
        ]),
        i === 1 ? main : under,
        [-1, -2],
        [line(`M${s * kx - 9} ${ky + 14}h18M${s * (kx + fx) * 0.5 - 9} ${ky * 0.5}h18`, second, 4)],
      ),
    ),
  )
  const claw = (s: number, big: number): Mark[] => [
    solid(
      limb([
        [s * 24, -56, 18],
        [s * 44, -44, 20],
        [s * 40, -28, 20],
      ]),
      main,
      [-1, -2],
    ),
    {
      move: [s * big, 0, 0, big, s * 34, -30],
      marks: [
        solid(
          curve([
            [14, -12],
            [20, 6],
            [10, 24],
            [-6, 32, 'c'],
            [-2, 18],
            [-8, 12],
            [-20, 22, 'c'],
            [-20, 4],
            [-10, -12],
          ]),
          main,
          [-1, -3],
          [line('M4 -4h.1M10 6h.1M-6 0h.1', second, 5)],
        ),
      ],
    },
  ]
  return [
    solid(
      curve([
        [0, -118],
        [28, -108],
        [38, -84],
        [28, -62],
        [-28, -62],
        [-38, -84],
        [-28, -108],
      ]),
      second,
      [-2, -4],
      [line('M-40 -96Q0 -112 40 -96M-44 -80Q0 -96 44 -80', shade(second, -0.35), 4)],
    ),
    ...legs,
    solid(
      curve([
        [0, -94],
        [24, -86],
        [36, -66],
        [26, -46],
        [0, -38],
        [-26, -46],
        [-36, -66],
        [-24, -86],
      ]),
      main,
      [-2, -5],
      [line('M-30 -72Q0 -58 30 -72', dark, 3.4), line('M-14 -80h.1M14 -80h.1M0 -84h.1', second, 6)],
    ),
    line('M-12 -52L-30 -84M12 -52L30 -84', second, 2.6),
    line('M-7 -50V-58M7 -50V-58', main, 6),
    dot(-7, -60, 5, '#c2352b'),
    dot(7, -60, 5, '#c2352b'),
    dot(-6, -62, 1.5, GLINT),
    dot(8, -62, 1.5, GLINT),
    ...claw(1, 0.85),
    ...claw(-1, 1.15),
    line('M-6 -42Q0 -38 6 -42', dark, 2.4),
  ]
}

export const INSECTS: Record<string, Draw> = {
  swallowtail,
  moth,
  hawkmoth,
  dragonfly,
  demoiselle,
  honeybee,
  tarantula,
  'dung-beetle': dungBeetle,
  'coconut-crab': coconutCrab,
}
