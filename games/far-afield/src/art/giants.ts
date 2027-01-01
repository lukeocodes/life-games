import { finOf, paler } from './fins.ts'
import { GLINT, INK, solid } from './limbs.ts'
import type { Look } from './look.ts'
import { curve, dice, dot, fill, type Joint, limb, line, type Mark, shade } from './pen.ts'

const FOAM = '#e9f3f5'
/** The water something's coming out of */
const sea = (from: number, many: number): Mark =>
  line(`M${from} 5q12 -8 24 0${'t24 0'.repeat(many - 1)}`, FOAM, 4)

/** A shark's tail, longer above than below */
const sweep = (colour: string, high = 1): Mark =>
  finOf(colour, [
    [24, -4],
    [0, -20],
    [-30, -58 * high, 'c'],
    [-20, -24],
    [-8, 0],
    [-22, 30 * high, 'c'],
    [2, 14],
    [24, 5],
  ])

/** A whale shark: as wide as a bus, and covered in stars */
export function whaleShark(
  _look: Look,
  [back = '#4a5d70', side = '#e6ebee', fin = '#3c4c5c']: string[],
): Mark[] {
  let stars = ''
  for (let x = 24, row = 0; x < 226; x += 13, row++)
    for (let y = -38; y < 14; y += 11) stars += `M${x + (y % 2)} ${y + (row % 2) * 5}h.1`
  return [
    sweep(fin, 1.1),
    finOf(fin, [
      [84, -32],
      [70, -62, 'c'],
      [90, -58],
      [114, -36],
    ]),
    finOf(fin, [
      [46, -18],
      [38, -32, 'c'],
      [60, -24],
    ]),
    finOf(fin, [
      [64, 18],
      [56, 32, 'c'],
      [80, 22],
    ]),
    solid(
      curve([
        [6, -4],
        [48, -20],
        [104, -37],
        [170, -42],
        [224, -33],
        [244, -16],
        [246, 6],
        [234, 22],
        [186, 29],
        [116, 30],
        [52, 17],
        [6, 6],
      ]),
      back,
      [0, -4],
      [
        fill('M-10 8Q120 14 260 10V60H-10Z', side),
        line(stars, side, 4.4),
        line('M20 -12Q110 -26 200 -30M14 -2H200', shade(back, 0.2), 2),
      ],
    ),
    solid(
      limb([
        [172, 14, 30],
        [152, 38, 20],
        [126, 58, 4],
      ]),
      fin,
      [-1, -2],
      [line('M168 18h.1M158 26h.1M166 32h.1M148 38h.1', side, 4)],
    ),
    line('M196 -14v26M188 -13v24M180 -12v22M204 -14v26', shade(back, -0.35), 2.2),
    line('M246 -4Q240 -2 230 2', shade(back, -0.5), 4),
    dot(228, -9, 4, GLINT),
    dot(228.5, -9, 2.5, INK),
  ]
}

/** A basking shark with its mouth wide open, which is how it eats */
export function baskingShark(
  _look: Look,
  [back = '#666677', side = '#999988', fin = '#444455']: string[],
): Mark[] {
  return [
    sweep(fin),
    finOf(fin, [
      [92, -26],
      [86, -62],
      [98, -66],
      [126, -28],
    ]),
    finOf(fin, [
      [44, -12],
      [36, -24, 'c'],
      [56, -15],
    ]),
    finOf(fin, [
      [72, 14],
      [62, 28, 'c'],
      [88, 18],
    ]),
    solid(
      curve([
        [196, 4],
        [222, 10],
        [238, 26],
        [226, 40],
        [200, 34],
        [180, 18],
      ]),
      side,
      [-1, -3],
    ),
    solid(
      curve([
        [6, -3],
        [56, -14],
        [110, -28],
        [166, -31],
        [206, -27],
        [240, -22],
        [250, -15],
        [236, -8],
        [228, 6],
        [226, 22],
        [200, 26],
        [150, 24],
        [100, 20],
        [50, 11],
        [6, 4],
      ]),
      back,
      [0, -4],
      [fill('M-10 8Q90 10 180 14L230 30V60H-10Z', side)],
    ),
    solid(
      curve([
        [236, -10],
        [240, 6],
        [236, 24],
        [224, 32],
        [212, 18],
        [214, -2],
        [224, -12],
      ]),
      '#f3ece4',
      [-1, -1],
      [
        fill(
          curve([
            [234, -5],
            [236, 8],
            [232, 20],
            [224, 26],
            [217, 15],
            [219, 0],
            [226, -7],
          ]),
          '#4a2f36',
        ),
      ],
    ),
    line(
      'M200 -18Q190 4 200 24M191 -18Q181 4 191 24M182 -17Q172 4 182 23M173 -16Q163 4 173 21',
      shade(back, -0.4),
      3,
    ),
    solid(
      limb([
        [158, 12, 24],
        [144, 36, 15],
        [124, 54, 3],
      ]),
      fin,
      [-1, -2],
    ),
    dot(220, -18, 4, GLINT),
    dot(220.5, -18, 2.6, INK),
  ]
}

/** A catshark: small, slim and spotted, with its back fins nearly at its tail */
export function catshark(
  _look: Look,
  [back = '#ccaa88', side = '#eeddcc', spot = '#aa7755']: string[],
): Mark[] {
  const roll = dice(41)
  let spots = ''
  for (let i = 0; i < 90; i++)
    spots += `M${Math.round(10 + roll() * 190)} ${Math.round(-26 + roll() * 30)}h.1`
  return [
    finOf(back, [
      [30, -3],
      [0, -12],
      [-34, -18],
      [-36, -8],
      [-22, 0],
      [-8, 11],
      [14, 9],
      [30, 4],
    ]),
    finOf(back, [
      [46, -9],
      [40, -24, 'c'],
      [54, -24],
      [66, -12],
    ]),
    finOf(back, [
      [82, -13],
      [76, -32, 'c'],
      [92, -32],
      [104, -16],
    ]),
    finOf(back, [
      [62, 9],
      [56, 19, 'c'],
      [84, 12],
    ]),
    finOf(back, [
      [102, 14],
      [92, 26, 'c'],
      [122, 16],
    ]),
    solid(
      curve([
        [10, -4],
        [60, -12],
        [116, -19],
        [166, -20],
        [196, -13],
        [210, -2],
        [204, 8],
        [170, 15],
        [116, 15],
        [60, 10],
        [10, 5],
      ]),
      back,
      [0, -3],
      [fill('M-10 6Q100 8 220 5V40H-10Z', side), line(spots, spot, 4)],
    ),
    solid(
      limb([
        [158, 8, 20],
        [146, 24, 14],
        [132, 33, 5],
      ]),
      back,
      [-1, -2],
    ),
    line('M170 -9v14M164 -9v14M158 -8v13', shade(back, -0.35), 2),
    line('M204 6Q196 11 186 9', shade(back, -0.5), 2.2),
    solid(
      curve([
        [178, -9],
        [188, -13],
        [196, -8],
        [187, -5],
      ]),
      '#e8d79a',
      [0, 0],
    ),
    line('M181 -9h12', INK, 2.6),
  ]
}

/** A hammerhead, with an eye at each end of its head */
export function hammerhead(
  _look: Look,
  [back = '#8a8a80', side = '#e6e4da', fin = '#6a6a62']: string[],
): Mark[] {
  return [
    sweep(fin, 1.15),
    finOf(fin, [
      [108, -24],
      [96, -68, 'c'],
      [112, -60],
      [138, -26],
    ]),
    finOf(fin, [
      [44, -11],
      [30, -22, 'c'],
      [58, -14],
    ]),
    finOf(fin, [
      [50, 10],
      [40, 23, 'c'],
      [66, 13],
    ]),
    solid(
      curve([
        [6, -3],
        [56, -14],
        [116, -27],
        [166, -25],
        [200, -12],
        [214, 2],
        [200, 13],
        [160, 20],
        [110, 19],
        [54, 11],
        [6, 4],
      ]),
      back,
      [0, -4],
      [paler(side, 0, 220, 5)],
    ),
    solid(
      limb([
        [150, 12, 22],
        [134, 34, 14],
        [114, 50, 3],
      ]),
      fin,
      [-1, -2],
    ),
    line('M172 -11v17M165 -12v18M158 -12v18M179 -10v15', shade(back, -0.35), 2),
    // Turned a little towards you, so that the whole hammer shows
    solid(
      curve([
        [196, -12],
        [202, -32],
        [214, -44],
        [226, -42],
        [228, -30],
        [226, -14],
        [230, 0],
        [226, 14],
        [226, 28],
        [220, 38],
        [208, 36],
        [202, 22],
        [198, 8],
      ]),
      back,
      [-2, -2],
      [line('M228 -24Q222 0 226 24', shade(back, 0.25), 3)],
    ),
    dot(219, -38, 4.6, GLINT),
    dot(219.5, -38, 2.8, INK),
    dot(214, 32, 4, GLINT),
    dot(214.5, 32, 2.4, INK),
  ]
}

/** Dolphins, leaping */
export function dolphin(
  look: Look,
  [coat = '#445566', pale = '#ccccdd', dark = '#223344']: string[],
): Mark[] {
  const blunt = look.has('blunt')
  const long = look.has('long-beak') ? 14 : 0
  const beak: Joint[] = [
    [192, -52, 15],
    [208, -42, 11],
    [221 + long, -33 + long * 0.7, 6],
  ]
  return [
    solid(
      curve([
        [20, -18],
        [2, -18],
        [-20, -2, 'c'],
        [-2, -4],
        [8, 2],
        [12, 20, 'c'],
        [26, 4],
        [32, -12],
      ]),
      shade(coat, -0.12),
      [-1, -2],
    ),
    finOf(shade(coat, -0.15), [
      [92, -76],
      [80, -98],
      [66, -108, 'c'],
      [100, -106],
      [124, -80],
    ]),
    solid(
      limb([
        [150, -50, 20],
        [138, -28, 14],
        [120, -14, 3],
      ]),
      shade(coat, -0.25),
      [-1, -2],
    ),
    ...(blunt
      ? []
      : [
          solid(
            limb(beak),
            coat,
            [-1, -2],
            [line(`M196 -44L${222 + long} ${-29 + long * 0.7}`, pale, 5)],
          ),
        ]),
    solid(
      curve(
        blunt
          ? [
              [20, -14],
              [48, -44],
              [84, -72],
              [126, -86],
              [166, -84],
              [194, -70],
              [204, -50],
              [194, -37],
              [160, -38],
              [120, -42],
              [80, -34],
              [46, -18],
              [26, -8],
            ]
          : [
              [20, -14],
              [48, -44],
              [84, -72],
              [126, -85],
              [164, -81],
              [188, -68],
              [202, -50],
              [194, -40],
              [160, -38],
              [120, -42],
              [80, -34],
              [46, -18],
              [26, -8],
            ],
      ),
      coat,
      [-1, -5],
      [
        fill('M30 -4L60 -24L96 -44L130 -54L176 -52L210 -46V-10H30Z', pale),
        ...(look.has('side')
          ? [
              fill(
                curve([
                  [120, -66],
                  [150, -72],
                  [180, -58],
                  [168, -48],
                  [134, -50],
                  [112, -56],
                ]),
                dark,
              ),
              fill(
                curve([
                  [112, -56],
                  [86, -60],
                  [56, -38],
                  [40, -20],
                  [66, -28],
                  [96, -46],
                ]),
                shade(pale, -0.16),
              ),
            ]
          : []),
        ...(look.has('scars')
          ? [
              line(
                'M70 -56l30 -6M96 -76l26 14M120 -80l22 8M60 -44l34 2M140 -78l4 26M104 -58l30 -4M150 -62l24 8',
                pale,
                2,
              ),
            ]
          : []),
      ],
    ),
    line(
      blunt ? 'M202 -48Q190 -42 180 -46' : `M${220 + long} ${-31 + long * 0.7}Q200 -42 186 -42`,
      shade(coat, -0.45),
      2,
    ),
    ...(look.has('side') ? [line('M176 -56L196 -52', shade(coat, -0.2), 3)] : []),
    dot(177, -56, 3.2, INK),
    dot(178, -57, 1, GLINT),
    sea(-30, 5),
    sea(150, 4),
  ]
}

/** A porpoise, rolling at the surface: small, round and with no beak */
export const porpoise = (
  _look: Look,
  [coat = '#444455', pale = '#cccccc', dark = '#333344']: string[],
): Mark[] => [
  finOf(shade(coat, -0.15), [
    [96, -56],
    [92, -82, 'c'],
    [134, -56],
  ]),
  solid(
    curve([
      [8, 6],
      [36, -28],
      [76, -54],
      [120, -62],
      [160, -50],
      [184, -28],
      [188, -10],
      [176, 6],
    ]),
    coat,
    [-1, -5],
    [
      fill('M0 10L60 -14L120 -22L160 -20L200 -14V20H0Z', shade(pale, -0.15)),
      fill('M110 12L150 -14L200 -16V20H110Z', pale),
      line('M176 -10L140 4', dark, 3),
    ],
  ),
  line('M187 -14Q178 -16 170 -22', shade(coat, -0.45), 2.2),
  dot(166, -26, 3.2, INK),
  dot(167, -27, 1, GLINT),
  sea(-16, 9),
]

/** An orca, with a fin as tall as a person */
export const orca = (
  _look: Look,
  [coat = '#111122', pale = '#ffffff', dark = '#333344']: string[],
): Mark[] => [
  solid(
    curve([
      [90, -68],
      [88, -106],
      [76, -146, 'c'],
      [112, -118],
      [130, -70],
    ]),
    coat,
    [-1, -2],
  ),
  solid(
    curve([
      [-4, 8],
      [20, -24],
      [60, -56],
      [108, -74],
      [160, -74],
      [200, -58],
      [222, -34],
      [222, -14],
      [206, 8],
    ]),
    coat,
    [-1, -5],
    [
      fill(
        curve([
          [166, 20],
          [176, -8],
          [200, -24],
          [232, -26],
          [232, 20],
        ]),
        pale,
      ),
      fill(
        curve([
          [60, 16],
          [70, -10],
          [50, -30],
          [84, -24],
          [108, 0],
          [112, 16],
        ]),
        pale,
      ),
      fill(
        curve([
          [166, -54],
          [184, -58],
          [200, -46],
          [188, -40],
          [170, -44],
        ]),
        pale,
      ),
      fill(
        curve([
          [70, -50],
          [94, -66],
          [116, -66],
          [104, -52],
          [84, -46],
        ]),
        shade(dark, 0.35),
      ),
    ],
  ),
  line('M223 -22Q206 -22 194 -26', shade(coat, 0.3), 2),
  dot(198, -37, 3, '#555'),
  line('M186 -74q-4 -18 -14 -26M190 -74q2 -18 14 -28M188 -76v-28', FOAM, 4.5),
  sea(-20, 11),
]

/** Minke and fin whales: very long, very low, and a fin you only see as they go under */
export const rorqual = (
  look: Look,
  [coat = '#445566', pale = '#ccccdd', dark = '#334455']: string[],
): Mark[] => [
  finOf(shade(coat, -0.2), [
    [74, -32],
    [60, -54, 'c'],
    [98, -38],
  ]),
  ...(look.has('low-blow')
    ? [line('M252 -46q-6 -14 -18 -20M256 -46q2 -16 16 -22', FOAM, 5)]
    : [
        line('M252 -46q-2 -44 -22 -66M256 -46q2 -44 22 -66M254 -46v-74', FOAM, 6),
        dot(254, -118, 27, FOAM, 13),
      ]),
  solid(
    curve([
      [-20, 8],
      [14, -12],
      [70, -33],
      [140, -45],
      [210, -48],
      [256, -47],
      [292, -34],
      [332, -14],
      [336, -4],
      [310, 8],
    ]),
    coat,
    [-1, -4],
    [
      fill('M180 20L214 -6L270 -12L346 -16V30H180Z', pale),
      line('M206 4L262 -6M214 10L290 -6M240 12L310 -4', shade(pale, -0.22), 2.2),
      fill(
        curve([
          [150, -40],
          [190, -44],
          [180, -20],
          [150, -10],
          [120, -16],
        ]),
        shade(coat, 0.12),
      ),
    ],
  ),
  line('M336 -11Q296 -20 256 -18', shade(coat, -0.45), 2.6),
  ...(look.has('low-blow')
    ? [
        solid(
          limb([
            [200, -14, 20],
            [180, -6, 15],
            [162, 2, 5],
          ]),
          coat,
          [-1, -2],
          [line('M180 -20L186 6', GLINT, 9)],
        ),
      ]
    : []),
  dot(250, -14, 3.4, INK),
  dot(251, -15, 1.1, GLINT),
  line('M240 -47h22', dark, 3),
  sea(-34, 16),
]

/** A humpback, throwing itself out of the sea */
export function humpback(
  _look: Look,
  [coat = '#333344', pale = '#ccccdd', dark = '#222233']: string[],
): Mark[] {
  return [
    solid(
      limb([
        [116, -86, 30],
        [152, -98, 27],
        [190, -128, 20],
        [206, -152, 7],
      ]),
      shade(coat, -0.15),
      [-1, -3],
      [line('M130 -76L214 -140', pale, 10)],
    ),
    finOf(shade(coat, -0.2), [
      [20, -52],
      [-2, -58, 'c'],
      [30, -84],
    ]),
    solid(
      curve([
        [6, 8],
        [10, -36],
        [28, -88],
        [54, -136],
        [82, -174],
        [106, -196],
        [122, -196],
        [130, -176],
        [136, -136],
        [134, -92],
        [122, -44],
        [112, 8],
      ]),
      coat,
      [-3, -3],
      [
        fill(
          curve([
            [118, -190],
            [144, -190],
            [150, -60],
            [130, 12],
            [84, 12],
            [96, -60],
            [106, -130],
          ]),
          pale,
        ),
        line(
          'M122 -176Q118 -90 92 4M130 -160Q128 -80 104 6M137 -130Q134 -60 116 6M114 -150Q108 -80 84 -8',
          shade(pale, -0.25),
          2.4,
        ),
      ],
    ),
    line('M118 -192Q112 -158 104 -140', shade(coat, -0.4), 3),
    line('M98 -180h.1M88 -166h.1M104 -170h.1M78 -152h.1M94 -154h.1', shade(coat, 0.35), 5),
    dot(95, -137, 3.6, INK),
    dot(96, -138, 1.2, GLINT),
    solid(
      limb([
        [90, -96, 32],
        [66, -76, 27],
        [34, -76, 21],
        [4, -92, 7],
      ]),
      dark,
      [-2, -3],
      [line('M82 -78Q50 -58 2 -84', pale, 9)],
    ),
    fill(
      'M-22 6Q-20 -16 -4 -10Q0 -30 18 -16Q34 -34 48 -14Q66 -30 80 -12Q96 -30 108 -14Q126 -26 130 -8Q146 -12 146 6Z',
      FOAM,
    ),
    line('M-30 -26h.1M-16 -40h.1M150 -30h.1M164 -18h.1M140 -46h.1', FOAM, 6),
    // The ripples reach as far as the rest of the whale does under them, so it's drawn to scale
    sea(-116, 15),
  ]
}

/** A dugong, grazing: a heavy muzzle turned down, and a tail like a whale's */
export const dugong = (
  _look: Look,
  [coat = '#8a8078', pale = '#a39a90', dark = '#665c55']: string[],
): Mark[] => [
  solid(
    curve([
      [26, -10],
      [2, -18],
      [-30, -38, 'c'],
      [-20, -10],
      [-30, 20, 'c'],
      [2, 8],
      [26, 2],
    ]),
    dark,
    [-1, -2],
  ),
  solid(
    curve([
      [14, -14],
      [50, -30],
      [96, -48],
      [140, -52],
      [174, -48],
      [200, -38],
      [214, -20],
      [218, 2],
      [206, 10],
      [188, 4],
      [168, 8],
      [130, 18],
      [86, 14],
      [46, 2],
      [14, -2],
    ]),
    coat,
    [-1, -6],
    [
      fill('M10 0Q90 -4 170 -4L176 30H10Z', pale),
      line('M170 -44Q162 -24 168 -2M150 -50Q142 -30 148 -14', shade(coat, -0.16), 2.4),
    ],
  ),
  solid(
    curve([
      [200, -12],
      [216, -16],
      [224, -2],
      [220, 14],
      [206, 16],
      [196, 6],
    ]),
    pale,
    [-1, -2],
    [line('M206 4v7M212 4v7M218 2v7', shade(pale, -0.3), 2)],
  ),
  dot(214, -10, 2.2, INK, 1.5),
  solid(
    limb([
      [150, 4, 24],
      [138, 24, 18],
      [120, 34, 8],
    ]),
    shade(coat, -0.12),
    [-1, -3],
  ),
  dot(192, -24, 3.2, INK),
  dot(193, -25, 1, GLINT),
]
