import { earAt, eyeAt, hair, headAt, hoofed, solid } from './limbs.ts'
import type { Look } from './look.ts'
import { horns } from './mammals.ts'
import { curve, dot, fill, limb, line, type Mark, shade } from './pen.ts'

/** Antelopes and gazelles, from a suni to an eland */
export function antelope(
  look: Look,
  [coat = '#b8703a', pale = '#f0d9b8', dark = '#332211']: string[],
): Mark[] {
  const small = look.has('small')
  const sturdy = look.has('sturdy')
  // Hartebeest and their like stand higher at the shoulder, and have a long face
  const slope = look.has('slope') ? 18 : 0
  const under = shade(coat, -0.28)
  const long = small ? 104 : sturdy ? 156 : 136
  const deep = small ? 46 : sturdy ? 68 : 52
  const leg = (small ? 68 : sturdy ? 84 : 92) * look.size('leg', 1)
  const neck = look.size('neck', 1)
  const back = -leg - deep
  const bones: [number, number] = [deep * 0.72, small ? 8 : sturdy ? 13 : 10]
  const sock = look.has('socks') ? dark : undefined
  const on: Mark[] = [
    fill(
      curve([
        [8, -leg - 8],
        [long * 0.5, -leg - 12],
        [long, -leg - 12],
        [long, -leg + 16],
        [0, -leg + 16],
      ]),
      pale,
    ),
  ]
  if (look.has('side'))
    on.push(line(`M0 ${-leg - 12}Q${long * 0.5} ${-leg - 22} ${long + 8} ${-leg - 22}`, dark, 10))
  if (look.has('stripes'))
    for (let x = 14; x < long - 8; x += 15)
      on.push(line(`M${x} ${back - 4 + slope}q5 ${deep * 0.4} -1 ${deep * 0.78}`, pale, 2.6))
  if (look.has('rump')) on.push(line(`M4 ${back + 6}q-9 22 2 42`, pale, 7))

  const [nx, ny] = [long + 4 + neck * 24, back + 12 - neck * 50]
  const size = small ? 0.74 : sturdy ? 1 : 0.84
  const face = slope ? 1.3 : small ? 0.86 : 1
  const at = (x: number) => (x > 14 ? 14 + (x - 14) * face : x)
  const big = look.has('big-ears')
  const ear = (x: number, y: number, colour: string, inside: string) =>
    earAt([x, y], [x - (big ? 25 : 24), y - (big ? 30 : 16)], big ? 21 : 13, colour, inside)
  const head: Mark[] = [
    ear(1, -13, under, shade(pale, -0.25)),
    ...horns(look.kind('horns'), dark),
    solid(
      curve([
        [-17, -6],
        [-7, -19],
        [12, -20],
        [at(32), -9],
        [at(53), 5],
        [at(59), 14],
        [at(53), 22],
        [at(38), 21],
        [16, 17],
        [-6, 15],
      ]),
      coat,
      [-2, -4],
      [
        fill(
          curve([
            [at(40), 2],
            [at(66), 2],
            [at(66), 30],
            [at(28), 28],
            [at(36), 14],
          ]),
          pale,
        ),
        ...(look.has('mask')
          ? [
              fill(
                limb([
                  [8, -20, 10],
                  [16, -4, 11],
                  [at(24), 16, 8],
                ]),
                dark,
              ),
              fill(
                limb([
                  [at(30), -12, 12],
                  [at(44), 0, 13],
                ]),
                dark,
              ),
            ]
          : []),
        dot(at(58), 11, 6, dark, 5),
      ],
    ),
    line(`M${at(53)} 18q-8 1 -12 -1`, dark, 1.8),
    ear(-7, -10, coat, shade(pale, -0.06)),
    ...(look.has('mask') ? [dot(16, -6, 5.6, pale)] : []),
    ...eyeAt(16, -6, small ? 5 : 4.2),
  ]
  return [
    solid(
      limb([
        [6, back + 12 + slope, 11],
        [-9, back + 24 + slope, 10],
        [-12, back + (small ? 32 : 44) + slope, 7],
      ]),
      coat,
      [-1, -1],
    ),
    ...(small ? [] : [line(`M-12 ${back + 46 + slope}l-2 10`, dark, 6)]),
    ...hoofed(28, back + deep * 0.62 + slope * 0.6, bones, true, under, dark, sock),
    ...hoofed(long - 20, back + deep * 0.62, bones, false, under, dark, sock),
    // The neck goes on before the body, so that the shoulder's one smooth line
    solid(
      limb([
        [long - 16, back + deep * 0.46, deep * 0.86],
        [long + 6 + neck * 4, back + deep * 0.16 - neck * 12, deep * 0.5 + 6],
        [nx - 1, ny + 2, (sturdy ? 32 : 24) * size],
      ]),
      coat,
      [-2, -4],
    ),
    ...(look.has('dewlap')
      ? [
          solid(
            curve([
              [nx + 2, ny + 14],
              [nx + 2, ny + 42],
              [long + 20, back + deep * 0.72],
              [long - 4, back + deep * 0.6],
              [long + 4, back + 4],
            ]),
            coat,
          ),
        ]
      : []),
    solid(
      curve([
        [-7, back + 24 + slope],
        [12, back + 3 + slope],
        [long * 0.46, back + 6 + slope * 0.55],
        [long * 0.84, back - 2],
        [long + 7, back + 14],
        [long + 7, back + deep * 0.62],
        [long * 0.78, back + deep * 1.02],
        [long * 0.4, back + deep * 0.92 + slope * 0.1],
        [8, back + deep * 0.86 + slope * 0.5],
      ]),
      coat,
      [-3, -8],
      on,
    ),
    ...hoofed(10, back + deep * 0.6 + slope * 0.6, bones, true, coat, dark, sock),
    ...hoofed(long - 6, back + deep * 0.6, bones, false, coat, dark, sock),
    headAt(nx, ny, size, head),
  ]
}

/** Cattle, which are long, deep and square */
export function cow(
  look: Look,
  [coat = '#995533', pale = '#d9a78f', dark = '#3a2c28']: string[],
): Mark[] {
  const under = shade(coat, -0.28)
  const bones: [number, number] = [52, 17]
  const top = -102
  const shaggy = look.has('shaggy')
  /** Long hair, hanging along a line */
  const fringe = (along: [number, number][], long: number) =>
    shaggy ? [hair(along, -long, 3, shade(coat, -0.12), 6)] : []
  return [
    line('M4 -136Q-16 -120 -13 -66', under, 7),
    line('M-13 -66l-1 16', dark, 10),
    ...hoofed(40, top, bones, true, under, dark),
    ...hoofed(146, top, bones, false, under, dark),
    solid(
      limb([
        [160, -112, 66],
        [184, -122, 54],
        [200, -130, 44],
      ]),
      coat,
      [-3, -7],
    ),
    ...(look.has('hump')
      ? [
          solid(
            curve([
              [112, -130],
              [130, -158],
              [150, -171],
              [166, -164],
              [184, -130],
              [150, -110],
            ]),
            coat,
            [-3, -6],
          ),
        ]
      : []),
    solid(
      curve([
        [-4, -126],
        [8, -148],
        [84, -142],
        [150, -150],
        [180, -138],
        [188, -98],
        [166, -66],
        [92, -58],
        [30, -66],
        [2, -88],
      ]),
      coat,
      [-3, -10],
    ),
    ...fringe(
      [
        [6, -92],
        [50, -78],
        [100, -72],
        [176, -86],
      ],
      34,
    ),
    ...hoofed(20, top, bones, true, coat, dark),
    ...hoofed(162, top, bones, false, coat, dark),
    headAt(202, -136, 1, [
      earAt([0, -12], [-26, -14], 17, under, shade(pale, -0.25)),
      ...horns(look.kind('horns'), dark),
      solid(
        curve([
          [-18, -8],
          [-6, -25],
          [16, -23],
          [34, -6],
          [51, 14],
          [56, 28],
          [46, 38],
          [30, 35],
          [10, 24],
          [-12, 16],
        ]),
        coat,
        [-3, -5],
        [
          fill(
            curve([
              [34, 16],
              [56, 4],
              [72, 30],
              [44, 50],
              [24, 38],
            ]),
            pale,
          ),
        ],
      ),
      earAt([-5, -9], [-32, -4], 18, coat, pale),
      dot(50, 22, 3, dark, 4),
      line('M47 34q-8 0 -13 -5', dark, 2),
      ...eyeAt(18, -5, 4.4),
      ...fringe(
        [
          [-12, -20],
          [4, -26],
          [22, -21],
        ],
        19,
      ),
    ]),
  ]
}

/** A wildebeest: all shoulder, with a long dark face, a beard and a mane */
export function wildebeest(
  look: Look,
  [coat = '#6d6c74', pale = '#b9a88e', dark = '#26232a']: string[],
): Mark[] {
  const under = shade(coat, -0.28)
  const bones: [number, number] = [42, 11]
  const kind = look.kind('horns')
  return [
    line('M6 -116Q-12 -104 -12 -58', under, 6),
    line('M-12 -66l-2 30', dark, 10),
    ...hoofed(32, -88, bones, true, under, dark),
    ...hoofed(128, -94, bones, false, under, dark),
    solid(
      limb([
        [134, -112, 62],
        [160, -128, 46],
        [176, -140, 34],
      ]),
      coat,
      [-3, -6],
    ),
    // The beard hangs the length of its neck
    hair(
      [
        [150, -74],
        [184, -108],
      ],
      -24,
      2,
      pale,
      6,
    ),
    solid(
      curve([
        [-5, -98],
        [8, -122],
        [62, -128],
        [120, -152],
        [150, -144],
        [160, -108],
        [134, -74],
        [72, -70],
        [14, -76],
      ]),
      coat,
      [-3, -9],
      [
        line(
          'M88 -142q8 30 0 58M104 -148q9 32 0 62M120 -154q9 34 0 66M136 -152q8 34 0 64',
          dark,
          4,
        ),
      ],
    ),
    ...hoofed(12, -86, bones, true, coat, dark),
    ...hoofed(140, -94, bones, false, coat, dark),
    hair(
      [
        [104, -144],
        [134, -148],
        [172, -156],
      ],
      13,
      9,
      dark,
      6,
    ),
    headAt(178, -142, 1, [
      earAt([-2, -10], [-28, -6], 13, under, dark),
      ...horns(kind || 'bull', dark),
      solid(
        curve([
          [-16, -8],
          [-4, -23],
          [14, -20],
          [30, 4],
          [44, 32],
          [46, 46],
          [36, 54],
          [22, 46],
          [6, 24],
          [-10, 14],
        ]),
        coat,
        [-3, -3],
        [
          fill(
            curve([
              [2, -30],
              [24, -18],
              [60, 40],
              [30, 66],
              [18, 40],
              [24, 14],
            ]),
            dark,
          ),
        ],
      ),
      ...eyeAt(12, -4, 4),
      dot(40, 42, 2.4, shade(dark, 0.35), 3),
    ]),
  ]
}

/** A sheep. `smooth` ones have hair instead of wool, as most do where it's hot */
export function sheep(
  look: Look,
  [coat = '#eee6d6', pale = '#dccdb8', dark = '#3a3230']: string[],
): Mark[] {
  const smooth = look.has('smooth')
  const face = look.has('dark-face') ? dark : pale
  const legs = look.has('dark-face') ? dark : shade(pale, -0.12)
  const bones: [number, number] = [34, 11]
  const top = -62
  const wool = (cx: number, cy: number, rx: number, ry: number, many: number): [number, number][] =>
    Array.from({ length: many * 2 }, (_, i) => {
      const angle = (i / many) * Math.PI
      const out = i % 2 ? 0.9 : 1.04
      return [cx + Math.cos(angle) * rx * out, cy + Math.sin(angle) * ry * out]
    })
  const curl = (x: number, y: number) =>
    line(`M${x} ${y}q5 -9 11 -2q3 7 -4 7`, shade(coat, -0.16), 3)
  const trunk = smooth
    ? curve([
        [-5, -84],
        [8, -108],
        [62, -106],
        [112, -110],
        [132, -96],
        [130, -68],
        [108, -50],
        [56, -44],
        [12, -52],
      ])
    : curve(wool(64, -80, 78, 41, 14))
  return [
    // A thick tail on the smooth ones, which is where they keep their fat
    smooth
      ? solid(
          limb([
            [4, -94, 20],
            [-10, -76, 22],
            [-10, -52, 10],
          ]),
          coat,
        )
      : solid(curve(wool(-8, -72, 11, 17, 5)), coat),
    ...hoofed(28, top, bones, true, shade(legs, -0.24), dark),
    ...hoofed(98, top, bones, false, shade(legs, -0.24), dark),
    solid(
      limb([
        [108, -92, 40],
        [126, -108, 34],
        [136, -120, 28],
      ]),
      coat,
      [-2, -5],
    ),
    ...(smooth ? [] : hoofed(12, top, bones, true, legs, dark)),
    ...(smooth ? [] : hoofed(112, top, bones, false, legs, dark)),
    solid(
      trunk,
      coat,
      [-3, -8],
      smooth
        ? []
        : [
            [12, -92],
            [40, -102],
            [68, -96],
            [96, -102],
            [26, -72],
            [54, -76],
            [84, -74],
            [110, -80],
          ].map(([x = 0, y = 0]) => curl(x, y)),
    ),
    ...(smooth ? hoofed(12, top - 10, bones, true, coat, dark) : []),
    ...(smooth ? hoofed(116, top - 10, bones, false, coat, dark) : []),
    headAt(142, -122, 0.92, [
      earAt([-2, -6], [-28, 2], 13, shade(face, -0.24), shade(face, -0.1)),
      ...horns(look.kind('horns'), '#8d7a62'),
      solid(
        curve([
          [-16, -4],
          [-6, -20],
          [14, -20],
          [32, -5],
          [44, 12],
          [45, 23],
          [34, 28],
          [16, 21],
          [-8, 16],
        ]),
        face,
        [-2, -4],
      ),
      ...(smooth ? [] : [solid(curve(wool(-3, -17, 19, 12, 6)), coat)]),
      dot(41, 16, 3, shade(dark, -0.3), 2.4),
      line('M38 25q-7 0 -11 -3', shade(dark, -0.3), 1.8),
      earAt([-8, -4], [-36, 8], 14, face, shade(face, 0.18)),
      ...eyeAt(15, -5, 4.2),
    ]),
  ]
}

/** A goat, with a beard and its tail up */
export function goat(
  look: Look,
  [coat = '#999988', pale = '#dddddd', dark = '#444433']: string[],
): Mark[] {
  const under = shade(coat, -0.28)
  const bones: [number, number] = [40, 11]
  return [
    solid(
      limb([
        [6, -108, 14],
        [-8, -120, 12],
        [-12, -134, 5],
      ]),
      coat,
      [-1, -1],
    ),
    ...hoofed(30, -76, bones, true, under, dark),
    ...hoofed(108, -76, bones, false, under, dark),
    solid(
      limb([
        [112, -90, 48],
        [132, -114, 34],
        [146, -136, 27],
      ]),
      coat,
      [-2, -5],
    ),
    solid(
      curve([
        [-5, -92],
        [8, -114],
        [62, -110],
        [110, -116],
        [132, -102],
        [134, -74],
        [112, -52],
        [60, -46],
        [14, -56],
      ]),
      coat,
      [-3, -8],
      [
        fill(
          curve([
            [14, -60],
            [64, -60],
            [126, -68],
            [126, -40],
            [14, -40],
          ]),
          pale,
        ),
      ],
    ),
    ...hoofed(12, -76, bones, true, coat, dark),
    ...hoofed(122, -78, bones, false, coat, dark),
    headAt(148, -138, 0.92, [
      earAt([0, -8], [-28, 0], 13, under, shade(pale, -0.25)),
      ...horns(look.kind('horns') || 'back', dark),
      ...(look.has('beard') ? [line('M20 18q3 14 -3 27M26 20q3 11 0 20', pale, 6)] : []),
      solid(
        curve([
          [-17, -6],
          [-6, -21],
          [14, -20],
          [32, -4],
          [48, 12],
          [50, 21],
          [40, 26],
          [20, 21],
          [-8, 15],
        ]),
        coat,
        [-2, -4],
        [
          fill(
            curve([
              [30, 8],
              [60, 2],
              [60, 34],
              [16, 32],
            ]),
            pale,
          ),
        ],
      ),
      dot(47, 15, 3, dark, 2.6),
      line('M44 22q-8 0 -13 -3', dark, 1.8),
      earAt([-6, -7], [-35, 5], 14, coat, pale),
      ...eyeAt(16, -6, 4.2),
    ]),
  ]
}

/** Pigs and hogs: a wedge with a flat nose on the end */
export function pig(
  look: Look,
  [coat = '#7d6a5e', pale = '#b0948a', dark = '#3a2c26']: string[],
): Mark[] {
  const under = shade(coat, -0.28)
  const hoof = shade(coat, -0.6)
  const bones: [number, number] = [46, 13]
  const up = look.has('cocked')
  const spine: [number, number][] = [
    [16, -106],
    [62, -116],
    [108, -130],
    [142, -128],
  ]
  return [
    line(up ? 'M4 -100Q-10 -120 -6 -150' : 'M4 -100Q-16 -96 -12 -62', under, 5),
    line(up ? 'M-6 -150l2 -12' : 'M-12 -62l1 12', dark, 8),
    ...hoofed(34, -62, bones, true, under, hoof),
    ...hoofed(118, -66, bones, false, under, hoof),
    ...(look.has('mane') ? [hair(spine, 20, 16, dark, 6)] : []),
    ...(look.has('bristle') ? [hair(spine, 11, 5, dark, 5)] : []),
    solid(
      curve([
        [-6, -78],
        [6, -104],
        [54, -116],
        [110, -130],
        [150, -122],
        [164, -84],
        [140, -48],
        [72, -38],
        [14, -48],
      ]),
      coat,
      [-3, -10],
    ),
    ...hoofed(14, -62, bones, true, coat, hoof),
    ...hoofed(134, -66, bones, false, coat, hoof),
    headAt(158, -98, 1, [
      earAt([-2, -24], [-10, -50], 20, under, shade(pale, -0.3)),
      solid(
        curve([
          [-30, -18],
          [-8, -31],
          [14, -24],
          [40, -2],
          [66, 14],
          [74, 24],
          [68, 38],
          [40, 38],
          [8, 36],
          [-20, 24],
        ]),
        coat,
        [-3, -7],
      ),
      // The nose
      solid(
        curve([
          [66, 10],
          [76, 11],
          [81, 24],
          [76, 38],
          [66, 38],
          [62, 24],
        ]),
        pale,
        [-1, -1],
      ),
      dot(75, 20, 1.8, dark, 2.8),
      dot(75, 29, 1.8, dark, 2.8),
      line('M64 35Q48 30 34 31', dark, 2),
      ...(look.has('warts')
        ? [
            solid(
              limb([
                [20, 8, 11],
                [13, 19, 7],
              ]),
              coat,
              [-1, -1],
            ),
            solid(
              limb([
                [42, 8, 9],
                [39, 0, 5],
              ]),
              coat,
              [-1, -1],
            ),
          ]
        : []),
      ...(look.has('tusk')
        ? [line(look.has('warts') ? 'M50 32q14 2 12 -22' : 'M53 32q9 0 8 -13', '#f6eedb', 5)]
        : []),
      earAt([-12, -22], [-23, -50], 22, coat, pale),
      ...eyeAt(14, -8, 3.8),
    ]),
  ]
}
