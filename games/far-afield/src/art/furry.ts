import { earAt, eyeAt, GLINT, hair, headAt, INK, pawed, solid } from './limbs.ts'
import type { Look } from './look.ts'
import { curve, dice, dot, fill, type Joint, limb, line, type Mark, shade } from './pen.ts'

/** The pale underside of a body that hangs to `low` */
const belly = (from: number, to: number, low: number, colour: string): Mark =>
  fill(
    curve([
      [from, low - 9],
      [(from + to) / 2, low - 11],
      [to, low - 13],
      [to, low + 16],
      [from, low + 16],
    ]),
    colour,
  )
/** Dark rings along a tail, in the colour of its markings */
const ringsOn = (joints: Joint[], colour: string): Mark => {
  let d = ''
  for (let i = 0; i < joints.length - 1; i++) {
    const [[ax, ay, aw], [bx, by, bw]] = [joints[i] as Joint, joints[i + 1] as Joint]
    const long = Math.hypot(bx - ax, by - ay) || 1
    const [nx, ny] = [-(by - ay) / long, (bx - ax) / long]
    for (const t of i ? [0.1, 0.6] : [0.6]) {
      const [x, y, w] = [ax + (bx - ax) * t, ay + (by - ay) * t, aw + (bw - aw) * t]
      d += `M${x + nx * w} ${y + ny * w}L${x - nx * w} ${y - ny * w}`
    }
  }
  return line(d, colour, 7)
}
const whiskers = (x: number, y: number, colour: string): Mark =>
  line(`M${x} ${y}l17 -3M${x} ${y + 3}l16 4`, colour, 1)

/** Small cats. The big ones are drawn by hand. */
export function cat(
  look: Look,
  [coat = '#998877', pale = '#e6d6bd', dark = '#3a2f28']: string[],
): Mark[] {
  const under = shade(coat, -0.28)
  const leg = 58 * look.size('leg', 1)
  const tail = look.size('tail', 1)
  const ears = 19 * look.size('ears', 1)
  const back = -leg - 40
  const bones: [number, number] = [32, 13]
  const reach: Joint[] = [
    [8, back + 12, 15],
    [-22 * tail, back + 20, 13],
    [-44 * tail, back + 20 + 30 * tail, 13],
    [-66 * tail, back + 16 + 36 * tail, 11],
  ]
  const ear = (x: number, colour: string, inside: string): Mark[] => {
    const tip: [number, number] = [x - 4, -17 - ears]
    return [
      earAt([x, -17], tip, 19 + ears * 0.16, colour, inside),
      ...(look.has('tufts') ? [line(`M${tip[0]} ${tip[1] + 3}l-3 -15`, dark, 3.4)] : []),
    ]
  }
  return [
    solid(
      limb(reach),
      coat,
      [-1, -2],
      [
        ...(look.has('rings') ? [ringsOn(reach, dark)] : []),
        ...(look.has('tip') ? [dot(-68 * tail, back + 16 + 36 * tail, 11, dark)] : []),
      ],
    ),
    pawed(28, back + 24, bones, true, under),
    pawed(92, back + 24, bones, false, under),
    solid(
      limb([
        [98, back + 20, 38],
        [112, back + 4, 30],
        [122, back - 8, 27],
      ]),
      coat,
      [-2, -4],
    ),
    solid(
      curve([
        [-3, back + 18],
        [12, back + 1],
        [52, back + 4],
        [94, back - 2],
        [115, back + 12],
        [110, back + 32],
        [88, back + 42],
        [48, back + 37],
        [10, back + 38],
      ]),
      coat,
      [-3, -6],
      [belly(14, 100, -leg, pale)],
    ),
    pawed(12, back + 24, [36, 13], true, coat),
    pawed(106, back + 24, bones, false, coat),
    headAt(128, back - 14, 1, [
      ...ear(10, under, shade(pale, -0.25)),
      solid(
        curve([
          [-23, 2],
          [-19, -17],
          [0, -26],
          [18, -19],
          [26, -6],
          [34, 2],
          [33, 11],
          [18, 20],
          [-6, 19],
        ]),
        coat,
        [-2, -4],
        [
          fill(
            curve([
              [16, 4],
              [40, -2],
              [42, 20],
              [14, 28],
              [6, 16],
            ]),
            pale,
          ),
        ],
      ),
      ...ear(-8, coat, shade(pale, -0.06)),
      dot(15, -6, 6, '#c9b04a', 5.6),
      dot(16, -6, 3, INK, 5),
      dot(17, -8, 1.3, GLINT),
      dot(33, 2, 3.6, dark, 3),
      line('M32 6q-2 6 -10 5', dark, 1.8),
      whiskers(28, 9, shade(pale, -0.25)),
    ]),
  ]
}

/** Dogs, wolves, jackals and foxes that aren't the red one */
export function dog(
  look: Look,
  [coat = '#cc9955', pale = '#eeddbb', dark = '#3a2e28']: string[],
): Mark[] {
  const under = shade(coat, -0.28)
  const leg = 66 * look.size('leg', 1)
  const tail = look.size('tail', 1)
  const nose = 34 * look.size('snout', 1)
  const back = -leg - 46
  const bones: [number, number] = [34, 12]
  const sock = look.has('socks') ? dark : undefined
  const bushy = look.has('bushy')
  const reach: Joint[] = bushy
    ? [
        [8, back + 12, 14],
        [-24 * tail, back + 30, 24],
        [-52 * tail, back + 54, 24],
        [-72 * tail, back + 70, 6],
      ]
    : [
        [8, back + 10, 15],
        [-20 * tail, back + 2, 12],
        [-38 * tail, back - 18, 11],
        [-42 * tail, back - 36, 6],
      ]
  const [, , third, end] = reach as [Joint, Joint, Joint, Joint]
  const ear = (x: number, colour: string, inside: string): Mark => {
    if (look.has('floppy'))
      return solid(
        curve([
          [x - 6, -20],
          [x + 7, -20],
          [x + 3, -2],
          [x - 6, 11],
          [x - 15, 4],
          [x - 14, -12],
        ]),
        colour === coat ? shade(coat, -0.16) : colour,
      )
    if (look.has('round-ears')) return earAt([x, -16], [x - 7, -50], 30, colour, inside, true)
    if (look.has('big-ears')) return earAt([x, -16], [x - 8, -62], 27, colour, inside)
    return earAt([x, -16], [x - 5, -45], 19, colour, inside)
  }
  return [
    solid(
      limb(reach),
      coat,
      [-1, -2],
      [
        ...(look.has('tip')
          ? [
              fill(
                limb([
                  [(third[0] + end[0]) / 2, (third[1] + end[1]) / 2, 26],
                  [end[0] - 6, end[1] + (bushy ? 5 : -5), 26],
                ]),
                pale,
              ),
            ]
          : []),
      ],
    ),
    pawed(30, back + 27, bones, true, under, sock),
    pawed(98, back + 27, bones, false, under, sock),
    solid(
      limb([
        [104, back + 22, 44],
        [121, back + 2, 34],
        [133, back - 14, 28],
      ]),
      coat,
      [-2, -4],
      look.has('bib') ? [line(`M148 ${back - 8}Q138 ${back + 16} 126 ${back + 34}`, pale, 15)] : [],
    ),
    solid(
      curve([
        [-4, back + 20],
        [10, back + 1],
        [56, back + 4],
        [102, back - 3],
        [124, back + 14],
        [121, back + 36],
        [98, back + 49],
        [54, back + 39],
        [10, back + 40],
      ]),
      coat,
      [-3, -7],
      [
        belly(16, 110, -leg, pale),
        ...(look.has('saddle')
          ? [
              fill(
                curve([
                  [-10, back + 12],
                  [10, back - 10],
                  [116, back - 12],
                  [126, back + 10],
                  [96, back + 20],
                  [50, back + 22],
                  [12, back + 20],
                ]),
                dark,
              ),
            ]
          : []),
      ],
    ),
    pawed(12, back + 26, [38, 12], true, coat, sock),
    pawed(112, back + 27, bones, false, coat, sock),
    headAt(136, back - 18, 0.96, [
      ear(9, under, shade(pale, -0.25)),
      solid(
        curve([
          [-22, 0],
          [-17, -16],
          [0, -24],
          [16, -18],
          [25, -7],
          [22 + nose, -1],
          [25 + nose, 7],
          [20 + nose, 15],
          [26, 18],
          [4, 19],
          [-14, 14],
        ]),
        coat,
        [-2, -4],
        [
          fill(
            curve([
              [24, 4],
              [32 + nose, 2],
              [32 + nose, 24],
              [-4, 26],
              [6, 12],
            ]),
            pale,
          ),
          ...(look.has('mask')
            ? [
                fill(
                  limb([
                    [6, -8, 10],
                    [18, -5, 17],
                    [24 + nose, 4, 15],
                  ]),
                  dark,
                ),
              ]
            : []),
        ],
      ),
      dot(23 + nose, 1, 5, INK, 4.2),
      line(`M${20 + nose} 11q-9 3 -18 0`, dark, 1.9),
      ear(-8, coat, shade(pale, -0.06)),
      ...(look.has('mask') ? [dot(14, -6, 5.6, pale)] : []),
      ...eyeAt(14, -6, 4.2),
    ]),
  ]
}

/** Hyenas and the aardwolf: high at the shoulder and low behind */
export function hyena(
  look: Look,
  [coat = '#a88a66', pale = '#c9b08c', dark = '#443333']: string[],
): Mark[] {
  const under = shade(coat, -0.28)
  const slim = look.has('slim')
  const bones: [number, number] = [slim ? 36 : 44, slim ? 12 : 15]
  const spine: [number, number][] = [
    [22, -116],
    [62, -128],
    [108, -142],
    [138, -162],
  ]
  return [
    solid(
      limb([
        [4, -98, 14],
        [-12, -84, 17],
        [-18, -52, 7],
      ]),
      look.has('mane') ? dark : coat,
      [-1, -2],
      look.has('mane') ? [] : [dot(-18, -50, 14, dark, 17)],
    ),
    pawed(30, -72, bones, true, under, shade(dark, 0.1)),
    pawed(106, -84, bones, false, under, shade(dark, 0.1)),
    ...(look.has('mane') ? [hair(spine, 19, 11, dark, 6)] : []),
    solid(
      limb([
        [106, -104, 62],
        [128, -126, 46],
        [146, -144, 38],
      ]),
      coat,
      [-3, -6],
    ),
    solid(
      curve([
        [-4, -86],
        [6, -108],
        [52, -122],
        [102, -140],
        [130, -126],
        [132, -94],
        [106, -72],
        [58, -66],
        [12, -66],
      ]),
      coat,
      [-3, -8],
      [
        fill(
          curve([
            [16, -74],
            [60, -76],
            [120, -86],
            [120, -56],
            [16, -56],
          ]),
          pale,
        ),
      ],
    ),
    pawed(12, -74, [bones[0] + 4, bones[1]], true, coat, dark),
    pawed(120, -88, bones, false, coat, dark),
    headAt(150, -150, slim ? 0.84 : 1, [
      earAt([9, -18], [6, -46], 26, under, shade(pale, -0.25), !slim),
      solid(
        curve([
          [-24, 0],
          [-18, -18],
          [0, -26],
          [18, -19],
          [34, -6],
          [54, 2],
          [56, 13],
          [44, 22],
          [20, 22],
          [-8, 20],
        ]),
        coat,
        [-2, -5],
        [
          fill(
            curve([
              [34, -14],
              [66, -4],
              [66, 30],
              [26, 30],
              [30, 10],
            ]),
            dark,
          ),
        ],
      ),
      dot(54, 3, 5, INK, 4.4),
      line('M50 15q-10 2 -18 -2', shade(dark, 0.35), 2),
      earAt([-9, -18], [-14, -46], 27, coat, shade(pale, -0.1), !slim),
      ...eyeAt(17, -6, 4.2),
    ]),
  ]
}

/** What makes each long, low hunter itself */
const SLINKY = {
  weasel: { long: 128, leg: 22, deep: 34, arch: 12, neck: 20, ear: 11, nose: 15, tail: 13 },
  mongoose: { long: 116, leg: 30, deep: 36, arch: 9, neck: 10, ear: 9, nose: 25, tail: 17 },
  genet: { long: 116, leg: 38, deep: 34, arch: 6, neck: 14, ear: 19, nose: 23, tail: 15 },
}
/** Weasels and otters, mongooses, and genets and civets */
export function slinky(
  look: Look,
  [coat = '#775544', pale = '#e6d2b0', dark = '#33261f']: string[],
): Mark[] {
  const kind = SLINKY[look.shape as keyof typeof SLINKY] ?? SLINKY.weasel
  const under = shade(coat, -0.28)
  const long = kind.long * look.size('long', 1)
  const leg = kind.leg * look.size('leg', 1)
  const deep = kind.deep * look.size('fat', 1)
  const tail = look.size('tail', 1) * 84
  const mid = -leg - deep * 0.5
  const wide = kind.tail * (look.has('thick') ? 1.7 : 1) * (look.has('bushy') ? 1.5 : 1)
  const bushy = look.has('bushy')
  const reach: Joint[] = [
    [8, mid - 2, look.has('thick') ? deep * 0.85 : wide * 0.9],
    [-tail * 0.34, mid + 5, wide],
    [-tail * 0.7, mid + 12, bushy ? wide * 1.15 : wide * 0.72],
    [-tail, mid + 8, bushy ? wide * 0.5 : wide * 0.34],
  ]
  const bones: [number, number] = [deep * 0.74, 9 + deep * 0.1]
  const [nx, ny] = [long + 24, mid - 10 - kind.neck]
  const spine: Joint[] = [
    [4, mid, deep * 0.9],
    [long * 0.3, mid - kind.arch, deep * 1.06],
    [long * 0.66, mid - 2, deep * 0.96],
    [long, mid - 5, deep * 0.92],
    [long + 14, mid - 6 - kind.neck * 0.6, deep * 0.76],
    [nx, ny + 1, 25],
  ]
  const on: Mark[] = [
    line(
      `M14 ${mid + deep * 0.5}Q${long * 0.5} ${mid + deep * 0.28} ${long - 6} ${mid + deep * 0.5}`,
      pale,
      deep * 0.34,
    ),
  ]
  if (look.has('bib'))
    on.push(
      line(
        `M${nx + 12} ${ny + 14}Q${long + 24} ${mid + 2} ${long + 8} ${mid + deep * 0.5}`,
        pale,
        19,
      ),
    )
  if (look.has('bands'))
    for (let x = 10; x < long * 0.8; x += 10)
      on.push(line(`M${x} ${mid - deep * 0.8}q3 ${deep * 0.5} 0 ${deep * 0.95}`, dark, 3.6))
  if (look.has('spots')) {
    const roll = dice(23)
    for (let j = 0; j < 4; j++)
      for (let x = 2 + (j % 2) * 6; x < long + 12; x += 12.5)
        on.push(
          dot(
            x + roll() * 3,
            mid -
              deep * 0.42 +
              j * deep * 0.24 +
              roll() * 2 -
              (x < long * 0.6 ? kind.arch * 0.6 : 0),
            3.5,
            dark,
            2.7,
          ),
        )
  }
  if (look.has('cape'))
    on.push(
      line(
        `M-4 ${mid - deep * 0.34}Q${long * 0.3} ${mid - kind.arch - deep * 0.6} ${long * 0.66} ${mid - deep * 0.42}T${nx} ${ny - 12}`,
        pale,
        deep * 0.42,
      ),
    )
  const nose = kind.nose
  const ear = (x: number, colour: string, inside: string) =>
    earAt([x, -13], [x - 3, -13 - kind.ear], 15, colour, inside, look.shape !== 'genet')
  return [
    solid(
      limb(reach),
      coat,
      [-1, -2],
      [
        ...(look.has('rings') ? [ringsOn(reach, dark)] : []),
        ...(look.has('tip') ? [dot(-tail, mid + 8, tail * 0.26, dark, 14)] : []),
      ],
    ),
    pawed(28, mid, bones, true, under),
    pawed(long - 12, mid, bones, false, under),
    solid(limb(spine), coat, [-2, -5], on),
    pawed(10, mid, [bones[0] * 1.12, bones[1]], true, coat),
    pawed(long + 2, mid, bones, false, coat),
    headAt(nx + 3, ny - 2, 1, [
      ear(6, under, shade(pale, -0.25)),
      solid(
        curve([
          [-18, 2],
          [-13, -13],
          [2, -18],
          [16, -12],
          [20 + nose * 0.5, -3],
          [19 + nose, 3],
          [18 + nose, 9],
          [12 + nose * 0.6, 14],
          [-8, 15],
        ]),
        coat,
        [-2, -3],
        [
          fill(
            curve([
              [10, 6],
              [26 + nose, 1],
              [26 + nose, 22],
              [-10, 24],
            ]),
            pale,
          ),
          ...(look.has('mask')
            ? [
                fill(
                  limb([
                    [0, -6, 8],
                    [12, -4, 12],
                    [18 + nose * 0.5, 4, 8],
                  ]),
                  dark,
                ),
              ]
            : []),
          ...(look.has('cape') ? [line('M-20 -12Q0 -20 14 -13', pale, 7)] : []),
        ],
      ),
      ear(-7, coat, shade(pale, -0.1)),
      dot(18 + nose, 4, 3.6, INK, 3),
      line(`M${15 + nose} 10q-6 2 -11 0`, dark, 1.6),
      ...(look.has('mask') ? [dot(11, -4, 4.6, pale)] : []),
      ...eyeAt(11, -4, 3.6),
      whiskers(12 + nose, 7, shade(pale, -0.25)),
    ]),
  ]
}

/** Mice, rats, voles and dormice */
export function mouse(
  look: Look,
  [coat = '#aa7744', pale = '#f2e6d2', skin = '#d59a92']: string[],
): Mark[] {
  const under = shade(coat, -0.28)
  const vole = look.has('vole')
  const tail = look.size('tail', vole ? 0.5 : 1)
  const r = (vole ? 9 : 15) * look.size('ears', 1)
  const foot = (x: number, long: number, colour: string) => line(`M${x} -4h${long}`, colour, 7)
  const nose: [number, number] = vole ? [117, -26] : [126, -23]
  const end: [number, number] = [-96 * tail, -12 - 20 * tail]
  return [
    look.has('bushy')
      ? solid(
          limb([
            [8, -20, 9],
            [-28 * tail, -14, 19],
            [-62 * tail, -24, 22],
            [-84 * tail, -44, 9],
          ]),
          coat,
        )
      : fill(
          limb([
            [8, -18, 8],
            [-32 * tail, -6, 5.5],
            [-66 * tail, -6, 4],
            [...end, 2],
          ]),
          skin,
        ),
    foot(38, 14, shade(skin, -0.25)),
    foot(92, 10, shade(skin, -0.25)),
    ...(look.has('no-ears') ? [] : [dot(vole ? 92 : 94, vole ? -50 : -55, r * 0.9, under, r)]),
    solid(
      curve(
        vole
          ? [
              [-3, -22],
              [8, -50],
              [38, -65],
              [74, -61],
              [102, -50],
              [116, -33],
              [115, -19],
              [98, -9],
              [54, -3],
              [12, -5],
            ]
          : [
              [-3, -20],
              [7, -46],
              [36, -61],
              [68, -56],
              [94, -50],
              [113, -36],
              [125, -24],
              [117, -15],
              [95, -9],
              [54, -3],
              [12, -5],
            ],
      ),
      coat,
      [-2, -6],
      [
        fill(
          curve([
            [20, -11],
            [64, -15],
            [100, -20],
            [132, -22],
            [126, 6],
            [20, 6],
          ]),
          pale,
        ),
      ],
    ),
    line('M46 -34Q56 -18 42 -7', under, 3),
    foot(26, 17, skin),
    foot(82, 11, skin),
    ...(look.has('no-ears')
      ? []
      : [
          solid(
            dotPath(vole ? 83 : 81, vole ? -51 : -56, r, r * 1.1),
            coat,
            [-1, -1],
            [dot(vole ? 84 : 82, vole ? -50 : -55, r * 0.66, skin, r * 0.74)],
          ),
        ]),
    ...(look.has('teeth') ? [line('M116 -17l5 8M111 -14l4 8', '#f3e3b0', 4)] : []),
    ...eyeAt(vole ? 100 : 101, vole ? -38 : -37, look.has('teeth') ? 2.2 : 4.6),
    dot(...nose, 3.6, shade(skin, -0.2), 3),
    whiskers(nose[0] - 9, -21, shade(coat, -0.4)),
  ]
}
const dotPath = (x: number, y: number, rx: number, ry: number) =>
  `M${x - rx} ${y}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0z`

/** Shrews, all nose. An elephant shrew is one on long legs. */
export function shrew(
  look: Look,
  [coat = '#665544', pale = '#c9c0ae', skin = '#c99088']: string[],
): Mark[] {
  const under = shade(coat, -0.28)
  const tall = look.has('long-legs')
  const up = tall ? 22 : 0
  const y = (n: number) => n - up
  const hind = (x: number, colour: string, foot: string): Mark[] => [
    ...(tall
      ? [
          solid(
            limb([
              [x, y(-22), 34],
              [x - 15, -20, 9],
              [x - 11, -6, 7],
            ]),
            colour,
          ),
        ]
      : []),
    line(`M${x - 11} -4h${tall ? 26 : 15}`, foot, 6.5),
  ]
  const fore = (x: number, colour: string, foot: string): Mark[] => [
    ...(tall
      ? [
          solid(
            limb([
              [x, y(-18), 18],
              [x + 2, -16, 8],
              [x, -5, 6],
            ]),
            colour,
          ),
        ]
      : []),
    line(`M${x - 2} -4h10`, foot, 6.5),
  ]
  const shadowed = shade(skin, -0.25)
  return [
    fill(
      limb([
        [6, y(-18), 8],
        [-28, y(-6), 5.5],
        [-64, y(-12), 4],
        [-84, y(-24), 2],
      ]),
      skin,
    ),
    ...hind(40, under, shadowed),
    ...fore(88, under, shadowed),
    // The snout, which bends at the end
    solid(
      limb([
        [100, y(-29), 24],
        [122, y(-25), 11],
        [tall ? 148 : 139, y(tall ? -17 : -22), 6],
      ]),
      coat,
      [-1, -2],
    ),
    solid(
      curve([
        [-2, y(-20)],
        [8, y(-43)],
        [36, y(-56)],
        [70, y(-52)],
        [98, y(-44)],
        [116, y(-31)],
        [112, y(-17)],
        [90, y(-8)],
        [50, y(-3)],
        [12, y(-5)],
      ]),
      coat,
      [-2, -5],
      [
        fill(
          curve([
            [20, y(-11)],
            [64, y(-14)],
            [120, y(-22)],
            [120, y(6)],
            [20, y(6)],
          ]),
          pale,
        ),
      ],
    ),
    ...hind(24, coat, skin),
    ...fore(80, coat, skin),
    solid(
      dotPath(tall ? 84 : 82, y(tall ? -52 : -44), tall ? 11 : 7, tall ? 13 : 7),
      coat,
      [-1, -1],
      [dot(tall ? 85 : 83, y(tall ? -51 : -43), tall ? 7 : 4, skin)],
    ),
    ...(tall ? [dot(101, y(-35), 7.4, shade(pale, 0.3))] : []),
    ...eyeAt(101, y(-35), tall ? 5 : 2.8),
    dot(tall ? 149 : 140, y(tall ? -16 : -22), 3.4, shadowed),
    whiskers(116, y(-22), shade(coat, -0.4)),
  ]
}

/** A mole: a velvet sausage with spades for hands */
export function mole(_: Look, [coat = '#3a3a48', skin = '#e6a5a0']: string[]): Mark[] {
  const under = shade(skin, -0.2)
  const hand = (x: number, y: number, colour: string): Mark[] => [
    solid(
      curve([
        [x - 12, y - 16],
        [x + 8, y - 18],
        [x + 20, y - 4],
        [x + 15, y + 7],
        [x - 6, y + 7],
      ]),
      colour,
      [-1, -2],
    ),
    line(
      `M${x + 1} ${y + 5}l1 7M${x + 8} ${y + 5}l3 7M${x + 15} ${y + 2}l5 6M${x + 19} ${y - 4}l7 4`,
      '#f6eedb',
      4,
    ),
  ]
  return [
    fill(
      limb([
        [6, -28, 9],
        [-12, -34, 7],
        [-24, -44, 4],
      ]),
      under,
    ),
    line('M32 -4h16', under, 8),
    ...hand(104, -12, under),
    solid(
      limb([
        [112, -30, 24],
        [130, -27, 12],
        [141, -26, 9],
      ]),
      skin,
      [-1, -2],
    ),
    solid(
      curve([
        [-2, -26],
        [6, -50],
        [36, -62],
        [76, -61],
        [106, -50],
        [125, -33],
        [118, -18],
        [92, -7],
        [46, -3],
        [10, -6],
      ]),
      coat,
      [-3, -8],
    ),
    line('M20 -4h17', skin, 8),
    ...hand(86, -12, skin),
    dot(108, -36, 2.4, INK),
    dot(108.8, -36.8, 0.9, GLINT),
    dot(141, -27, 2.4, under),
  ]
}

/** A beaver, with its flat tail out behind it */
export function beaver(
  _: Look,
  [coat = '#664433', pale = '#96704f', dark = '#332a26']: string[],
): Mark[] {
  const under = shade(coat, -0.28)
  return [
    solid(
      curve([
        [14, -28],
        [-20, -30],
        [-58, -26],
        [-82, -13],
        [-74, -3],
        [-40, -1],
        [10, -6],
      ]),
      dark,
      [-1, -3],
      [
        line(
          'M-70 -24l16 24M-54 -28l18 28M-38 -30l18 30M-20 -32l16 30M-76 -6l18 -22M-56 -2l20 -28M-36 0l20 -30M-16 0l16 -30',
          shade(dark, 0.25),
          1.6,
        ),
      ],
    ),
    line('M40 -5h24', dark, 10),
    pawed(104, -32, [24, 11], false, under),
    solid(
      curve([
        [-3, -28],
        [6, -66],
        [42, -90],
        [84, -84],
        [116, -76],
        [140, -64],
        [150, -46],
        [140, -30],
        [114, -20],
        [70, -6],
        [16, -6],
      ]),
      coat,
      [-3, -8],
      [
        fill(
          curve([
            [40, -12],
            [88, -26],
            [120, -34],
            [160, -40],
            [150, -14],
            [60, 4],
          ]),
          pale,
        ),
      ],
    ),
    line('M50 -52Q68 -28 46 -9', under, 3.4),
    line('M24 -5h26', dark, 10),
    pawed(92, -32, [26, 11], false, coat),
    solid(dotPath(104, -76, 9, 10), coat, [-1, -1], [dot(105, -75, 5, dark, 6)]),
    line('M141 -36v7', '#e0852f', 8),
    dot(149, -50, 6, dark, 5),
    line('M147 -40q-8 5 -17 2', dark, 2),
    ...eyeAt(126, -59, 4),
    whiskers(138, -45, shade(coat, 0.4)),
  ]
}

/** A porcupine, with its quills half up */
export function porcupine(
  _: Look,
  [coat = '#3a3029', pale = '#f3ede0', dark = '#1f1a18']: string[],
): Mark[] {
  const roll = dice(67)
  const quills: Mark[] = []
  // From the back forwards, so that the front ones lie on top
  for (let row = 0; row < 3; row++)
    for (let i = 0; i < 17; i++) {
      const t = i / 16
      const [x, y] = [-2 + t * 84, -40 - Math.sin(0.5 + t * 1.5) * (34 - row * 9)]
      const turn = 3.3 + t * 0.95 + (roll() - 0.5) * 0.18
      const long = (82 - row * 15) * (0.86 + roll() * 0.28) * (1 - t * 0.28)
      const at = (share: number) =>
        `${x + Math.cos(turn) * long * share} ${y + Math.sin(turn) * long * share}`
      quills.push(
        line(`M${x} ${y}L${at(1)}`, pale, 4.4),
        line(`M${at(0.26)}L${at(0.48)}M${at(0.7)}L${at(0.86)}`, dark, 4.4),
      )
    }
  return [
    pawed(34, -30, [26, 13], true, dark),
    pawed(98, -30, [24, 12], false, dark),
    solid(
      curve([
        [-4, -30],
        [4, -62],
        [40, -80],
        [84, -78],
        [112, -64],
        [122, -42],
        [106, -22],
        [60, -12],
        [14, -14],
      ]),
      coat,
      [-3, -7],
    ),
    ...quills,
    pawed(18, -30, [32, 13], true, coat),
    pawed(106, -32, [26, 12], false, coat),
    // Its crest, which falls back from its brow
    line('M132 -78Q112 -108 84 -104M128 -78Q104 -102 76 -94M122 -76Q100 -92 74 -84', dark, 5),
    line('M130 -78Q108 -105 80 -99M125 -77Q102 -97 75 -89', pale, 3),
    solid(
      curve([
        [98, -46],
        [104, -72],
        [128, -80],
        [150, -68],
        [164, -50],
        [160, -38],
        [142, -32],
        [114, -32],
      ]),
      coat,
      [-2, -5],
    ),
    solid(dotPath(118, -62, 7, 8), coat, [-1, -1], [dot(119, -61, 4, shade(pale, -0.35))]),
    dot(162, -51, 5, dark, 4.4),
    line('M158 -41q-8 3 -14 0', pale, 1.6),
    dot(142, -60, 5, shade(coat, 0.3)),
    ...eyeAt(142, -60, 3.8),
    whiskers(152, -47, pale),
  ]
}

/** A pangolin, in its armour */
export function pangolin(
  _: Look,
  [coat = '#8d6b45', pale = '#c9a884', dark = '#4f3a26']: string[],
): Mark[] {
  // Each row of scales laps over the one below it
  let edges = ''
  for (let j = 0; j < 12; j++)
    for (let i = -11; i < 15; i++) {
      const [x, y] = [i * 15 + (j % 2) * 7.5, -96 + j * 9]
      edges += `M${x} ${y}q-11 2 -8 11q9 3 15 -4`
    }
  const scales = [line(edges, dark, 2)]
  return [
    pawed(42, -36, [30, 14], true, shade(pale, -0.28)),
    pawed(100, -34, [22, 12], false, shade(pale, -0.28)),
    solid(
      limb([
        [112, -50, 32],
        [134, -42, 21],
        [156, -32, 11],
        [164, -28, 8],
      ]),
      pale,
      [-2, -3],
    ),
    solid(
      limb([
        [134, -52, 15],
        [118, -60, 26],
        [88, -66, 50],
        [44, -62, 62],
        [0, -42, 44],
        [-50, -18, 28],
        [-98, -11, 15],
        [-126, -10, 6],
      ]),
      coat,
      [-3, -6],
      scales,
    ),
    pawed(26, -34, [34, 15], true, coat),
    pawed(90, -34, [26, 12], false, coat),
    line('M102 -4l9 3M96 -2l8 3', dark, 4),
    ...eyeAt(141, -43, 3.2),
    dot(165, -29, 3, dark),
  ]
}

/** A hyrax, as round as a loaf and with no tail */
export function hyrax(
  _: Look,
  [coat = '#8a6c4e', pale = '#c9ae8c', dark = '#332a24']: string[],
): Mark[] {
  const under = shade(coat, -0.28)
  const ear = (x: number, colour: string) =>
    solid(dotPath(x, -92, 8, 9), colour, [-1, -1], [dot(x + 1, -91, 4.6, shade(pale, -0.2), 5)])
  return [
    line('M38 -5h18', shade(dark, 0.1), 10),
    pawed(96, -34, [26, 12], false, under),
    ear(116, under),
    solid(
      curve([
        [-4, -34],
        [6, -68],
        [42, -86],
        [80, -82],
        [100, -92],
        [122, -94],
        [140, -80],
        [150, -64],
        [146, -52],
        [126, -44],
        [116, -24],
        [70, -6],
        [16, -8],
      ]),
      coat,
      [-3, -8],
      [
        fill(
          curve([
            [34, -12],
            [80, -24],
            [110, -40],
            [120, -10],
            [60, 4],
          ]),
          pale,
        ),
        fill(
          curve([
            [132, -60],
            [158, -66],
            [156, -40],
            [118, -42],
          ]),
          pale,
        ),
      ],
    ),
    line('M50 -50Q66 -28 46 -9', under, 3.4),
    line('M22 -5h20', dark, 10),
    pawed(86, -34, [28, 12], false, coat),
    ear(103, coat),
    // A pale brow
    line('M118 -81q8 -5 15 1', pale, 4),
    ...eyeAt(126, -73, 4.2),
    dot(149, -66, 4, dark, 3.4),
    line('M147 -56q-7 4 -14 1', dark, 1.9),
    whiskers(138, -60, shade(coat, -0.4)),
  ]
}
