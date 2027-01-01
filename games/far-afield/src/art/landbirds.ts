import { solid } from './limbs.ts'
import type { Look } from './look.ts'
import { curve, dot, fill, type Joint, limb, line, type Mark, shade } from './pen.ts'
import { eyeOn, feathers, feet, GLINT, INK, markings, patch, stilts, taper } from './plumage.ts'

/** A ground hornbill: a black bird as big as a turkey, with a bare red throat */
export function groundHornbill(_look: Look, colours: string[]): Mark[] {
  const { back, belly, head, wing, bill, legs } = feathers(colours)
  return [
    ...stilts([54, 72], -44, legs, 8, 14),
    taper(wing, [20, -66, 24], [-8, -52, 22], [-28, -40, 16]),
    solid(
      curve([
        [100, -140],
        [118, -140],
        [140, -126],
        [156, -100, 'c'],
        [134, -110],
        [116, -116],
        [102, -118],
      ]),
      bill,
      [-1, -3],
      [line('M100 -128Q130 -124 156 -100', shade(bill, 0.3), 2)],
    ),
    solid(
      curve([
        [90, -142],
        [98, -154],
        [112, -152],
        [122, -140, 'c'],
        [106, -138],
      ]),
      bill,
      [-1, -2],
    ),
    solid(
      curve([
        [6, -66],
        [28, -86],
        [56, -94],
        [74, -106],
        [80, -128],
        [90, -144],
        [104, -142],
        [112, -128],
        [106, -112],
        [106, -88],
        [98, -62],
        [70, -44],
        [30, -46],
      ]),
      belly,
      [-2, -4],
    ),
    solid(
      curve([
        [88, -130],
        [102, -134],
        [112, -124],
        [110, -106],
        [102, -92],
        [90, -98],
        [86, -114],
      ]),
      head,
      [-2, -3],
    ),
    solid(
      curve([
        [-14, -52, 'c'],
        [14, -78],
        [46, -90],
        [76, -86],
        [82, -70],
        [56, -54],
        [18, -50],
      ]),
      back,
      [-2, -4],
      [line('M6 -60Q38 -62 66 -76', shade(back, 0.25), 2.6)],
    ),
    line('M94 -138L106 -136', INK, 2.6),
    dot(98, -130, 4.6, '#f0d27a'),
    dot(98, -130, 2.8, INK),
  ]
}

/** Sandgrouse: like a pigeon that's sunk into the sand */
export function sandgrouse(look: Look, colours: string[]): Mark[] {
  const { back, belly, head, wing, bill, legs, more } = feathers(colours)
  const tail: Joint[] = look.has('long-tail')
    ? [
        [18, -26, 16],
        [-24, -22, 9],
        [-66, -14, 1.6],
      ]
    : [
        [18, -26, 18],
        [-6, -22, 13],
        [-22, -18, 6],
      ]
  return [
    taper(wing, ...tail),
    ...feet([54, 68], -10, legs, 6, 10),
    taper(bill, [98, -70, 9], [106, -68, 6.5], [112, -63, 2.4]),
    solid(
      curve([
        [4, -28],
        [24, -45],
        [52, -53],
        [68, -60],
        [76, -74],
        [89, -81],
        [101, -75],
        [103, -64],
        [98, -54],
        [104, -36],
        [94, -14],
        [60, -5],
        [24, -12],
      ]),
      back,
      [-2, -4],
      [
        patch(belly, [70, -32], [110, -36], [104, 2], [30, 2], [44, -14]),
        patch(head, [64, -58], [74, -88], [110, -86], [110, -58], [94, -50], [78, -50]),
        line('M66 -46Q84 -36 104 -46', more, 6),
      ],
    ),
    solid(
      curve([
        [-12, -22, 'c'],
        [16, -42],
        [46, -51],
        [74, -45],
        [76, -30],
        [48, -17],
        [12, -17],
      ]),
      wing,
      [-2, -3],
      [
        line(
          'M14 -34l9 6M30 -42l9 6M46 -44l9 6M60 -40l9 6M26 -28l9 6M42 -32l9 6M56 -30l8 5',
          shade(wing, -0.4),
          3.4,
        ),
      ],
    ),
    ...eyeOn(head, 92, -70, 3.2),
  ]
}

/** Guineafowl: a round back covered in stars, and a small bare head */
export function guineafowl(look: Look, colours: string[]): Mark[] {
  const { back, belly, head, wing, bill, legs, more } = feathers(colours)
  const stars = (left: number, top: number, wide: number, tall: number): Mark[] => {
    let d = ''
    for (let y = 0, row = 0; y < tall; y += 8, row++)
      for (let x = (row % 2) * 4.5; x < wide; x += 9) d += `M${left + x} ${top + y}h.1`
    return [line(d, GLINT, 2.8)]
  }
  const tall = look.has('plumes')
  return [
    ...feet([54, 70], -34, legs, 5.4, 15),
    tall
      ? taper(back, [20, -44, 22], [-14, -26, 13], [-46, -8, 3])
      : taper(back, [18, -44, 24], [0, -28, 18], [-8, -16, 9]),
    taper(
      bill,
      [106, tall ? -122 : -104, 11],
      [115, tall ? -119 : -101, 8],
      [120, tall ? -113 : -95, 3],
    ),
    ...(tall ? [] : [fill('M95 -106L92 -124L106 -108Z', bill)]),
    taper(
      head,
      [88, -64, 24],
      [100, -84, 12],
      [100, tall ? -106 : -92, 10],
      [101, tall ? -120 : -102, 14],
    ),
    solid(
      curve([
        [4, -42],
        [18, -68],
        [46, -82],
        [78, -78],
        [98, -62],
        [100, -42],
        [80, -24],
        [44, -20],
        [14, -26],
      ]),
      back,
      [-2, -5],
      [
        ...stars(4, -84, 100, 66),
        ...(tall ? [patch(belly, [76, -60], [106, -66], [104, -24], [74, -22])] : []),
      ],
    ),
    solid(
      curve([
        [6, -40],
        [28, -58],
        [60, -60],
        [72, -46],
        [50, -32],
        [22, -29],
      ]),
      wing,
      [-2, -3],
      stars(8, -60, 66, 32),
    ),
    ...(tall
      ? [
          line('M90 -84L78 -50M96 -84L88 -46M102 -84L98 -46M108 -82L108 -52', belly, 4),
          line('M93 -84L83 -50M99 -84L93 -46M105 -84L103 -50', GLINT, 2),
          patch(more, [88, -118], [92, -128], [98, -116], [94, -108]),
        ]
      : [patch('#c8322c', [104, -98], [112, -94], [110, -84], [103, -88])]),
    ...eyeOn(head, 102, tall ? -122 : -104, 3),
  ]
}

/** Vultures, hunched in a ruff with a bare head, and the bearded one, which has feathers */
export function vulture(look: Look, colours: string[]): Mark[] {
  const { back, belly, head, wing, bill, legs } = feathers(colours)
  const beard = look.has('beard')
  const ruff = shade(back, 0.5)
  return [
    taper(wing, [32, -34, 26], [16, -10, 24], [6, 6, 18]),
    ...feet([54, 72], -16, legs, 9, 16),
    taper(belly, [56, -42, 30], [54, -24, 20], [54, -12, 13]),
    taper(belly, [74, -42, 30], [73, -24, 20], [72, -12, 13]),
    solid(
      curve([
        [108, -130],
        [122, -132],
        [136, -124],
        [138, -108, 'c'],
        [128, -114],
        [112, -114],
      ]),
      bill,
      [-1, -3],
    ),
    ...(beard ? [line('M116 -116l2 16M111 -116l0 14', INK, 3.4)] : []),
    beard
      ? taper(head, [76, -92, 46], [94, -108, 36], [104, -121, 26])
      : taper(head, [80, -96, 26], [100, -98, 17], [102, -112, 15], [104, -120, 18]),
    solid(
      curve([
        [20, -32],
        [22, -66],
        [42, -94],
        [68, -106],
        [90, -98],
        [98, -76],
        [92, -48],
        [74, -28],
        [44, -24],
      ]),
      belly,
      [-2, -5],
      look.has('spots')
        ? markings(look, shade(belly, 0.5), 56, -88, 40, 56)
        : [line('M78 -78l-3 12M88 -74l-3 12M72 -58l-2 12M84 -54l-3 12', shade(belly, -0.2), 2.6)],
    ),
    ...(beard
      ? []
      : [
          solid(
            curve([
              [58, -108],
              [72, -118],
              [92, -112],
              [104, -98],
              [98, -86],
              [84, -90],
              [66, -94],
            ]),
            ruff,
            [-1, -3],
          ),
        ]),
    solid(
      curve([
        [2, -8, 'c'],
        [6, -50],
        [24, -86],
        [52, -108],
        [74, -102],
        [76, -76],
        [58, -44],
        [32, -18],
      ]),
      back,
      [-2, -4],
      [
        patch(wing, [0, -2], [4, -44], [30, -46], [52, -36], [30, -8]),
        ...(look.has('spots')
          ? [
              line(
                'M26 -70l8 4M40 -84l8 4M52 -90l8 4M36 -60l8 4M50 -70l8 4M22 -54l8 4',
                shade(back, 0.5),
                3,
              ),
            ]
          : []),
      ],
    ),
    solid(
      curve([
        [90, -120],
        [96, -134],
        [108, -138],
        [119, -131],
        [120, -118],
        [110, -110],
        [96, -110],
      ]),
      head,
      [-1, -3],
      beard ? [line('M106 -126L124 -124', INK, 7)] : [],
    ),
    ...(look.has('folds')
      ? [line('M92 -112q7 5 3 13M99 -110q6 5 3 11', shade(head, -0.25), 2.6)]
      : []),
    ...eyeOn(head, 107, -126, 3.2),
  ]
}

/** Falcons: slim, big-eyed and long in the wing, with a dark moustache */
export function falcon(look: Look, colours: string[]): Mark[] {
  const { back, belly, head, wing, bill, legs } = feathers(colours)
  return [
    solid(
      limb([
        [38, -30, 17],
        [28, -4, 16],
        [20, 20, 14],
      ]),
      look.has('band') ? back : shade(back, -0.1),
      [-1, -2],
      look.has('band') ? [line('M8 8L36 16', INK, 7)] : [],
    ),
    line('M58 -22v17M72 -22v17', legs, 6),
    line('M52 -2h20M66 -2h20', legs, 5.5),
    solid(
      curve([
        [34, -22],
        [28, -54],
        [36, -84],
        [42, -108],
        [54, -124],
        [72, -126],
        [86, -115],
        [87, -100],
        [84, -84],
        [88, -60],
        [78, -30],
        [60, -14],
        [44, -12],
      ]),
      belly,
      [-2, -4],
      [
        ...markings(look, shade(back, -0.25), 54, -80, 36, 56),
        patch(
          head,
          [30, -92],
          [42, -134],
          [96, -132],
          [96, -112],
          [72, -108],
          [64, -92],
          [46, -84],
        ),
        ...(look.has('moustache')
          ? [patch(shade(head, -0.3), [68, -114], [80, -114], [78, -92], [71, -90])]
          : []),
        ...(look.has('trousers')
          ? [patch('#b5532a', [44, -34], [84, -36], [76, -6], [44, -6])]
          : []),
      ],
    ),
    solid(
      curve([
        [14, 12, 'c'],
        [18, -34],
        [26, -72],
        [44, -96],
        [58, -88],
        [60, -62],
        [44, -24],
      ]),
      back,
      [-1, -4],
      [
        fill('M8 20V-30L34 -44L52 -40L30 16Z', wing),
        ...(look.has('speckled')
          ? [line('M34 -72h.1M44 -80h.1M46 -64h.1M34 -56h.1M50 -52h.1M40 -44h.1', INK, 4.4)]
          : []),
      ],
    ),
    solid(
      curve([
        [80, -118],
        [90, -117],
        [96, -108],
        [93, -101, 'c'],
        [88, -107],
        [80, -107],
      ]),
      bill,
      [-1, -1],
    ),
    line('M80 -112h7', legs, 3.6),
    line('M66 -113a6 6 0 1 0 12 0a6 6 0 1 0 -12 0', legs, 1.8),
    ...eyeOn(head, 72, -113, 4.4),
  ]
}
