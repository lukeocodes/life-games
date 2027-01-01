import { faceOf, finOf, flank, gill, paler, tailFin } from './fins.ts'
import { solid } from './limbs.ts'
import type { Look } from './look.ts'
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
  shade,
} from './pen.ts'

const INK = '#241f2b'
const GLINT = '#f6eedb'

export function snake(
  look: Look,
  [back = '#765', belly = '#cb9', dark = '#432']: string[],
): Mark[] {
  const fat = look.has('fat') ? 24 : 15
  const spine: Joint[] = [
    [0, -6, 4],
    [28, -16, fat * 0.8],
    [58, -6, fat],
    [92, -18, fat],
    [124, -7, fat],
    [150, -16, fat * 0.9],
    [168, look.has('hood') ? -54 : -30, look.has('hood') ? 24 : fat * 0.7],
    [186, look.has('hood') ? -66 : -34, fat * 0.75],
  ]
  const on: Mark[] = []
  let marks = ''
  for (let x = 14; x < 156; x += 11) {
    const y = -12 + Math.sin(x / 16) * 5
    if (look.has('zigzag')) marks += `M${x} ${y - 6}l6 7l5 -7`
    else if (look.has('chevrons')) marks += `M${x - 4} ${y - 9}l6 8l-6 8`
    else if (look.has('blotches')) marks += `M${x} ${y - 5}l3 2`
    else if (look.has('spots')) marks += `M${x} ${y - 4}h.1M${x + 5} ${y + 4}h.1`
  }
  if (marks) on.push(line(marks, dark, look.has('blotches') ? 11 : 4))
  const [hx, hy] = [spine[7]?.[0] ?? 0, spine[7]?.[1] ?? 0]
  return [
    body(limb(spine), back, shade(back, -0.3), -1, -4, on),
    ...(look.has('collar') ? [line(`M${hx - 12} ${hy - 4}l3 14`, dark, 6)] : []),
    body(
      curve([
        [hx - 10, hy - 6],
        [hx + 4, hy - 10],
        [hx + 20, hy],
        [hx + 18, hy + 7],
        [hx - 8, hy + 7],
      ]),
      back,
      belly,
      0,
      -4,
    ),
    line(`M${hx + 20} ${hy + 3}l10 2l5 -3M${hx + 30} ${hy + 5}l5 3`, '#c2352b', 1.6),
    dot(hx + 7, hy - 2, 2.2, INK),
  ]
}

export function lizard(
  look: Look,
  [back = '#765', belly = '#cb9', dark = '#432']: string[],
): Mark[] {
  const croc = look.shape === 'croc'
  const newt = look.shape === 'newt'
  const agama = look.has('agama')
  const deep = croc ? 30 : 22
  const under = shade(back, -0.3)
  const legs = croc ? shade(back, -0.12) : under
  const on: Mark[] = [
    fill(
      curve([
        [-60, 2],
        [60, -10],
        [190, -8],
        [190, 16],
        [-60, 16],
      ]),
      belly,
    ),
  ]
  const roll = dice(17)
  if (look.has('spots'))
    for (let i = 0; i < 40; i++)
      on.push(dot(-40 + roll() * 200, -34 + roll() * 28, 2 + roll() * 2, dark))
  if (look.has('stripes')) on.push(line('M-60 -14Q60 -30 190 -20M-60 -8Q60 -20 190 -12', dark, 3))
  const head = agama ? belly : back
  const marks: Mark[] = [
    fill(
      limb([
        [34, -18, 14],
        [46, -8, 8],
        [40, 0, 8],
        [52, 1, 4],
      ]),
      under,
    ),
    fill(
      limb([
        [112, -18, 14],
        [124, -8, 8],
        [118, 0, 8],
        [130, 1, 4],
      ]),
      under,
    ),
    body(
      limb([
        [croc ? -84 : -104, -4, 3],
        [-40, -9, deep * 0.5],
        [16, -17, deep * 0.85],
        [66, -20, deep],
        [112, -22, deep * 0.9],
        [140, -26, deep * 0.7],
      ]),
      agama ? dark : back,
      under,
      -1,
      -5,
      on,
    ),
  ]
  if (croc || look.has('crest')) {
    let ridge = ''
    for (let x = croc ? -70 : -30; x < 130; x += 11)
      ridge += `M${x} ${-13 - Math.max(0, x + 40) * 0.12}l5 -9l6 9z`
    marks.push(fill(ridge, croc ? under : dark))
  }
  marks.push(
    body(
      limb([
        [26, -14, 15],
        [14, -4, 9],
        [22, 1, 8],
        [34, 1, 4],
      ]),
      legs,
      under,
      -1,
      -2,
    ),
    body(
      limb([
        [104, -16, 15],
        [94, -4, 9],
        [102, 1, 8],
        [114, 1, 4],
      ]),
      legs,
      under,
      -1,
      -2,
    ),
    croc
      ? body(
          curve([
            [132, -40],
            [150, -46],
            [168, -32],
            [212, -24],
            [218, -16],
            [210, -8],
            [160, -8],
            [134, -12],
          ]),
          back,
          under,
          -1,
          -5,
          [line('M158 -15l6 5l6 -5l6 5l6 -5l6 5l6 -5l6 5l6 -5', GLINT, 3)],
        )
      : body(
          curve([
            [130, -36],
            [150, -42],
            [172, -32],
            [178, -22],
            [168, -14],
            [134, -14],
          ]),
          head,
          shade(head, -0.28),
          -1,
          -4,
        ),
    dot(croc ? 152 : 156, croc ? -40 : -32, newt ? 2.4 : 3.2, INK),
  )
  return marks
}

export function frog(look: Look, [back = '#785', belly = '#dda', dark = '#453']: string[]): Mark[] {
  const under = shade(back, -0.28)
  const wide = look.has('fat') ? 1.18 : 1
  return [
    {
      move: [wide, 0, 0, 1, 0, 0],
      marks: [
        fill(
          limb([
            [22, -16, 24],
            [-6, -8, 15],
            [18, -2, 10],
            [38, 0, 8],
          ]),
          under,
        ),
        body(
          curve([
            [2, -18],
            [22, -44],
            [58, -62],
            [86, -56],
            [98, -38],
            [86, -16],
            [46, -4],
            [14, -6],
          ]),
          back,
          under,
          -2,
          -5,
          [
            fill(
              curve([
                [60, -26],
                [104, -36],
                [104, 4],
                [40, 6],
              ]),
              belly,
            ),
            line('M20 -36h.1M34 -48h.1M44 -34h.1M28 -24h.1M58 -46h.1', dark, 9),
            ...(look.has('stripe') ? [line('M8 -26Q40 -58 88 -58', belly, 6)] : []),
          ],
        ),
        body(
          limb([
            [24, -14, 24],
            [2, -4, 13],
            [28, 0, 9],
          ]),
          back,
          under,
          -1,
          -3,
        ),
        body(
          limb([
            [72, -18, 14],
            [78, -6, 9],
            [84, 0, 9],
            [94, 0, 5],
          ]),
          back,
          under,
          -1,
          -2,
        ),
        dot(78, -60, 10, back),
        dot(79, -61, 7, '#e2b53c'),
        dot(80, -61, 3.6, INK),
        line('M66 -34Q84 -26 98 -38', dark, 2),
      ],
    },
  ]
}

export function butterfly(
  look: Look,
  [wing = '#e94', edge = '#322', spot = '#fff']: string[],
): Mark[] {
  const moth = look.shape === 'moth'
  const side = (sign: number): Mark[] => {
    const at = (x: number, y: number, corner?: 'c'): Spot =>
      corner ? [sign * x, y, 'c'] : [sign * x, y]
    const ragged = look.has('ragged')
    const upper = curve([
      at(3, -52),
      at(28, -92),
      at(66, -96),
      at(70, -76),
      ragged ? at(56, -68, 'c') : at(60, -60),
      at(36, -44),
    ])
    const lower = curve([
      at(3, -46),
      at(38, -48),
      at(56, -30),
      at(46, -8),
      ragged ? at(34, -14, 'c') : at(28, -4),
      at(8, -22),
    ])
    const trim = (d: string, on: Mark[]) => body(d, wing, edge, sign * -6, moth ? 0 : 5, on)
    const top: Mark[] = []
    const base: Mark[] = []
    if (look.has('eyes')) {
      top.push(dot(sign * 52, -78, 9, spot), dot(sign * 52, -78, 4.5, INK))
      base.push(dot(sign * 38, -24, 9, spot), dot(sign * 38, -24, 4.5, INK))
    }
    if (look.has('spots')) {
      top.push(
        line(
          `M${sign * 30} -78h.1M${sign * 44} -66h.1M${sign * 26} -62h.1M${sign * 56} -84h.1`,
          edge,
          9,
        ),
      )
      base.push(line(`M${sign * 24} -32h.1M${sign * 38} -22h.1`, spot, 8))
    }
    if (look.has('bands')) {
      top.push(line(`M${sign * 30} -92L${sign * 52} -52`, spot, 8))
      base.push(line(`M${sign * 12} -30Q${sign * 34} -26 ${sign * 50} -26`, spot, 7))
    }
    if (look.has('tips')) top.push(fill(`M${sign * 50} -104h${sign * 40}v60z`, edge))
    if (look.has('bright')) top.push(fill(`M${sign * 32} -104h${sign * 50}v56z`, spot))
    const marks: Mark[] = [trim(lower, base), trim(upper, top)]
    if (look.has('tails')) marks.unshift(line(`M${sign * 38} -10l${sign * 8} 16`, edge, 6))
    return marks
  }
  return [
    ...side(-1),
    ...side(1),
    line('M0 -60Q-6 -84 -14 -92M0 -60Q6 -84 14 -92', INK, 1.8),
    body(
      limb([
        [0, -62, 8],
        [0, -44, moth ? 14 : 9],
        [0, -16, moth ? 8 : 4],
      ]),
      shade(edge, moth ? 0.25 : 0),
      INK,
      -1,
      -1,
    ),
  ]
}

export function insect(look: Look, colours: string[]): Mark[] {
  const [main = '#322', second = '#fc3', third = '#ddd'] = colours
  const legs = line('M30 -10l-14 10M46 -8v8M62 -10l14 10M34 -12l-20 2M60 -12l20 2', INK, 3)
  switch (look.shape) {
    case 'bee':
      return [
        dot(30, -58, 24, '#ffffffb8', 11),
        dot(58, -58, 20, '#ffffffb8', 10),
        body(
          curve([
            [4, -26],
            [22, -46],
            [60, -48],
            [84, -30],
            [70, -12],
            [24, -10],
          ]),
          main,
          shade(main, -0.3),
          -1,
          -4,
          [line('M22 -56v60M66 -56v60', second, 12), line('M4 -40v30', third, 14)],
        ),
        dot(82, -28, 10, INK),
        line('M86 -36l10 -12M50 -12l4 12M36 -12l-3 12M64 -12l6 12', INK, 2.4),
        dot(86, -30, 2.6, GLINT),
      ]
    case 'dragonfly':
      return [
        dot(46, -58, 46, `#ffffff8c`, 8),
        dot(52, -40, 42, `#ffffff8c`, 8),
        ...(look.has('bands') ? [] : [dot(16, -58, 5, third), dot(82, -58, 5, third)]),
        body(
          limb([
            [-46, -40, 5],
            [0, -44, 7],
            [40, -48, 11],
            [66, -50, 19],
          ]),
          main,
          second,
          -1,
          -2,
          look.has('bands')
            ? [line('M-34 -60v30M-18 -60v30M-2 -60v30M14 -60v30M30 -60v30', second, 5)]
            : [],
        ),
        dot(78, -52, 10, second === '#222' ? second : shade(second, -0.2)),
        dot(81, -54, 3, GLINT),
      ]
    case 'hopper':
      return [
        fill(
          limb([
            [30, -16, 12],
            [10, -44, 8],
            [-8, 0, 4],
          ]),
          shade(main, -0.25),
        ),
        body(
          limb([
            [-6, -18, 8],
            [36, -22, 20],
            [70, -26, 18],
          ]),
          main,
          shade(main, -0.3),
          -1,
          -3,
          [line('M-10 -28L60 -34', second, 6)],
        ),
        body(
          limb([
            [36, -18, 13],
            [16, -48, 9],
            [0, 0, 4],
          ]),
          main,
          third,
          -1,
          -2,
        ),
        line('M66 -16l6 16M52 -14l-2 14M76 -36q18 -18 34 -18', third, 3),
        dot(74, -30, 4, INK),
      ]
    case 'ant':
      return [
        legs,
        body(
          [
            limb([
              [8, -22, 20],
              [22, -20, 20],
            ]),
            limb([
              [34, -18, 11],
              [52, -18, 12],
            ]),
            limb([
              [64, -20, 20],
              [76, -18, 16],
            ]),
          ],
          main,
          second,
          -1,
          -3,
        ),
        line('M80 -26l12 -12M84 -14l12 4', third, 3),
        dot(74, -24, 2.4, INK),
      ]
    case 'mantis':
      return [
        line('M10 -26l-10 26M28 -28l6 28M44 -36l10 36', shade(main, -0.25), 4),
        body(
          limb([
            [-20, -20, 8],
            [20, -32, 20],
            [48, -42, 12],
            [70, -78, 9],
          ]),
          main,
          shade(main, -0.3),
          -1,
          -3,
        ),
        line('M66 -70L92 -56L82 -80', main, 6),
        body(
          curve([
            [60, -86],
            [82, -92],
            [80, -76],
            [70, -72],
          ]),
          second,
          main,
          -1,
          -2,
        ),
        dot(80, -86, 3.4, INK),
      ]
    default: {
      // A beetle, seen from above
      const round = look.has('round')
      const on: Mark[] = [line('M46 -80v90', INK, 2.4)]
      if (look.has('spots'))
        on.push(
          line('M30 -48h.1M62 -48h.1M28 -26h.1M64 -26h.1M46 -56h.1M36 -12h.1M56 -12h.1', third, 9),
        )
      if (look.has('pair')) on.push(line('M31 -32h.1M61 -32h.1', third, 13))
      if (look.has('stripes')) on.push(line('M34 -70v70M58 -70v70', second, 6))
      return [
        line('M22 -46l-14 -8M20 -28h-14M24 -12l-12 8M70 -46l14 -8M72 -28h14M68 -12l12 8', INK, 4),
        ...(look.has('jaws')
          ? [line('M40 -72q-18 -16 -4 -34q-2 14 8 16M52 -72q18 -16 4 -34q2 14 -8 16', second, 5)]
          : []),
        dot(46, -66, round ? 14 : 16, second, 11),
        dot(46, -56, round ? 18 : 20, second, 11),
        body(
          curve([
            [46, -62],
            [round ? 74 : 68, -44],
            [round ? 74 : 68, -16],
            [46, 0],
            [round ? 18 : 24, -16],
            [round ? 18 : 24, -44],
          ]),
          main,
          shade(main, -0.35),
          -3,
          -3,
          on,
        ),
      ]
    }
  }
}

export function spider(
  look: Look,
  [main = '#a64', second = '#fed', third = '#321']: string[],
): Mark[] {
  const long = look.has('long-leg') ? 1.3 : 1
  let legs = ''
  for (const side of [-1, 1])
    for (const [i, spread] of [-34, -14, 12, 34].entries())
      legs += `M${46 + side * 10} -34L${46 + side * 38 * long} ${-34 + spread - 14}L${46 + side * 60 * long} ${-34 + spread * 1.7 + (i > 1 ? 4 : -4)}`
  const on: Mark[] = []
  if (look.has('bands')) on.push(line('M20 -36h60M20 -24h60M20 -12h60', second, 6))
  if (look.has('spots'))
    on.push(line('M46 -36h.1M46 -26h.1M38 -28h.1M54 -28h.1M46 -16h.1', second, 5))
  if (look.has('stripe')) on.push(line('M34 -44v50M58 -44v50', second, 4))
  return [
    line(legs, third, look.has('hairy') ? 7 : 4),
    dot(46, -46, 11, shade(main, -0.25), 12),
    body(
      curve([
        [46, -44],
        [66, -32],
        [64, -10],
        [46, 0],
        [28, -10],
        [26, -32],
      ]),
      main,
      shade(main, -0.35),
      -2,
      -3,
      on,
    ),
    dot(42, -54, 2, INK),
    dot(50, -54, 2, INK),
  ]
}

export function snail(
  look: Look,
  [shell = '#a85', skin = '#a98', dark = '#653']: string[],
): Mark[] {
  const tall = look.has('tall')
  return [
    body(
      limb([
        [0, -5, 6],
        [40, -8, 15],
        [84, -10, 14],
        [104, -26, 13],
      ]),
      skin,
      shade(skin, -0.25),
      -1,
      -3,
    ),
    line('M104 -30l8 -20M98 -32l0 -18', skin, 3),
    dot(112, -51, 3, INK),
    dot(98, -51, 3, INK),
    body(
      tall
        ? curve([
            [34, -10],
            [6, -40],
            [-14, -52],
            [20, -62],
            [62, -56],
            [80, -30],
            [70, -10],
          ])
        : curve([
            [20, -12],
            [18, -46],
            [46, -66],
            [76, -54],
            [82, -26],
            [66, -8],
          ]),
      shell,
      shade(shell, -0.3),
      -2,
      -5,
      [
        line(
          tall
            ? 'M20 -62q14 26 6 52M44 -62q16 26 8 54M4 -54q10 16 6 34'
            : 'M50 -34q8 -8 0 -14q-14 -2 -16 12q0 18 20 18q22 -4 20 -26',
          dark,
          4,
        ),
      ],
    ),
  ]
}

export function crab(
  look: Look,
  [main = '#a53', second = '#c75', dark = '#322']: string[],
): Mark[] {
  const under = shade(main, -0.3)
  const claw = (side: number): Mark[] => [
    line(`M${60 + side * 34} -26Q${60 + side * 58} -34 ${60 + side * 52} -52`, under, 9),
    body(
      curve([
        [60 + side * 44, -50],
        [60 + side * 62, -52],
        [60 + side * 64, -74],
        [60 + side * 54, -62],
        [60 + side * 46, -76],
        [60 + side * 40, -62],
      ]),
      main,
      under,
      -1,
      -3,
    ),
  ]
  return [
    line(
      'M34 -20L8 -26L-4 0M36 -14L14 -14L8 0M40 -10L26 -4L24 2M86 -20L112 -26L124 0M84 -14L106 -14L112 0M80 -10L94 -4L96 2',
      under,
      6,
    ),
    ...claw(-1),
    ...claw(1),
    line(look.has('eyes') ? 'M48 -40v-22M72 -40v-22' : 'M50 -40v-9M70 -40v-9', main, 5),
    dot(48, look.has('eyes') ? -64 : -50, 5, INK),
    dot(72, look.has('eyes') ? -64 : -50, 5, INK),
    body(
      curve([
        [20, -26],
        [36, -42],
        [60, -46],
        [84, -42],
        [100, -26],
        [82, -8],
        [38, -8],
      ]),
      main,
      under,
      -2,
      -5,
      [line('M44 -30h.1M60 -34h.1M76 -30h.1', second, 8)],
    ),
    line('M50 -14q10 5 20 0', dark, 2),
  ]
}

export const lobster = ([main = '#235', second = '#357', dark = '#e72']: string[]): Mark[] => [
  line('M138 -26q40 -30 70 -24M138 -22q44 -14 72 0', dark, 2.6),
  line('M70 -14l-6 14M86 -14l-4 14M102 -14l2 14', second, 5),
  body(
    [
      limb([
        [4, -20, 22],
        [34, -24, 24],
        [80, -24, 30],
        [128, -24, 22],
        [144, -22, 8],
      ]),
    ],
    main,
    shade(main, -0.35),
    -1,
    -5,
    [line('M26 -44v40M40 -44v40M54 -44v40', second, 4)],
  ),
  fill(
    curve([
      [8, -20],
      [-20, -38],
      [-26, -20],
      [-20, -2],
    ]),
    second,
  ),
  body(
    limb([
      [116, -14, 10],
      [150, -4, 12],
      [172, -8, 24],
      [200, -14, 6],
    ]),
    main,
    shade(main, -0.35),
    -1,
    -3,
  ),
  dot(136, -30, 3.4, INK),
]

export const jelly = ([main = '#cde', second = '#edf', third = '#b8c']: string[]): Mark[] => [
  line(
    'M20 -40q-10 20 0 40M34 -38q8 20 0 42M50 -38q-8 20 0 44M66 -38q8 20 0 42M80 -40q10 20 0 38',
    main,
    3,
  ),
  {
    ...body(
      curve([
        [4, -42],
        [14, -76],
        [50, -92],
        [86, -76],
        [96, -42],
        [72, -36],
        [50, -42],
        [28, -36],
      ]),
      main,
      shade(main, -0.18),
      -2,
      -5,
      [dot(36, -66, 9, third, 7), dot(62, -66, 9, third, 7), dot(50, -52, 9, second, 5)],
    ),
  },
]

export function turtle(
  look: Look,
  [shell = '#674', skin = '#cb8', dark = '#432']: string[],
): Mark[] {
  const flat = look.has('flat') ? 0.55 : 1
  const sea = look.has('sea')
  const under = shade(skin, -0.25)
  return [
    ...(sea
      ? [
          body(
            limb([
              [104, -18, 22],
              [128, 4, 16],
              [150, 16, 4],
            ]),
            skin,
            under,
            -1,
            -2,
          ),
          body(
            limb([
              [24, -12, 14],
              [2, 0, 11],
              [-16, 6, 3],
            ]),
            skin,
            under,
            -1,
            -2,
          ),
        ]
      : [
          fill(
            limb([
              [30, -14, 18],
              [24, 0, 14],
            ]),
            under,
          ),
          fill(
            limb([
              [96, -14, 18],
              [102, 0, 14],
            ]),
            under,
          ),
        ]),
    body(
      limb([
        [106, -22, 18],
        [126, -28, 15],
        [142, -32, 17],
      ]),
      skin,
      under,
      -1,
      -3,
    ),
    body(
      curve([
        [4, -12],
        [18, -46 * flat],
        [60, -66 * flat],
        [102, -48 * flat],
        [120, -14],
        [60, -6],
      ]),
      shell,
      shade(shell, -0.3),
      -2,
      -7,
      [
        line(
          `M34 -70L42 -8M62 -70V-4M90 -70L82 -6M10 ${-30 * flat}Q60 ${-44 * flat} 112 ${-30 * flat}`,
          dark,
          3,
        ),
      ],
    ),
    dot(144, -35, 3, INK),
    ...(look.has('hook') ? [fill('M148 -34l8 5l-9 4z', dark)] : []),
  ]
}

/** Carp, roach, herring and other plain fish. It faces right, lying along 0. */
export function fish(look: Look, [back = '#567', side = '#dde', fin = '#789']: string[]): Mark[] {
  const [deep, slim, jaw] = [look.has('deep'), look.has('slim'), look.has('jaw')]
  const half = deep ? 42 : slim ? 22 : 30
  const along = look.has('long-fin')
  return [
    deep ? tailFin('fork', 18, 34, 32, fin) : tailFin('fork', 16, 36, slim ? 25 : 29, fin),
    along
      ? finOf(
          fin,
          [
            [40, -half * 0.5],
            [44, -half * 0.5 - 14],
            [76, -half - 11],
            [104, -half - 19, 'c'],
            [124, -half * 0.84],
          ],
          `M58 ${-half * 0.7}L54 ${-half * 0.7 - 14}M76 ${-half}L73 ${-half - 9}M94 ${-half}L92 ${-half - 15}`,
        )
      : finOf(
          fin,
          [
            [72, -half * 0.86],
            [76, -half - 20, 'c'],
            [92, -half - 9],
            [108, -half * 0.9],
          ],
          `M84 ${-half}L82 ${-half - 13}M94 ${-half}L90 ${-half - 9}`,
        ),
    finOf(fin, [
      [38, half * 0.5],
      [32, half + 11, 'c'],
      [48, half + 5],
      [66, half * 0.8],
    ]),
    finOf(fin, [
      [92, half * 0.9],
      [80, half + 17, 'c'],
      [112, half * 0.9],
    ]),
    ...(look.has('barbels')
      ? [line('M176 9q6 9 1 18M168 11q3 9 -4 16', shade(back, -0.2), 2.6)]
      : []),
    solid(
      curve([
        [12, -7],
        [48, -half * 0.72],
        [96, -half],
        [142, -half * 0.78],
        [172, -half * 0.3],
        [186, 0],
        [176, 9],
        [142, half * 0.7],
        [96, half * 0.96],
        [48, half * 0.66],
        [12, 7],
      ]),
      back,
      [0, -3],
      [
        paler(side, 0, 192, -2),
        ...flank(look, [28, 138], half, shade(back, -0.4), jaw ? shade(back, -0.5) : fin),
      ],
    ),
    finOf(fin, [
      [138, half * 0.3],
      [112, half * 0.56 + 3],
      [112, half * 0.24],
    ]),
    gill(144, -half * 0.52, half * 0.52, back),
    ...(jaw ? [line('M184 4L164 9M182 2v6M177 3v6M172 5v6', GLINT, 2.4)] : []),
    ...faceOf([161, -half * 0.22 - 1], 5.4, [185, 3], jaw ? [22, 7] : [10, 4], back),
  ]
}

export const eel = (
  look: Look,
  [back = '#553', side = '#cc8', dark = '#442']: string[],
): Mark[] => {
  const thick = look.has('fat') ? 32 : look.has('bill') ? 17 : 22
  return [
    ...(look.has('fish-tail')
      ? [
          fill(
            curve([
              [16, 0],
              [-12, -18],
              [-8, 0],
              [-12, 18],
            ]),
            back,
          ),
        ]
      : []),
    // The fin runs along its back, showing just above it
    fill(
      limb([
        [24, -6, 6],
        [44, -14, thick * 0.8],
        [90, 2, thick],
        [140, -13, thick],
        [178, -3, thick * 0.8],
        [196, 0, 6],
      ]),
      dark,
    ),
    body(
      limb([
        [0, 6, 5],
        [40, -8, thick * 0.8],
        [90, 8, thick],
        [140, -8, thick],
        [190, 2, thick],
        [218, 0, thick * 0.7],
      ]),
      back,
      side,
      0,
      -5,
    ),
    ...(look.has('bill') ? [line('M218 0l44 -3', back, 5)] : []),
    dot(208, -4, 4.4, GLINT),
    dot(209, -4, 2.6, INK),
  ]
}

export function flatfish(
  look: Look,
  [back = '#765', side = '#987', spot = '#d84']: string[],
): Mark[] {
  const deep = look.has('round') ? 58 : 44
  return [
    fill(
      curve([
        [24, 0],
        [-10, -20],
        [-14, 0],
        [-10, 20],
      ]),
      side,
    ),
    fill(
      curve([
        [14, 0],
        [54, -deep - 9],
        [110, -deep - 8],
        [160, 0],
        [110, deep + 8],
        [54, deep + 9],
      ]),
      side,
    ),
    body(
      curve([
        [14, 0],
        [54, -deep],
        [110, -deep + 3],
        [170, -4],
        [170, 8],
        [110, deep - 3],
        [54, deep],
      ]),
      back,
      shade(back, -0.25),
      -2,
      -4,
      [
        line(
          'M50 -20h.1M80 -28h.1M66 10h.1M100 8h.1M40 8h.1M112 -18h.1M84 26h.1M126 12h.1',
          spot,
          look.has('spots') ? 9 : 5,
        ),
      ],
    ),
    line('M24 0H140', shade(back, -0.25), 2),
    dot(148, -12, 5, GLINT),
    dot(149, -12, 3, INK),
    dot(152, 4, 5, GLINT),
    dot(153, 4, 3, INK),
  ]
}

export function shark(look: Look, [back = '#678', side = '#dde', fin = '#567']: string[]): Mark[] {
  const long = look.has('long') ? 250 : 220
  const tips = look.has('tips')
  const on: Mark[] = [
    fill(
      curve([
        [0, 6],
        [long * 0.5, 2],
        [long, 4],
        [long, 50],
        [0, 50],
      ]),
      side,
    ),
  ]
  const blade = (joints: Joint[]): Mark[] => {
    const [[x, y] = [0, 0]] = joints.slice(-1)
    return [
      body(
        limb(joints),
        tips ? back : fin === '#dde' ? back : fin,
        shade(back, -0.25),
        -1,
        -2,
        tips ? [dot(x, y, 15, fin)] : [],
      ),
    ]
  }
  return [
    ...blade([
      [20, 0, 16],
      [-8, -26, 13],
      [-34, -54, 3],
    ]),
    ...blade([
      [20, 0, 14],
      [-4, 16, 9],
      [-18, 28, 2],
    ]),
    ...blade([
      [long * 0.5, -20, 30],
      [long * 0.46, -46, 16],
      [long * 0.4, -62, 3],
    ]),
    body(
      curve([
        [10, 0],
        [long * 0.3, -20],
        [long * 0.6, -30],
        [long * 0.88, -20],
        [long, 0],
        [long * 0.9, 12],
        [long * 0.6, 24],
        [long * 0.3, 15],
      ]),
      back,
      shade(back, -0.22),
      0,
      -3,
      on,
    ),
    ...blade([
      [long * 0.66, 10, 24],
      [long * 0.58, 34, 14],
      [long * 0.5, 48, 3],
    ]),
    dot(long * 0.9, -7, 3.6, INK),
    line(
      `M${long * 0.76} -10v16M${long * 0.79} -10v16M${long * 0.73} -10v16`,
      shade(back, -0.35),
      2,
    ),
    line(`M${long * 0.94} 7q-10 7 -18 6`, INK, 2),
  ]
}

export function ray(look: Look, [back = '#a86', side = '#dba', dark = '#754']: string[]): Mark[] {
  const manta = look.has('manta')
  const roll = dice(23)
  const on: Mark[] = []
  if (look.has('spots'))
    for (let i = 0; i < 36; i++)
      on.push(dot(20 + roll() * 110, -44 + roll() * 88, 2 + roll() * 3, dark))
  if (manta)
    on.push(
      fill(
        curve([
          [90, -50],
          [116, -20],
          [100, -10],
          [80, -30],
        ]),
        side,
      ),
      fill(
        curve([
          [90, 50],
          [116, 20],
          [100, 10],
          [80, 30],
        ]),
        side,
      ),
    )
  const round = look.has('round')
  if (look.has('thorns'))
    on.push(line('M24 0h.1M40 0h.1M56 0h.1M72 0h.1M88 0h.1', shade(back, 0.45), 5))
  return [
    line('M20 0Q-40 8 -96 -6', back, round || manta ? 4 : 8),
    // Two little fins near the end of a skate's tail
    ...(round || manta ? [] : [fill('M-58 2l-10 -14l20 9zM-78 -1l-9 -13l19 9z', back)]),
    ...(manta ? [line('M134 -16l24 -5M134 16l24 5', back, 10)] : []),
    body(
      manta
        ? curve([
            [14, 0],
            [50, -34],
            [54, -96, 'c'],
            [104, -38],
            [138, -18],
            [138, 18],
            [104, 38],
            [54, 96, 'c'],
            [50, 34],
          ])
        : round
          ? curve([
              [12, 0],
              [30, -40],
              [70, -62],
              [112, -48],
              [138, -14],
              [146, 0],
              [138, 14],
              [112, 48],
              [70, 62],
              [30, 40],
            ])
          : curve([
              [14, 0],
              [44, -44],
              [80, -66],
              [118, -34],
              [150, 0],
              [118, 34],
              [80, 66],
              [44, 44],
            ]),
      back,
      shade(back, -0.25),
      -3,
      -3,
      on,
    ),
    dot(118, -12, 4, INK),
    dot(118, 12, 4, INK),
  ]
}

export const sunfish = ([back = '#899', side = '#bcc', fin = '#677']: string[]): Mark[] => [
  fill(
    limb([
      [60, -40, 30],
      [44, -84, 18],
      [34, -116, 3],
    ]),
    fin,
  ),
  fill(
    limb([
      [60, 40, 30],
      [44, 84, 18],
      [34, 116, 3],
    ]),
    fin,
  ),
  body(
    curve([
      [10, -36],
      [60, -60],
      [120, -44],
      [150, 0],
      [120, 44],
      [60, 60],
      [10, 36],
    ]),
    back,
    shade(back, -0.25),
    -1,
    -4,
    [dot(100, 24, 50, side, 30)],
  ),
  line('M14 -40q-8 10 0 20q-8 10 0 20q-8 10 0 20q-8 10 0 20', fin, 9),
  dot(124, -12, 7, GLINT),
  dot(125, -12, 4.4, INK),
]

export const unicorn = (horse: Mark[]): Mark[] => [
  ...horse,
  line('M196 -232L216 -300', '#e9c46a', 9),
  line('M200 -246l9 3M204 -260l8 3M208 -274l7 3', '#b98f3a', 2.6),
]

export function dragon([main = '#c22', belly = '#e85', dark = '#822']: string[]): Mark[] {
  const wing = (dx: number, colour: string): Mark =>
    body(
      curve([
        [104 + dx, -110],
        [80 + dx, -190, 'c'],
        [18 + dx, -226, 'c'],
        [28 + dx, -186],
        [-14 + dx, -180, 'c'],
        [18 + dx, -152],
        [-6 + dx, -130, 'c'],
        [54 + dx, -118],
        [90 + dx, -92],
      ]),
      colour,
      dark,
      -2,
      -4,
      [
        line(
          `M${104 + dx} -110Q${60 + dx} -170 ${18 + dx} -226M${104 + dx} -110Q${50 + dx} -150 ${-14 + dx} -180`,
          dark,
          3,
        ),
      ],
    )
  const leg = (x: number, colour: string) => [
    body(
      limb([
        [x, -70, 34],
        [x + 8, -34, 17],
        [x, -4, 14],
      ]),
      colour,
      dark,
      -2,
      -2,
    ),
    line(`M${x - 4} -2h22`, '#f6eedb', 5),
  ]
  return [
    wing(26, dark),
    body(
      limb([
        [40, -80, 34],
        [-10, -60, 22],
        [-50, -80, 14],
        [-74, -112, 6],
      ]),
      main,
      dark,
      -1,
      -4,
    ),
    fill(
      curve([
        [-74, -112],
        [-98, -112, 'c'],
        [-84, -132, 'c'],
        [-70, -128],
      ]),
      dark,
    ),
    ...leg(68, dark),
    ...leg(142, dark),
    body(
      curve([
        [24, -84],
        [52, -114],
        [110, -120],
        [160, -112],
        [168, -76],
        [120, -54],
        [54, -54],
      ]),
      main,
      dark,
      -3,
      -8,
      [
        fill(
          curve([
            [60, -60],
            [120, -66],
            [170, -84],
            [170, -40],
            [60, -40],
          ]),
          belly,
        ),
      ],
    ),
    ...leg(46, main),
    body(
      limb([
        [150, -92, 48],
        [176, -128, 32],
        [188, -160, 26],
      ]),
      main,
      dark,
      -2,
      -4,
    ),
    body(
      limb([
        [158, -90, 40],
        [190, -96, 16],
        [206, -80, 11],
      ]),
      main,
      dark,
      -2,
      -2,
    ),
    fill('M168 -146l-14 -6l10 -10l-10 -10l16 -4l-4 -14l16 6z', dark),
    body(
      curve([
        [172, -172],
        [186, -192],
        [206, -186],
        [238, -170],
        [240, -160],
        [214, -156],
        [190, -150],
        [174, -156],
      ]),
      main,
      dark,
      -1,
      -4,
    ),
    line('M236 -166q16 -2 20 6l10 -4M256 -160l6 8', '#f3a02c', 4),
    fill('M184 -186l-12 -20l22 10z', '#f6eedb'),
    dot(204, -176, 4, '#f3d34a'),
    dot(205, -176, 2, INK),
    wing(0, main),
  ]
}
