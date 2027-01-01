import { faceOf, finOf, flank, gill, paler, ridge, tailFin } from './fins.ts'
import { GLINT, INK, solid } from './limbs.ts'
import type { Look } from './look.ts'
import { curve, dot, fill, limb, line, type Mark, type Spot, shade } from './pen.ts'

/** Salmon, trout, char and grayling, with the little extra fin near the tail that only they have */
export function salmon(look: Look, [back = '#567', side = '#dde', fin = '#789']: string[]): Mark[] {
  const big = look.has('big-fin')
  return [
    tailFin('fork', 18, 36, 27, fin),
    big
      ? finOf(
          fin,
          [
            [88, -20],
            [78, -52],
            [100, -62],
            [128, -58],
            [142, -24],
          ],
          'M96 -24L88 -52M110 -24L106 -58M124 -24L126 -56',
        )
      : finOf(
          fin,
          [
            [92, -22],
            [90, -40],
            [102, -46],
            [126, -24],
          ],
          'M98 -24L97 -40M108 -24L106 -40',
        ),
    finOf(fin, [
      [46, -12],
      [34, -26],
      [44, -28],
      [56, -15],
    ]),
    finOf(fin, [
      [50, 12],
      [44, 30, 'c'],
      [70, 18],
    ]),
    finOf(fin, [
      [96, 20],
      [86, 38, 'c'],
      [116, 24],
    ]),
    solid(
      curve([
        [12, -7],
        [50, -16],
        [104, -27],
        [156, -24],
        [190, -11],
        [204, 0],
        [194, 9],
        [156, 22],
        [104, 26],
        [50, 15],
        [12, 8],
      ]),
      back,
      [0, -3],
      [
        paler(side, 0, 210, -2),
        ...(look.has('band') ? [line('M10 0Q100 -6 180 0', fin, 9)] : []),
        ...flank(
          { ...look, has: (word) => word !== 'band' && look.has(word) },
          [34, 158],
          24,
          look.has('pale-spots') ? shade(side, 0.6) : shade(back, -0.45),
          fin,
        ),
      ],
    ),
    finOf(fin, [
      [152, 10],
      [128, 26],
      [126, 16],
    ]),
    gill(164, -15, 16, back),
    ...faceOf([180, -6], 5, [204, 2], [20, 4], back),
  ]
}

/** Perch, bass, groupers and tilapias: one spiny fin on the back, and a soft one after it */
export function perch(look: Look, [back = '#567', side = '#dde', fin = '#789']: string[]): Mark[] {
  const half = look.has('slim') ? 23 : look.has('deep') ? 44 : 33
  const top = (x: number): number =>
    -half * Math.sin(Math.PI * Math.min(1, Math.max(0, 0.13 + (x / 190) * 0.72)))
  const fan = look.has('fan')
  return [
    fan
      ? tailFin('fan', 20, 34, half * 0.72 + 6, fin)
      : tailFin('fork', 20, 34, half * 0.5 + 15, fin),
    ridge([90, top(90) + 4], [148, top(148) + 6], 24, fin, true),
    finOf(
      fin,
      [
        [44, top(44) + 4],
        [38, top(44) - 16],
        [62, top(66) - 20],
        [88, top(88) + 2],
      ],
      `M56 ${top(56)}L50 ${top(50) - 14}M68 ${top(68)}L64 ${top(64) - 14}`,
    ),
    finOf(fin, [
      [46, half * 0.5],
      [44, half + 14, 'c'],
      [60, half + 14],
      [82, half * 0.86],
    ]),
    finOf(fin, [
      [118, half * 0.9],
      [106, half + 22, 'c'],
      [140, half * 0.8],
    ]),
    solid(
      curve([
        [14, -8],
        [44, -half * 0.68],
        [92, -half],
        [134, -half * (look.has('hump') ? 1.02 : 0.86)],
        [172, -half * 0.36],
        [190, 1],
        [180, 9],
        [140, half * 0.72],
        [96, half * 0.96],
        [46, half * 0.6],
        [14, 9],
      ]),
      back,
      [0, -3],
      [paler(side, 0, 196, -2), ...flank(look, [34, 142], half, shade(back, -0.45), fin)],
    ),
    finOf(fin, [
      [138, half * 0.2],
      [112, half * 0.5 + 6],
      [108, half * 0.1],
    ]),
    gill(146, -half * 0.55, half * 0.55, back),
    ...faceOf([164, -half * 0.24 - 2], 5.6, [189, 3], [19, 6], back),
  ]
}

/** Cod, haddock, pollack, whiting and ling: three fins on the back, two below, and a whisker */
export function cod(look: Look, [back = '#567', side = '#dde', fin = '#789']: string[]): Mark[] {
  const slim = look.has('slim')
  const half = slim ? 19 : 28
  return [
    tailFin('fan', 16, 26, 20, fin),
    ...(slim
      ? [
          ridge([32, -half * 0.5], [124, -half * 0.9], 13, fin),
          finOf(fin, [
            [128, -half * 0.9],
            [132, -half - 15],
            [154, -half * 0.7],
          ]),
          fill(`M34 ${half * 0.4}L40 ${half + 10}L104 ${half + 10}L112 ${half * 0.6}Z`, fin),
        ]
      : [
          finOf(fin, [
            [30, -half * 0.4],
            [32, -half - 1],
            [64, -half * 0.7],
          ]),
          finOf(fin, [
            [70, -half * 0.7],
            [74, -half - 14],
            [112, -half * 0.8],
          ]),
          finOf(fin, [
            [118, -half * 0.8],
            [126, -half - 22],
            [152, -half * 0.7],
          ]),
          finOf(fin, [
            [32, half * 0.4],
            [38, half + 8],
            [66, half * 0.7],
          ]),
          finOf(fin, [
            [72, half * 0.7],
            [80, half + 12],
            [112, half * 0.8],
          ]),
        ]),
    finOf(fin, [
      [146, half * 0.7],
      [132, half + 15, 'c'],
      [158, half * 0.6],
    ]),
    ...(look.has('whisker') ? [line(`M182 9q3 9 -3 16`, shade(back, -0.2), 2.6)] : []),
    solid(
      curve([
        [10, -6],
        [50, -half * 0.58],
        [104, -half],
        [150, -half * 0.92],
        [186, -half * 0.42],
        [200, -1],
        [190, 9],
        [152, half * 0.9],
        [104, half * 0.95],
        [50, half * 0.5],
        [10, 6],
      ]),
      back,
      [0, -3],
      [
        paler(side, 0, 206, 0),
        ...flank(look, [34, 152], half, shade(back, -0.4), fin),
        line(
          `M14 -1Q90 -4 118 -${half * 0.3}Q140 -${half * 0.6} 158 -${half * 0.45}`,
          look.has('dark-line') ? shade(back, -0.5) : GLINT,
          2.4,
        ),
        ...(look.has('blotch') ? [dot(132, -4, 9, INK, 7)] : []),
      ],
    ),
    finOf(fin, [
      [150, 4],
      [126, 16],
      [124, 4],
    ]),
    gill(160, -half * 0.55, half * 0.6, back),
    ...faceOf([177, -half * 0.3], 5.4, [198, 4], [18, 5], back),
  ]
}

/** Pike: a duck's bill full of teeth, and every fin pushed back for a fast start */
export function pike(look: Look, [back = '#567', side = '#dde', fin = '#789']: string[]): Mark[] {
  return [
    tailFin('fork', 18, 32, 26, fin),
    finOf(
      fin,
      [
        [30, -12],
        [24, -38],
        [44, -42],
        [66, -16],
      ],
      'M38 -16L32 -34M48 -16L44 -36',
    ),
    finOf(
      fin,
      [
        [32, 12],
        [28, 34],
        [46, 38],
        [66, 15],
      ],
      'M40 14L35 30M50 14L46 32',
    ),
    finOf(fin, [
      [112, 18],
      [98, 32, 'c'],
      [126, 18],
    ]),
    solid(
      curve([
        [12, -7],
        [50, -16],
        [110, -21],
        [160, -19],
        [186, -11],
        [214, -7],
        [230, -2],
        [228, 5],
        [206, 9],
        [180, 14],
        [150, 19],
        [100, 20],
        [50, 15],
        [12, 8],
      ]),
      back,
      [0, -3],
      [paler(side, 0, 236, 2), ...flank(look, [30, 168], 19, shade(side, 0.25), fin)],
    ),
    finOf(fin, [
      [164, 12],
      [142, 24],
      [142, 14],
    ]),
    gill(174, -13, 13, back),
    line('M229 1Q206 4 192 8', shade(back, -0.5), 2.6),
    line('M222 1l-2 4M214 2l-2 4M206 3.500l-2 4', GLINT, 1.8),
    dot(192, -8, 5, GLINT),
    dot(192.5, -8, 3, INK),
  ]
}

/** Barracudas: a silver arrow with an underbite */
export function barracuda(
  look: Look,
  [back = '#567', side = '#dde', fin = '#789']: string[],
): Mark[] {
  return [
    tailFin('fork', 16, 38, 31, fin),
    finOf(fin, [
      [62, -14],
      [58, -32, 'c'],
      [84, -17],
    ]),
    finOf(fin, [
      [126, -18],
      [124, -35, 'c'],
      [150, -18],
    ]),
    finOf(fin, [
      [62, 13],
      [56, 30, 'c'],
      [84, 16],
    ]),
    finOf(fin, [
      [136, 16],
      [124, 28, 'c'],
      [150, 15],
    ]),
    solid(
      curve([
        [10, -6],
        [60, -15],
        [130, -19],
        [184, -14],
        [216, -7],
        [238, -1, 'c'],
        [214, 5],
        [244, 5, 'c'],
        [214, 14],
        [170, 17],
        [110, 18],
        [56, 13],
        [10, 6],
      ]),
      back,
      [0, -3],
      [paler(side, 0, 250, -2), ...flank(look, [30, 170], 17, shade(back, -0.35), fin)],
    ),
    line('M238 1L204 5', shade(back, -0.55), 2.6),
    line('M234 2v4M228 1v4M221 2v4M214 3v4', GLINT, 2),
    finOf(fin, [
      [168, 6],
      [146, 14],
      [146, 6],
    ]),
    gill(180, -11, 12, back),
    dot(198, -5, 6, GLINT),
    dot(198.5, -5, 3.8, INK),
  ]
}

/** Catfish: a wide flat head, tiny eyes and long whiskers */
export function catfish(
  look: Look,
  [back = '#567', side = '#dde', fin = '#789']: string[],
): Mark[] {
  const fat = look.has('fat') ? 1.35 : 1
  const spine = look.has('spine')
  return [
    spine ? tailFin('fork', 16, 34, 30, fin) : tailFin('fan', 12, 22, 17, fin),
    spine
      ? finOf(fin, [
          [116, -20 * fat],
          [126, -58, 'c'],
          [132, -44],
          [152, -20],
        ])
      : look.has('long-fin')
        ? ridge([20, -6], [140, -16 * fat], 15, fin)
        : finOf(fin, [
            [118, -16],
            [118, -33],
            [134, -20],
          ]),
    ...(spine
      ? [
          finOf(fin, [
            [46, -10],
            [50, -32],
            [82, -18],
          ]),
          finOf(fin, [
            [50, 10],
            [46, 28, 'c'],
            [76, 16],
          ]),
        ]
      : [fill(`M16 2L30 ${26 * fat}L104 ${29 * fat}L120 12Z`, fin)]),
    line('M196 8Q184 34 160 38M200 8Q196 32 184 42', shade(back, -0.25), 3),
    solid(
      curve([
        [8, -6],
        [50, -13 * fat],
        [104, -19 * fat],
        [156, -21 * fat],
        [196, -12],
        [212, 0],
        [206, 10],
        [180, 19],
        [140, 22 * fat],
        [96, 17 * fat],
        [46, 10 * fat],
        [8, 6],
      ]),
      back,
      [0, -3],
      [paler(side, 0, 220, 5), ...flank(look, [24, 158], 18 * fat, shade(back, -0.45), fin)],
    ),
    finOf(fin, [
      [160, 12],
      [138, 32],
      [132, 20],
    ]),
    line('M206 -3Q236 -16 250 2Q256 12 246 20M206 3Q226 6 232 22', shade(back, -0.25), 3.4),
    line('M209 5Q192 10 180 8', shade(back, -0.45), 2.6),
    dot(188, -7, 3.6, GLINT),
    dot(188.4, -7, 2.3, INK),
  ]
}

/** Mackerel and tuna: built for speed, with little fins down to a tail like a new moon */
export function tuna(look: Look, [back = '#567', side = '#dde', fin = '#789']: string[]): Mark[] {
  const half = look.has('slim') ? 21 : 34
  const long = look.has('sickles')
  let finlets = ''
  for (let i = 0; i < 6; i++) {
    const x = 26 + i * 11
    const y = 6 + (half - 8) * (x / 100) * 0.9
    finlets += `M${x + 7} ${-y}l-9 -8l1 9zM${x + 7} ${y}l-9 8l1 -9z`
  }
  return [
    tailFin('sickle', 14, 32, 38, look.has('slim') ? fin : shade(back, 0.05)),
    fill(finlets, fin),
    ...(long
      ? [
          finOf(fin, [
            [92, -half * 0.8],
            [70, -half - 22],
            [48, -half - 34, 'c'],
            [84, -half - 22],
            [110, -half * 0.8],
          ]),
          finOf(fin, [
            [88, half * 0.8],
            [66, half + 22],
            [44, half + 34, 'c'],
            [80, half + 22],
            [106, half * 0.8],
          ]),
        ]
      : [
          finOf(fin, [
            [88, -half * 0.8],
            [80, -half - 16, 'c'],
            [108, -half * 0.8],
          ]),
          finOf(fin, [
            [84, half * 0.8],
            [76, half + 16, 'c'],
            [104, half * 0.8],
          ]),
        ]),
    ridge([116, -half * 0.86], [156, -half * 0.7], 17, shade(back, 0.1)),
    solid(
      curve([
        [4, -3],
        [40, -half * 0.5],
        [98, -half],
        [146, -half * 0.88],
        [184, -half * 0.42],
        [208, 1],
        [186, half * 0.44],
        [146, half * 0.84],
        [98, half * 0.96],
        [40, half * 0.5],
        [4, 3],
      ]),
      back,
      [0, -3],
      [
        paler(side, -10, 214, -half * 0.2),
        ...flank(look, [34, 150], half, shade(back, -0.25), shade(back, -0.1)),
        ...(look.has('wavy')
          ? [
              line(
                [40, 54, 68, 82, 96, 110, 124, 138, 152]
                  .map((x) => `M${x} ${-half - 2}q-6 6 1 10q6 4 0 9`)
                  .join(''),
                shade(back, -0.55),
                3.4,
              ),
            ]
          : []),
      ],
    ),
    finOf(
      shade(back, 0.05),
      look.has('slim')
        ? [
            [152, 2],
            [128, 10],
            [130, 1],
          ]
        : [
            [150, 0],
            [112, 10],
            [84, 12, 'c'],
            [116, 0],
          ],
    ),
    gill(160, -half * 0.5, half * 0.55, back),
    ...faceOf([184, -3], 5, [207, 3], [15, 4], back),
  ]
}

/** Trevallies: a steep forehead, a deep chest and a forked whip of a tail */
export function trevally(
  look: Look,
  [back = '#567', side = '#dde', fin = '#789']: string[],
): Mark[] {
  return [
    tailFin('sickle', 16, 42, 46, fin),
    finOf(fin, [
      [24, -8],
      [70, -36],
      [94, -70, 'c'],
      [102, -44],
      [112, -38],
    ]),
    finOf(fin, [
      [24, 8],
      [64, 30],
      [82, 60, 'c'],
      [92, 42],
      [102, 34],
    ]),
    solid(
      curve([
        [6, -4],
        [40, -18],
        [88, -40],
        [130, -50],
        [164, -38],
        [182, -12],
        [184, 6],
        [168, 22],
        [130, 36],
        [88, 34],
        [40, 17],
        [6, 4],
      ]),
      back,
      [0, -4],
      [
        paler(side, 0, 190, -4),
        ...flank(look, [40, 140], 42, shade(back, -0.4), fin),
        line('M6 0H60', shade(back, -0.35), 4),
      ],
    ),
    finOf(fin, [
      [140, 2],
      [104, 16],
      [72, 30, 'c'],
      [98, 6],
    ]),
    gill(146, -24, 20, back),
    ...faceOf([163, -11], 6.4, [184, 8], [18, 2], back),
  ]
}

/** Marlin, sailfish and swordfish, with a spear for a nose */
export function billfish(
  look: Look,
  [back = '#567', side = '#dde', fin = '#789']: string[],
): Mark[] {
  const sail = look.has('sail')
  const broad = look.has('broad')
  return [
    tailFin('sickle', 14, 40, 50, fin),
    solid(
      sail
        ? curve([
            [56, -16],
            [60, -62],
            [88, -92],
            [128, -88],
            [160, -60],
            [176, -14],
          ])
        : broad
          ? curve([
              [146, -18],
              [134, -44],
              [122, -62, 'c'],
              [154, -50],
              [174, -18],
            ])
          : curve([
              [70, -16],
              [84, -26],
              [130, -32],
              [146, -58, 'c'],
              [166, -42],
              [178, -14],
            ]),
      fin,
      [-1, -3],
      sail
        ? [
            line(
              'M76 -16L72 -74M94 -16L96 -90M112 -16L118 -90M130 -16L140 -80M148 -16L158 -62',
              shade(fin, -0.25),
              2,
            ),
            ...[78, 100, 122, 142].map((x) => dot(x, -48, 3, shade(fin, -0.35))),
          ]
        : [],
    ),
    finOf(fin, [
      [62, 12],
      [56, 34, 'c'],
      [88, 16],
    ]),
    ...(broad ? [] : [line('M150 18Q140 40 122 50', fin, 3.4)]),
    solid(
      limb(
        broad
          ? [
              [190, -2, 16],
              [226, -3, 9],
              [296, -4, 7],
              [314, -4, 2],
            ]
          : [
              [190, -3, 13],
              [236, -6, 6],
              [292, -9, 1.5],
            ],
      ),
      back,
      [0, -2],
    ),
    solid(
      curve([
        [4, -4],
        [50, -14],
        [112, -22],
        [164, -23],
        [196, -12],
        [212, -3],
        [204, 5],
        [170, 17],
        [112, 20],
        [50, 12],
        [4, 4],
      ]),
      back,
      [0, -3],
      [paler(side, 0, 218, 2), ...flank(look, [40, 160], 22, shade(back, 0.35), fin)],
    ),
    finOf(fin, [
      [166, 8],
      [140, 22],
      [116, 32, 'c'],
      [142, 10],
    ]),
    gill(176, -12, 12, back),
    ...faceOf([194, -4], broad ? 7 : 5.4, [212, 4], [18, 3], back),
  ]
}

/** Mahi-mahi: a forehead like a wall, and one fin from there to the tail */
export function mahi(look: Look, [back = '#567', side = '#dde', fin = '#789']: string[]): Mark[] {
  return [
    tailFin('sickle', 14, 44, 42, side),
    solid(
      curve([
        [16, -8],
        [50, -28],
        [100, -46],
        [148, -62],
        [176, -56],
        [188, -30],
      ]),
      fin,
      [-1, -3],
      [
        line(
          'M50 -10L44 -30M74 -10L66 -40M98 -12L90 -48M122 -14L116 -56M146 -16L144 -64M166 -20L168 -62',
          shade(fin, -0.25),
          2,
        ),
      ],
    ),
    fill('M26 6L40 22L104 30L112 16Z', side),
    solid(
      curve([
        [6, -4],
        [52, -15],
        [110, -28],
        [156, -42],
        [184, -38],
        [198, -18],
        [200, 4],
        [190, 15],
        [156, 22],
        [108, 20],
        [52, 12],
        [6, 4],
      ]),
      back,
      [0, -3],
      [paler(side, 0, 206, -4), ...flank(look, [30, 168], 28, fin, fin)],
    ),
    finOf(fin, [
      [164, 6],
      [138, 18],
      [136, 4],
    ]),
    gill(170, -24, 16, back),
    ...faceOf([186, -8], 5.6, [200, 6], [16, 3], back),
  ]
}

/** A red gurnard: an armoured head, wings for fins, and feelers it walks on */
export function gurnard(
  _look: Look,
  [back = '#567', side = '#dde', fin = '#789']: string[],
): Mark[] {
  return [
    tailFin('fork', 16, 30, 24, back),
    ridge([92, -22], [132, -27], 26, back, true),
    ridge([30, -9], [88, -20], 13, back),
    fill('M34 8L44 22L96 27L104 16Z', shade(side, -0.1)),
    line('M150 18Q156 34 166 42M144 20Q146 36 154 46M138 20Q136 36 142 48', back, 3.6),
    solid(
      curve([
        [10, -5],
        [60, -14],
        [118, -27],
        [150, -33],
        [172, -26],
        [202, -2],
        [204, 8, 'c'],
        [180, 13],
        [140, 22],
        [100, 20],
        [50, 11],
        [10, 5],
      ]),
      back,
      [0, -3],
      [paler(side, 0, 210, 4)],
    ),
    solid(
      curve([
        [146, 4],
        [128, 0],
        [88, 22],
        [76, 46],
        [104, 50],
        [134, 34],
      ]),
      fin,
      [-1, -3],
      [line('M140 8L84 42M142 10L102 48M138 6L88 26', '#3f9fc8', 3)],
    ),
    line('M158 -28Q148 -4 158 14', shade(back, -0.3), 3),
    ...faceOf([170, -17], 6.4, [203, 7], [20, 3], back),
  ]
}

/** A lumpfish: a ball with knobs on, and a sucker to hold on to rocks */
export function lumpfish(
  _look: Look,
  [back = '#567', side = '#dde', fin = '#789']: string[],
): Mark[] {
  let knobs = ''
  for (const [y, from, to] of [
    [-32, 52, 128],
    [-10, 34, 122],
    [14, 36, 116],
    [36, 62, 110],
  ] as const)
    for (let x = from; x <= to; x += 15) knobs += `M${x} ${y}h.1`
  return [
    tailFin('fan', 18, 28, 24, fin),
    finOf(
      fin,
      [
        [30, -22],
        [28, -50],
        [52, -52],
        [62, -36],
      ],
      'M38 -26L34 -44M48 -30L46 -46',
    ),
    finOf(
      fin,
      [
        [34, 24],
        [32, 50],
        [54, 52],
        [66, 38],
      ],
      'M42 28L39 44M52 32L50 47',
    ),
    dot(112, 46, 17, shade(side, -0.25), 8),
    solid(
      curve([
        [10, -10],
        [32, -36],
        [70, -62],
        [88, -68],
        [116, -54],
        [146, -30],
        [156, -4],
        [148, 22],
        [118, 46],
        [78, 50],
        [36, 32],
        [10, 12],
      ]),
      back,
      [-1, -5],
      [patch4(side), line(knobs, shade(back, -0.28), 6)],
    ),
    finOf(
      fin,
      [
        [116, 4],
        [90, 2],
        [82, 26],
        [104, 32],
      ],
      'M110 10L90 10M110 14L90 24',
    ),
    ...faceOf([133, -15], 6.6, [155, 8], [18, 4], back),
  ]
}
const patch4 = (colour: string): Mark => fill('M0 18Q80 24 170 12V70H0Z', colour)

/** A coelacanth, whose fins are on stalks, as they were 400 million years ago */
export function coelacanth(
  look: Look,
  [back = '#567', side = '#dde', fin = '#789']: string[],
): Mark[] {
  const stalk = (x: number, y: number, tx: number, ty: number): Mark[] => {
    const [dx, dy] = [tx - x, ty - y]
    const long = Math.hypot(dx, dy)
    const [nx, ny] = [(-dy / long) * 13, (dx / long) * 13]
    return [
      finOf(fin, [
        [x + dx * 0.45, y + dy * 0.45],
        [x + dx * 0.9 + nx, y + dy * 0.9 + ny],
        [tx + dx * 0.25, ty + dy * 0.25],
        [x + dx * 0.9 - nx, y + dy * 0.9 - ny],
      ]),
      solid(
        limb([
          [x, y, 17],
          [x + dx * 0.5, y + dy * 0.5, 13],
          [tx, ty, 7],
        ]),
        back,
        [-1, -2],
      ),
    ]
  }
  return [
    finOf(
      fin,
      [
        [44, -22],
        [14, -42],
        [-16, -32],
        [-26, -8],
        [-40, 0],
        [-26, 8],
        [-16, 32],
        [14, 42],
        [44, 22],
      ],
      'M30 -14L2 -34M20 -12L-12 -26M20 12L-12 26M30 14L2 34',
    ),
    ridge([116, -32], [152, -34], 30, fin, true),
    ...stalk(84, -24, 68, -50),
    ...stalk(82, 24, 62, 50),
    ...stalk(124, 28, 108, 58),
    solid(
      curve([
        [-24, 0],
        [10, -18],
        [60, -30],
        [112, -39],
        [158, -35],
        [188, -18],
        [198, 4],
        [186, 18],
        [152, 32],
        [104, 34],
        [56, 27],
        [10, 17],
      ]),
      back,
      [0, -4],
      [
        fill('M-30 14Q90 20 210 12V60H-30Z', shade(back, 0.16)),
        ...flank(
          { ...look, has: (word) => word === 'scales' },
          [0, 146],
          36,
          shade(back, -0.3),
          fin,
        ),
        fill(
          [
            'M30 -12h12v8h-12z',
            'M58 -22h12v9h-12z',
            'M64 4h13v9h-13z',
            'M92 -28h12v8h-12z',
            'M98 -6h14v10h-14z',
            'M124 10h12v9h-12z',
            'M130 -24h12v9h-12z',
            'M34 8h10v7h-10z',
          ].join(''),
          side === fin ? fin : shade(side, 0.45),
        ),
      ],
    ),
    ...stalk(146, 10, 118, 26),
    gill(158, -27, 26, back),
    ...faceOf([176, -12], 7, [197, 7], [24, 7], back),
  ]
}

/** An elephant-snout fish, which feels for food in the mud with its chin */
export function elephantfish(
  _look: Look,
  [back = '#567', side = '#dde', fin = '#789']: string[],
): Mark[] {
  return [
    tailFin('fork', 20, 30, 30, fin),
    finOf(fin, [
      [36, -12],
      [46, -42, 'c'],
      [64, -34],
      [104, -26],
    ]),
    finOf(fin, [
      [36, 12],
      [46, 42, 'c'],
      [64, 34],
      [104, 24],
    ]),
    solid(
      curve([
        [8, -4],
        [40, -11],
        [88, -28],
        [134, -31],
        [164, -22],
        [188, -2],
        [210, 22],
        [220, 42],
        [210, 46],
        [194, 30],
        [170, 18],
        [134, 27],
        [88, 26],
        [40, 10],
        [8, 4],
      ]),
      back,
      [0, -3],
      [paler(side, 0, 190, 6)],
    ),
    finOf(fin, [
      [142, 2],
      [116, 14],
      [116, 0],
    ]),
    gill(150, -18, 18, back),
    dot(168, -9, 4, GLINT),
    dot(168.5, -9, 2.5, INK),
    line('M218 38l-9 5', shade(back, -0.45), 2.4),
  ]
}

/** A lungfish: a long soft body, with threads where its fins should be */
export const lungfish = (
  _look: Look,
  [back = '#567', side = '#dde', dark = '#345']: string[],
): Mark[] => [
  solid(
    curve([
      [-30, 0, 'c'],
      [10, -20],
      [70, -32],
      [110, -24],
      [110, 22],
      [60, 28],
      [8, 16],
    ]),
    dark,
    [0, -2],
  ),
  line('M164 12Q140 34 112 30Q98 28 90 38M88 14Q72 34 52 34', dark, 5),
  solid(
    curve([
      [-22, 0],
      [30, -12],
      [88, -22],
      [150, -24],
      [192, -17],
      [214, -2],
      [206, 11],
      [168, 18],
      [110, 21],
      [50, 13],
    ]),
    back,
    [0, -3],
    [
      paler(side, -30, 220, 8),
      ...[20, 44, 66, 92, 118, 142, 160].map((x, i) => dot(x, i % 2 ? -10 : -2, 6, dark, 4.5)),
    ],
  ),
  line('M212 3Q196 9 184 6', shade(back, -0.45), 2.6),
  dot(194, -7, 3.6, GLINT),
  dot(194.4, -7, 2.3, INK),
]

/** A garfish: a green needle */
export const garfish = (
  _look: Look,
  [back = '#567', side = '#dde', fin = '#789']: string[],
): Mark[] => [
  tailFin('fork', 10, 24, 20, fin),
  finOf(fin, [
    [26, -5],
    [40, -22, 'c'],
    [66, -8],
  ]),
  finOf(fin, [
    [26, 5],
    [40, 22, 'c'],
    [66, 8],
  ]),
  solid(
    limb([
      [188, -2, 11],
      [230, -5, 5],
      [272, -8, 1.4],
    ]),
    back,
    [0, -1],
  ),
  line('M196 4L262 -3', shade(back, -0.25), 2.6),
  solid(
    curve([
      [2, -3],
      [60, -9],
      [130, -12],
      [182, -10],
      [206, -2],
      [184, 8],
      [130, 11],
      [60, 8],
      [2, 3],
    ]),
    back,
    [0, -2],
    [paler(side, 0, 210, 0)],
  ),
  finOf(fin, [
    [166, 2],
    [146, 10],
    [148, 1],
  ]),
  gill(174, -7, 7, back),
  dot(187, -3, 4.6, GLINT),
  dot(187.5, -3, 2.8, INK),
]

/** Angelfish, and the Moorish idol with its long banner */
export function angelfish(
  look: Look,
  [back = '#567', side = '#dde', fin = '#789', dark = '#223']: string[],
): Mark[] {
  const banner = look.has('banner')
  const bands: Mark[] = banner
    ? [line('M44 -80Q40 0 46 80', dark, 15), line('M112 -80Q106 0 110 80', dark, 30)]
    : [
        line(
          [-46, -33, -20, -7, 6, 19, 32, 45]
            .map((y) => `M10 ${y * 0.5}Q70 ${y * 1.25} 128 ${y * 0.9}`)
            .join(''),
          side,
          5,
        ),
        line('M128 -60Q114 0 124 60', dark, 15),
      ]
  return [
    tailFin('fan', 22, 26, 24, banner ? dark : back),
    banner
      ? solid(
          curve([
            [36, -24],
            [60, -60],
            [50, -100],
            [6, -134, 'c'],
            [66, -112],
            [92, -70],
            [120, -48],
          ]),
          back,
          [-1, -2],
        )
      : finOf(fin, [
          [18, -24],
          [14, -56, 'c'],
          [60, -68],
          [110, -54],
          [120, -36],
        ]),
    banner
      ? finOf(dark, [
          [30, 24],
          [28, 74, 'c'],
          [66, 72],
          [108, 42],
        ])
      : finOf(fin, [
          [18, 24],
          [14, 56, 'c'],
          [60, 66],
          [104, 50],
          [114, 36],
        ]),
    solid(
      banner
        ? curve([
            [16, -12],
            [40, -46],
            [82, -62],
            [118, -48],
            [138, -22],
            [162, -6],
            [170, 4],
            [160, 9],
            [136, 18],
            [114, 46],
            [78, 58],
            [38, 42],
            [16, 13],
          ])
        : curve([
            [14, -14],
            [40, -46],
            [84, -58],
            [124, -46],
            [150, -18],
            [160, 2],
            [148, 18],
            [122, 42],
            [84, 54],
            [40, 42],
            [14, 15],
          ]),
      banner ? side : back,
      [-1, -4],
      [
        ...(banner ? [patchOf(back, [18, -60], [100, -70], [96, 70], [18, 60], [64, 0])] : []),
        ...bands,
        ...(banner ? [line('M156 -11L144 -8', '#e8862c', 7)] : []),
      ],
    ),
    finOf(banner ? back : fin, [
      [108, 2],
      [86, 10],
      [88, 24],
      [104, 18],
    ]),
    ...faceOf([banner ? 128 : 136, -15], 5.6, [banner ? 169 : 158, 6], [10, 1], back),
  ]
}
const patchOf = (colour: string, ...points: Spot[]): Mark => fill(curve(points), colour)

/** Tangs, or surgeonfish, with a blade folded into the base of the tail */
export function tang(
  _look: Look,
  [back = '#567', side = '#dde', fin = '#789', face = '#223']: string[],
): Mark[] {
  return [
    tailFin('sickle', 20, 26, 34, side),
    finOf(
      fin,
      [
        [22, -12],
        [26, -44],
        [80, -62],
        [130, -48],
        [140, -28],
      ],
      'M40 -30L36 -46M60 -36L56 -54M80 -40L78 -58M100 -40L102 -56',
    ),
    finOf(
      '#f4f4f2',
      [
        [22, 12],
        [26, 42],
        [80, 58],
        [120, 42],
        [130, 26],
      ],
      'M40 28L36 42M60 34L56 50M80 38L78 54',
    ),
    solid(
      curve([
        [12, -7],
        [40, -34],
        [86, -50],
        [128, -42],
        [154, -16],
        [164, 6],
        [152, 18],
        [124, 38],
        [84, 46],
        [40, 32],
        [12, 8],
      ]),
      back,
      [-1, -4],
      [
        patchOf(side, [20, 10], [90, 0], [140, 10], [120, 60], [40, 60]),
        patchOf(face, [136, -50], [124, -20], [130, 10], [146, 40], [180, 20], [170, -30]),
        line('M166 10Q150 20 142 12', '#f4f4f2', 6),
        line('M14 0H34', fin, 7),
      ],
    ),
    finOf(fin, [
      [120, -2],
      [98, -6],
      [90, 14],
      [108, 18],
    ]),
    dot(146, -15, 5.4, GLINT),
    dot(146.5, -15, 3.3, INK),
    line('M163 7l-8 2', GLINT, 2.4),
  ]
}

/** Triggerfish: a third of it is face, and its eyes are nearly on its back */
export function triggerfish(
  look: Look,
  [back = '#567', side = '#dde', fin = '#789', mark = '#223']: string[],
): Mark[] {
  const clown = look.has('clown')
  return [
    tailFin('fan', 20, 28, 22, fin),
    finOf(
      fin,
      [
        [28, -18],
        [34, -54, 'c'],
        [60, -52],
        [82, -34],
      ],
      'M44 -24L42 -46M58 -28L58 -48',
    ),
    finOf(
      fin,
      [
        [28, 18],
        [34, 52, 'c'],
        [60, 50],
        [80, 36],
      ],
      'M44 24L42 44M58 28L58 46',
    ),
    fill('M88 -36L82 -60L92 -56L96 -50L106 -48L116 -38Z', shade(back, -0.2)),
    solid(
      curve([
        [12, -9],
        [40, -28],
        [86, -45],
        [116, -38],
        [150, -14],
        [170, 4],
        [162, 14],
        [132, 26],
        [92, 46],
        [44, 28],
        [12, 10],
      ]),
      back,
      [-1, -4],
      clown
        ? [
            line(
              'M36 20h.1M56 12h.1M58 32h.1M78 20h.1M82 40h.1M102 10h.1M104 30h.1M124 18h.1',
              side,
              15,
            ),
            patchOf(mark, [56, -60], [104, -60], [104, -32], [60, -30]),
            patchOf(fin, [146, -14], [182, -14], [182, 24], [148, 18]),
          ]
        : [
            patchOf(side, [0, 12], [84, 6], [136, 4], [180, 4], [170, 50], [20, 60]),
            line('M118 -40Q124 -10 116 12', mark, 15),
            line('M34 24L56 -8M50 32L72 -4M66 38L88 0', mark, 6),
            line('M168 6Q140 6 118 16', fin, 5),
          ],
    ),
    finOf(clown ? side : fin, [
      [112, -2],
      [98, -10],
      [90, 4],
      [104, 8],
    ]),
    dot(122, -24, 5.4, GLINT),
    dot(122.5, -24, 3.3, INK),
    line('M170 4l-9 2', shade(back, -0.5), 2.6),
  ]
}

/** Wrasse and parrotfish: one long fin on the back, thick lips, and paddling with their arms */
export function wrasse(look: Look, [back = '#567', side = '#dde', fin = '#789']: string[]): Mark[] {
  const hump = look.has('hump')
  const beak = look.has('beak')
  const half = hump ? 44 : beak ? 36 : 30
  return [
    tailFin('fan', 18, 30, half * 0.7 + 3, fin),
    ridge([30, -half * 0.5], [140, -half * 0.84], 17, fin, !beak && !hump),
    fill(`M32 ${half * 0.4}L40 ${half + 8}L90 ${half + 11}L100 ${half * 0.7}Z`, fin),
    finOf(fin, [
      [118, half * 0.8],
      [104, half + 18, 'c'],
      [134, half * 0.7],
    ]),
    solid(
      hump
        ? curve([
            [10, -14],
            [48, -34],
            [96, -44],
            [124, -50],
            [148, -62],
            [170, -50],
            [172, -24],
            [186, -4],
            [184, 10],
            [162, 24],
            [118, 40],
            [72, 42],
            [34, 26],
            [10, 15],
          ])
        : curve([
            [10, -12],
            [48, -half * 0.8],
            [98, -half],
            [142, -half * 0.84],
            [172, -half * 0.36],
            [186, 1],
            [178, 10],
            [142, half * 0.7],
            [98, half * 0.94],
            [48, half * 0.72],
            [10, 12],
          ]),
      back,
      [-1, -4],
      [
        paler(side, 0, 192, 2),
        ...flank(look, [20, 142], half, shade(back, -0.35), fin),
        ...(hump || beak ? [line('M172 -8Q154 -14 142 -6M170 2Q154 4 144 12', fin, 3)] : []),
      ],
    ),
    solid(
      curve([
        [136, 0],
        [112, -6],
        [100, 10],
        [116, 20],
        [134, 12],
      ]),
      shade(fin, 0.1),
      [-1, -2],
      [line('M132 4L108 4M132 8L112 14', shade(fin, -0.2), 1.6)],
    ),
    gill(146, -half * 0.5, half * 0.5, back),
    ...faceOf([161, -half * 0.28], 5.4, [185, 3], [beak ? 7 : 13, 2], back),
    beak
      ? solid(
          curve([
            [178, -5],
            [190, -3],
            [189, 8],
            [178, 9],
          ]),
          '#f1ead6',
          [-1, -1],
          [line('M178 2h14', shade(back, -0.4), 1.8)],
        )
      : line('M186 -1l-7 1M185 6l-7 0', shade(side, 0.3), 3.6),
  ]
}

/** A lionfish: all stripes, spines and streamers, and every spine is a sting */
export function lionfish(
  _look: Look,
  [back = '#567', side = '#dde', fin = '#789']: string[],
): Mark[] {
  const spine = (x: number, y: number, tx: number, ty: number, wide = 8): Mark[] => [
    fill(
      limb([
        [x, y, wide],
        [(x + tx) / 2, (y + ty) / 2, wide * 0.9],
        [tx, ty, 2],
      ]),
      fin,
    ),
    line(
      `M${x + (tx - x) * 0.3} ${y + (ty - y) * 0.3}L${x + (tx - x) * 0.4} ${y + (ty - y) * 0.4}M${x + (tx - x) * 0.6} ${y + (ty - y) * 0.6}L${x + (tx - x) * 0.7} ${y + (ty - y) * 0.7}`,
      side,
      wide * 0.75,
    ),
  ]
  const spread = (points: number[][]): Mark[] =>
    points.flatMap(([x = 0, y = 0, tx = 0, ty = 0]) => spine(x, y, tx, ty))
  return [
    finOf(
      shade(fin, 0.25),
      [
        [28, 0],
        [0, -26],
        [-24, -22],
        [-30, 0],
        [-24, 22],
        [0, 26],
      ],
      'M16 -4L-20 -16M14 0H-26M16 4L-20 16',
    ),
    ...spread([
      [66, -20, 42, -74],
      [80, -24, 62, -90],
      [94, -26, 84, -100],
      [108, -28, 106, -102],
      [120, -26, 126, -96],
      [132, -24, 146, -84],
    ]),
    finOf(shade(fin, 0.25), [
      [30, -10],
      [18, -42],
      [44, -48],
      [66, -20],
    ]),
    finOf(shade(fin, 0.25), [
      [32, 10],
      [22, 40],
      [48, 46],
      [68, 18],
    ]),
    ...spread([
      [122, 20, 104, 66],
      [130, 20, 120, 72],
    ]),
    solid(
      curve([
        [14, -9],
        [50, -22],
        [100, -31],
        [142, -26],
        [170, -10],
        [182, 5],
        [172, 14],
        [140, 24],
        [98, 26],
        [50, 19],
        [14, 10],
      ]),
      side,
      [-1, -3],
      [
        line(
          'M28 -40V40M44 -40Q50 0 42 40M62 -40Q70 0 60 40M82 -40Q90 0 80 40M104 -40Q112 0 102 40M126 -40Q134 0 124 40M150 -40Q152 0 142 30M168 -30L160 20',
          back,
          8.5,
        ),
        line(
          'M36 -40V40M53 -40Q59 0 51 40M72 -40Q80 0 70 40M93 -40Q101 0 91 40M115 -40Q123 0 113 40',
          fin,
          2.6,
        ),
      ],
    ),
    ...spread([
      [122, 4, 62, -18],
      [122, 6, 48, 4],
      [122, 8, 46, 28],
      [122, 10, 56, 50],
      [122, 12, 76, 66],
    ]),
    line('M154 -24L160 -44M176 12L182 26M168 14L170 28', fin, 4),
    ...faceOf([156, -8], 6, [181, 7], [18, 4], back),
  ]
}
