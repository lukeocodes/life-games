import { earAt, eyeAt, GLINT, INK, solid } from './limbs.ts'
import type { Look } from './look.ts'
import { curve, dot, fill, limb, line, type Mark, shade } from './pen.ts'

/** Mammals that were drawn as somebody else's: baboons, bushbabies, ground squirrels and fruit bats */

type Draw = (look: Look, colours: string[]) => Mark[]

/** A baboon, on all fours: a dog's nose, a big cape of hair, and a tail that looks broken */
const baboon: Draw = (_look, [coat = '#7d7453', pale = '#9a916c', face = '#3a3230']) => {
  const far = shade(coat, -0.28)
  const leg = (joints: [number, number, number][], colour: string): Mark[] => {
    const [x] = joints[joints.length - 1] ?? [0]
    return [
      solid(limb(joints), colour, [-2, -2]),
      solid(
        limb([
          [x - 2, -5, 11],
          [x + 14, -4, 9],
        ]),
        face,
        [-1, -1],
      ),
    ]
  }
  return [
    solid(
      limb([
        [14, -88, 12],
        [-8, -106, 10],
        [-22, -98, 9],
        [-30, -60, 7],
        [-32, -36, 8],
      ]),
      coat,
      [-1, -2],
    ),
    ...leg(
      [
        [44, -70, 32],
        [56, -38, 17],
        [48, -6, 11],
      ],
      far,
    ),
    ...leg(
      [
        [112, -72, 28],
        [122, -40, 16],
        [120, -6, 12],
      ],
      far,
    ),
    solid(
      curve([
        [8, -70],
        [14, -92],
        [46, -100],
        [84, -108],
        [118, -118],
        [136, -98],
        [128, -66],
        [96, -50],
        [46, -50],
        [16, -54],
      ]),
      coat,
      [-3, -7],
      [
        fill(
          curve([
            [40, -52],
            [90, -60],
            [118, -56],
            [90, -36],
            [40, -40],
          ]),
          pale,
        ),
      ],
    ),
    ...leg(
      [
        [26, -72, 42],
        [20, -40, 20],
        [22, -6, 12],
      ],
      coat,
    ),
    fill(
      curve([
        [2, -84],
        [12, -90],
        [16, -76],
        [8, -66],
        [0, -72],
      ]),
      '#c98a86',
    ),
    ...leg(
      [
        [108, -76, 32],
        [100, -40, 17],
        [100, -6, 13],
      ],
      coat,
    ),
    solid(
      curve([
        [78, -104],
        [96, -124],
        [124, -138],
        [146, -128],
        [146, -98],
        [134, -76, 'c'],
        [124, -82],
        [116, -66, 'c'],
        [106, -76],
        [94, -64, 'c'],
        [90, -82],
      ]),
      shade(coat, 0.1),
      [-2, -4],
      [line('M100 -112l-4 20M114 -122l-2 34M130 -124l2 32', shade(coat, -0.15), 3)],
    ),
    earAt([126, -118], [118, -130], 14, face, shade(face, 0.2), true),
    solid(
      curve([
        [122, -118],
        [130, -138],
        [150, -142],
        [164, -130],
        [160, -106],
        [142, -96],
        [126, -102],
      ]),
      coat,
      [-2, -3],
      [line('M140 -92Q126 -104 130 -122', pale, 12)],
    ),
    solid(
      curve([
        [146, -126],
        [160, -130],
        [170, -118],
        [194, -106],
        [196, -94],
        [180, -90],
        [156, -96],
        [146, -108],
      ]),
      face,
      [-1, -3],
      [line('M166 -112L188 -100', shade(face, 0.22), 3)],
    ),
    line('M194 -96Q178 -94 168 -100', INK, 2),
    dot(195, -103, 3, INK),
    line('M148 -130Q156 -134 164 -127', shade(coat, -0.35), 5),
    dot(158, -122, 3.4, '#c9812f'),
    dot(158.5, -122, 2, INK),
  ]
}

/** A bushbaby, sitting on a branch: all eyes and ears */
const bushbaby: Draw = (look, [coat = '#9a8f86', pale = '#d6cdc2', eye = '#b5762a']) => {
  const big = look.has('thick-tail')
  const under = shade(coat, -0.28)
  const hand = (x: number, y: number) =>
    line(`M${x} ${y}l-3 9M${x + 5} ${y}l0 10M${x + 10} ${y - 1}l3 9`, pale, 4.4)
  return [
    solid(
      limb([
        [18, -22, 11],
        [-8, -14, big ? 20 : 12],
        [-34, -34, big ? 28 : 15],
        [-36, -68, big ? 28 : 18],
        [-22, -94, big ? 16 : 20],
        [-16, -106, 6],
      ]),
      big ? coat : shade(coat, -0.2),
      [-2, -3],
    ),
    line('M-30 7Q40 1 122 6', '#6d4a34', 11),
    line('M100 5l16 -16', '#6d4a34', 6),
    solid(
      limb([
        [62, -50, 15],
        [80, -30, 10],
        [82, -6, 8],
      ]),
      under,
      [-1, -1],
    ),
    solid(
      curve([
        [8, -10],
        [6, -38],
        [22, -64],
        [46, -76],
        [66, -66],
        [70, -42],
        [60, -18],
        [40, -6],
      ]),
      coat,
      [-2, -5],
      [
        fill(
          curve([
            [46, -80],
            [80, -64],
            [76, -10],
            [48, -4],
            [52, -40],
          ]),
          pale,
        ),
      ],
    ),
    solid(
      limb([
        [24, -24, 32],
        [52, -30, 20],
        [40, -6, 11],
        [54, -5, 8],
      ]),
      coat,
      [-2, -3],
    ),
    solid(
      limb([
        [56, -56, 16],
        [66, -32, 11],
        [74, -6, 9],
      ]),
      coat,
      [-1, -2],
    ),
    hand(50, -4),
    hand(71, -4),
    earAt([46, -102], [26, -134], 25, under, shade(pale, -0.2), true),
    earAt([74, -106], [88, -140], 25, coat, '#d9a79a', true),
    solid(
      curve([
        [36, -86],
        [42, -108],
        [62, -116],
        [84, -110],
        [94, -94],
        [98, -82],
        [84, -72],
        [60, -68],
        [42, -74],
      ]),
      coat,
      [-2, -4],
      [
        fill(
          curve([
            [72, -112],
            [80, -112],
            [84, -88],
            [102, -84],
            [90, -66],
            [66, -66],
            [74, -84],
          ]),
          pale,
        ),
      ],
    ),
    ...[62, 86].flatMap((x) => [
      dot(x, -93, 11.5, shade(coat, -0.5)),
      dot(x, -93, 9.6, eye),
      dot(x + 1, -93, 5.4, INK),
      dot(x + 3.6, -96.6, 2, GLINT),
    ]),
    dot(96, -82, 3, INK, 2.4),
    line('M92 -76Q86 -73 80 -75', shade(coat, -0.4), 1.8),
  ]
}

/** A ground squirrel, up on its back legs to look for hawks */
const groundSquirrel: Draw = (look, [coat = '#a98656', dark = '#8a6a40']) => {
  const pale = shade(coat, 0.68)
  return [
    solid(
      limb([
        [16, -12, 9],
        [-14, -5, 13],
        [-46, -7, 17],
        [-74, -16, 13],
        [-88, -24, 4],
      ]),
      dark,
      [-1, -3],
      [line('M10 -10Q-40 -4 -84 -20', shade(coat, 0.3), 4)],
    ),
    line('M28 -4h20', shade(dark, -0.25), 8),
    solid(
      limb([
        [46, -78, 11],
        [60, -66, 7],
        [64, -58, 6],
      ]),
      dark,
      [-1, -1],
    ),
    solid(
      curve([
        [6, -18],
        [10, -44],
        [20, -74],
        [30, -96],
        [50, -98],
        [56, -78],
        [56, -46],
        [50, -18],
        [36, -4],
        [16, -4],
      ]),
      coat,
      [-2, -4],
      [
        fill(
          curve([
            [46, -102],
            [64, -84],
            [64, -30],
            [44, -4],
            [40, -44],
            [44, -78],
          ]),
          pale,
        ),
        ...(look.has('stripe') ? [line('M34 -90Q20 -56 20 -18', '#fff8ea', 6)] : []),
      ],
    ),
    solid(
      limb([
        [20, -22, 29],
        [36, -14, 18],
        [34, -5, 9],
      ]),
      coat,
      [-2, -3],
    ),
    line('M30 -4h23', dark, 8),
    solid(
      limb([
        [40, -80, 13],
        [50, -62, 8],
        [62, -62, 6],
      ]),
      coat,
      [-1, -2],
    ),
    dot(33, -119, 5, dark, 6),
    solid(
      curve([
        [24, -100],
        [26, -116],
        [42, -126],
        [60, -122],
        [76, -108],
        [76, -101],
        [60, -94],
        [40, -90],
      ]),
      coat,
      [-1, -3],
      [fill('M36 -92Q60 -104 84 -102V-84H36Z', pale)],
    ),
    dot(38, -117, 5.4, shade(coat, -0.2), 6.4),
    dot(56, -112, 7, pale, 6),
    ...eyeAt(57, -112, 4.4),
    dot(77, -105, 3, INK),
    line('M73 -99Q66 -97 62 -99', shade(coat, -0.45), 1.8),
  ]
}

/** A fruit bat: a fox's face, a golden ruff, and wings a metre across */
const fruitBat: Draw = (_look, [coat = '#b08a50', pale = '#d0b070', dark = '#443333']) => {
  const wing = (s: number): Mark =>
    solid(
      curve([
        [s * 10, -74],
        [s * 40, -104, 'c'],
        [s * 74, -116],
        [s * 126, -98],
        [s * 138, -60, 'c'],
        [s * 112, -66],
        [s * 98, -34, 'c'],
        [s * 74, -50],
        [s * 56, -20, 'c'],
        [s * 36, -38],
        [s * 14, -22],
      ]),
      dark,
      [-2, -3],
      [
        line(
          `M${s * 40} -104Q${s * 88} -104 ${s * 138} -60M${s * 40} -104Q${s * 80} -80 ${s * 98} -34M${s * 40} -104Q${s * 56} -64 ${s * 56} -20M${s * 10} -66L${s * 40} -104`,
          shade(dark, 0.3),
          3.4,
        ),
      ],
    )
  return [
    wing(-1),
    wing(1),
    line('M-6 -22l-3 12M6 -22l3 12', INK, 4),
    solid(
      curve([
        [0, -92],
        [18, -80],
        [19, -46],
        [9, -20],
        [-9, -20],
        [-19, -46],
        [-18, -80],
      ]),
      coat,
      [-2, -3],
      [
        fill(
          curve([
            [-24, -94],
            [24, -94],
            [22, -70],
            [0, -60],
            [-22, -70],
          ]),
          pale,
        ),
      ],
    ),
    dot(-12, -110, 5.4, shade(coat, -0.45), 8),
    dot(12, -110, 5.4, shade(coat, -0.45), 8),
    solid(
      curve([
        [-13, -98],
        [-9, -112],
        [0, -116],
        [9, -112],
        [13, -98],
        [6, -84],
        [0, -78],
        [-6, -84],
      ]),
      shade(coat, -0.35),
      [-1, -2],
      [line('M0 -112V-80', shade(coat, -0.15), 6)],
    ),
    dot(-6.4, -99, 3.6, '#c9692a'),
    dot(6.4, -99, 3.6, '#c9692a'),
    dot(-6, -99, 2, INK),
    dot(6.8, -99, 2, INK),
    dot(0, -81, 3, INK, 2.2),
  ]
}

export const CLIMBERS: Record<string, Draw> = {
  baboon,
  bushbaby,
  'ground-squirrel': groundSquirrel,
  'fruit-bat': fruitBat,
}
