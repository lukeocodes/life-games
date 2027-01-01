import { solid } from './limbs.ts'
import type { Look } from './look.ts'
import { curve, dot, fill, type Joint, limb, line, type Mark, shade } from './pen.ts'
import {
  branch,
  eyeOn,
  feathers,
  feet,
  GLINT,
  INK,
  markings,
  patch,
  taper,
  toes,
} from './plumage.ts'

/** Pigeons and doves: a small head, a deep chest and short pink legs */
export function pigeon(look: Look, colours: string[]): Mark[] {
  const { back, belly, head, wing, bill, legs } = feathers(colours)
  const tail: Joint[] = look.has('long-tail')
    ? [
        [16, -30, 17],
        [-28, -22, 13],
        [-76, -12, 4],
      ]
    : [
        [16, -30, 19],
        [-14, -25, 18],
        [-36, -20, 15],
      ]
  return [
    taper(shade(wing, -0.15), ...tail),
    ...feet([52, 64], -16, legs, 4.4, 12),
    taper(bill, [92, -86, 7], [101, -84, 5], [108, -80, 2.2]),
    solid(
      curve([
        [4, -30],
        [24, -46],
        [48, -56],
        [62, -68],
        [68, -86],
        [78, -97],
        [91, -96],
        [98, -86],
        [94, -76],
        [93, -68],
        [103, -52],
        [99, -33],
        [78, -15],
        [48, -11],
        [20, -19],
      ]),
      back,
      [-2, -4],
      [
        patch(belly, [66, -62], [84, -70], [114, -72], [110, -8], [40, -2], [56, -22], [74, -42]),
        patch(head, [56, -76], [70, -106], [106, -106], [104, -74], [88, -68], [70, -66]),
        ...(look.has('collar') ? [line('M62 -72Q72 -64 84 -66', INK, 4.5)] : []),
        ...(look.has('flash') ? [line('M66 -72Q74 -64 82 -64', GLINT, 9)] : []),
      ],
    ),
    solid(
      curve([
        [-16, -26, 'c'],
        [14, -43],
        [46, -51],
        [70, -44],
        [70, -29],
        [42, -17],
        [8, -21],
      ]),
      wing,
      [-1, -4],
      [
        ...(look.has('bars') ? [line('M18 -50Q30 -34 26 -12M34 -54Q44 -36 38 -12', INK, 5)] : []),
        ...(look.has('spots') ? markings(look, GLINT, 14, -48, 54, 30) : []),
        ...(look.has('gems') ? [line('M28 -32h.1M40 -30h.1M34 -24h.1', '#1f6a5a', 7)] : []),
      ],
    ),
    dot(97, -88, 3, '#efe6de', 2.2),
    ...eyeOn(head, 86, -87, 3),
  ]
}

/** Kingfishers: a big head, a spear for a bill and hardly any tail or legs */
export function kingfisher(look: Look, colours: string[]): Mark[] {
  const { back, belly, head, wing, bill, legs } = feathers(colours)
  const reach = 48 * look.size('bill', 1)
  return [
    taper(wing, [30, -18, 15], [20, 4, 13], [14, 20, 10]),
    ...branch(-16, 112, look.has('post') ? 32 : 0),
    ...(look.has('crest')
      ? [fill('M66 -96L48 -116L50 -104L34 -108L42 -96L26 -94L46 -76Z', head)]
      : []),
    taper(bill, [80, -78, 16], [82 + reach * 0.5, -74, 10], [82 + reach, -69, 1.6]),
    solid(
      curve([
        [24, -12],
        [22, -36],
        [32, -56],
        [38, -74],
        [46, -92],
        [62, -101],
        [80, -95],
        [89, -80],
        [84, -65],
        [82, -46],
        [78, -24],
        [62, -7],
        [40, -4],
      ]),
      back,
      [-2, -4],
      [
        patch(belly, [64, -58], [96, -68], [92, -10], [60, 4], [34, 4], [46, -14], [60, -34]),
        ...markings(look, shade(back, -0.4), 54, -48, 30, 36),
        patch(head, [24, -70], [40, -108], [96, -108], [98, -66], [74, -60], [50, -62]),
        ...(look.has('flash') ? [line('M42 -66L58 -70M76 -62L88 -62', GLINT, 9)] : []),
        ...(look.has('stripe') ? [line('M88 -80L40 -76', INK, 6)] : []),
      ],
    ),
    solid(
      curve([
        [16, 2, 'c'],
        [18, -34],
        [34, -56],
        [52, -56],
        [56, -38],
        [42, -16],
      ]),
      wing,
      [-1, -3],
      look.has('speckled')
        ? [line('M28 -42h.1M38 -48h.1M36 -34h.1M26 -28h.1M34 -22h.1M46 -40h.1', GLINT, 4)]
        : [],
    ),
    toes(50, legs),
    ...eyeOn(head, 71, -83, 3.8),
  ]
}

/** Bee-eaters: slim, with a black mask, a curved bill and pins in the tail */
export function beeEater(look: Look, colours: string[]): Mark[] {
  const { back, belly, head, wing, bill, legs, more } = feathers(colours)
  return [
    ...(look.has('streamers')
      ? [taper(shade(wing, -0.2), [22, 10, 6], [8, 44, 4], [-4, 76, 1.4])]
      : []),
    taper(wing, [34, -14, 14], [20, 14, 12], [10, 38, 9]),
    ...branch(-14, 112),
    taper(bill, [80, -82, 8], [100, -81, 5.4], [118, -71, 1.3]),
    solid(
      curve([
        [26, -8],
        [28, -34],
        [42, -58],
        [48, -78],
        [60, -93],
        [77, -91],
        [86, -80],
        [81, -67],
        [80, -48],
        [70, -22],
        [52, -4],
        [36, -2],
      ]),
      back,
      [-2, -3],
      [
        patch(belly, [58, -54], [92, -62], [88, -10], [56, 6], [34, 6], [46, -12], [58, -32]),
        patch(head, [30, -66], [46, -102], [94, -102], [94, -74], [66, -70], [50, -60]),
        patch(more, [58, -76], [94, -80], [94, -58], [76, -54], [62, -60]),
        line('M60 -57Q74 -50 88 -56', INK, 3.4),
      ],
    ),
    line('M84 -82Q70 -86 50 -76', INK, 6.5),
    solid(
      curve([
        [4, 12, 'c'],
        [24, -30],
        [42, -54],
        [57, -50],
        [56, -32],
        [40, -10],
      ]),
      wing,
      [-1, -3],
    ),
    toes(50, legs, 3.4),
    dot(72, -84.5, 2.3, '#c8402f'),
    dot(72, -84.5, 1.2, INK),
  ]
}

/** Rollers: a big head and a strong bill, and the bluest wings there are */
export function roller(look: Look, colours: string[]): Mark[] {
  const { back, belly, head, wing, bill, legs, more } = feathers(colours)
  return [
    ...(look.has('streamers')
      ? [line('M20 30Q10 58 -4 78M26 32Q20 60 12 84', shade(wing, -0.3), 3)]
      : []),
    taper(shade(wing, -0.1), [34, -16, 18], [24, 12, 16], [16, 36, 14]),
    ...branch(-14, 112),
    taper(bill, [78, -84, 13], [96, -82, 9], [108, -74, 2.4]),
    solid(
      curve([
        [22, -10],
        [22, -38],
        [34, -60],
        [40, -82],
        [52, -98],
        [72, -98],
        [85, -86],
        [83, -72],
        [86, -50],
        [80, -24],
        [62, -5],
        [38, -2],
      ]),
      back,
      [-2, -4],
      [
        patch(belly, [58, -58], [98, -66], [94, -8], [58, 6], [32, 6], [46, -12], [58, -34]),
        patch(head, [26, -70], [42, -108], [94, -108], [94, -72], [70, -66], [48, -64]),
        patch(more, [62, -72], [92, -76], [96, -46], [78, -38], [62, -48]),
        ...(look.has('streaks')
          ? [line('M68 -60v9M78 -58v9M72 -46v8M82 -44v8M74 -32v8', GLINT, 2.4)]
          : []),
        ...(look.has('stripe') ? [line('M82 -90Q66 -96 50 -86', GLINT, 4)] : []),
      ],
    ),
    solid(
      curve([
        [8, 12, 'c'],
        [14, -30],
        [30, -56],
        [50, -58],
        [56, -40],
        [42, -12],
      ]),
      wing,
      [-1, -3],
      [
        patch(shade(wing, 0.35), [22, -42], [44, -50], [46, -34], [26, -24]),
        patch(back, [26, -62], [56, -64], [54, -50], [34, -46]),
      ],
    ),
    line('M80 -84L66 -84', INK, 3.4),
    toes(48, legs),
    ...eyeOn(head, 69, -85, 3.4),
  ]
}

/** Parrots, parakeets and lovebirds: a bill like a nutcracker */
export function parrot(look: Look, colours: string[]): Mark[] {
  const { back, belly, head, wing, bill, legs, more } = feathers(colours)
  const tail: Joint[] = look.has('long-tail')
    ? [
        [34, -14, 18],
        [18, 30, 13],
        [0, 88, 3],
      ]
    : [
        [34, -14, 19],
        [25, 10, 18],
        [20, 28, 15],
      ]
  return [
    taper(more, ...tail),
    ...branch(-14, 112),
    taper(shade(bill, -0.25), [78, -82, 10], [86, -76, 8], [87, -72, 4]),
    solid(
      curve([
        [24, -10],
        [20, -40],
        [28, -66],
        [34, -90],
        [48, -108],
        [68, -110],
        [82, -98],
        [84, -82],
        [80, -68],
        [82, -44],
        [74, -18],
        [56, -4],
        [38, -2],
      ]),
      back,
      [-2, -4],
      [
        patch(belly, [60, -60], [96, -70], [92, -10], [56, 6], [34, 6], [48, -12], [60, -34]),
        patch(head, [18, -76], [36, -118], [94, -118], [94, -74], [72, -66], [46, -66]),
        ...(look.has('face') ? [dot(74, -94, 15, '#f4f1ec', 13)] : []),
        ...(look.has('ring') ? [line('M30 -76Q56 -62 84 -76', INK, 4)] : []),
      ],
    ),
    solid(
      curve([
        [14, 4, 'c'],
        [14, -38],
        [28, -64],
        [48, -66],
        [56, -46],
        [42, -14],
      ]),
      wing,
      [-1, -3],
      [line('M20 -14Q36 -24 50 -40M22 -28Q34 -36 46 -50', shade(wing, -0.22), 2.4)],
    ),
    solid(
      curve([
        [74, -102],
        [88, -102],
        [99, -90],
        [98, -74, 'c'],
        [90, -82],
        [78, -82],
      ]),
      bill,
      [-1, -2],
    ),
    toes(48, legs, 5),
    ...eyeOn(head, 68, -95, 3.6),
  ]
}

/** Hornbills, with a bill too big for them and sometimes another on top */
export function hornbill(look: Look, colours: string[]): Mark[] {
  const { back, belly, head, wing, bill, legs } = feathers(colours)
  return [
    solid(
      limb([
        [34, -12, 17],
        [14, 28, 16],
        [-2, 66, 15],
      ]),
      wing,
      [-1, -2],
      [line('M-20 58L22 72', GLINT, 11)],
    ),
    ...branch(-16, 116, look.has('post') ? 82 : 0),
    solid(
      curve([
        [24, -10],
        [24, -40],
        [38, -64],
        [44, -88],
        [52, -106],
        [68, -113],
        [84, -106],
        [89, -92],
        [80, -78],
        [78, -62],
        [84, -44],
        [74, -18],
        [56, -4],
        [38, -2],
      ]),
      back,
      [-2, -4],
      [
        patch(belly, [60, -62], [94, -66], [92, -10], [56, 6], [34, 6], [46, -12], [60, -36]),
        patch(head, [30, -72], [42, -120], [98, -120], [98, -82], [84, -62], [54, -62]),
        ...(look.has('stripe') ? [line('M78 -108Q60 -108 44 -82', GLINT, 5)] : []),
      ],
    ),
    solid(
      curve([
        [10, 8, 'c'],
        [18, -34],
        [34, -60],
        [52, -60],
        [58, -42],
        [42, -14],
      ]),
      wing,
      [-1, -3],
      look.has('spots')
        ? [line('M30 -44h.1M42 -50h.1M40 -38h.1M28 -30h.1M38 -24h.1M26 -16h.1M50 -42h.1', GLINT, 6)]
        : [line('M20 -10Q36 -20 50 -36', shade(wing, 0.2), 2.4)],
    ),
    solid(
      curve([
        [76, -106],
        [96, -106],
        [118, -94],
        [134, -70, 'c'],
        [112, -78],
        [94, -84],
        [78, -86],
      ]),
      bill,
      [-1, -3],
      [line('M76 -94Q106 -94 134 -70', shade(bill, -0.35), 2)],
    ),
    ...(look.has('casque')
      ? [
          solid(
            curve([
              [66, -112],
              [74, -128],
              [94, -130],
              [114, -118],
              [122, -104, 'c'],
              [98, -104],
              [80, -104],
            ]),
            shade(bill, 0.25),
            [-1, -2],
          ),
        ]
      : []),
    toes(50, legs, 5),
    ...eyeOn(head, 71, -98, 3.4),
  ]
}

/** Hoopoes, with a fan of a crest, and the sleek dark wood hoopoes */
export function hoopoe(look: Look, colours: string[]): Mark[] {
  const { back, belly, head, wing, bill, legs } = feathers(colours)
  const crest: Mark[] = []
  if (look.has('crest'))
    for (let i = 0; i < 6; i++) {
      const turn = Math.PI * (1.08 + i * 0.095)
      const [x, y] = [Math.cos(turn), Math.sin(turn)]
      crest.push(
        line(`M${82 + x * 6} ${-80 + y * 6}L${82 + x * 36} ${-80 + y * 36}`, head, 9),
        line(`M${82 + x * 37} ${-80 + y * 37}L${82 + x * 41} ${-80 + y * 41}`, INK, 9),
      )
    }
  const tail: Joint[] = look.has('long-tail')
    ? [
        [18, -32, 15],
        [-26, -22, 14],
        [-76, -6, 9],
      ]
    : [
        [18, -32, 15],
        [-8, -28, 15],
        [-34, -22, 14],
      ]
  return [
    solid(limb(tail), wing, [-1, -2], [line('M-22 -44L-18 -8', GLINT, 6)]),
    ...feet([52, 64], -18, legs, 3.6, 12),
    ...crest,
    taper(bill, [90, -75, 7], [114, -73, 4.6], [138, -60, 1.3]),
    solid(
      curve([
        [6, -32],
        [26, -47],
        [50, -56],
        [66, -68],
        [76, -84],
        [90, -86],
        [98, -76],
        [93, -64],
        [88, -48],
        [80, -30],
        [60, -17],
        [32, -18],
      ]),
      back,
      [-2, -3],
      [
        patch(belly, [70, -58], [100, -62], [98, -14], [44, -8], [60, -28]),
        patch(head, [60, -66], [72, -96], [106, -94], [104, -62], [86, -54], [72, -56]),
      ],
    ),
    solid(
      curve([
        [-10, -26, 'c'],
        [18, -46],
        [46, -55],
        [64, -48],
        [62, -34],
        [38, -22],
        [8, -22],
      ]),
      wing,
      [-1, -3],
      look.has('bars') ? [line('M6 -46L14 -14M22 -52L30 -14M38 -56L46 -18', GLINT, 6)] : [],
    ),
    ...eyeOn(head, 86, -75, 3),
  ]
}

/** Turacos and go-away-birds, with a tall crest and a broad tail */
export function turaco(look: Look, colours: string[]): Mark[] {
  const { back, belly, head, wing, bill, legs, more } = feathers(colours)
  return [
    taper(wing, [30, -14, 18], [12, 26, 21], [-4, 62, 20]),
    ...branch(-16, 112, look.has('post') ? 76 : 0),
    look.has('shaggy')
      ? fill('M60 -96L44 -124L58 -116L58 -134L70 -118L76 -130L82 -98Z', head)
      : solid(
          curve([
            [50, -84],
            [46, -108],
            [60, -126],
            [76, -124],
            [86, -106],
            [84, -90],
          ]),
          more === back ? head : more,
          [-1, -2],
        ),
    taper(bill, [80, -86, 13], [93, -84, 10], [100, -77, 4]),
    solid(
      curve([
        [22, -8],
        [24, -36],
        [38, -58],
        [46, -80],
        [58, -98],
        [76, -100],
        [88, -88],
        [84, -74],
        [82, -54],
        [76, -26],
        [58, -5],
        [36, -2],
      ]),
      back,
      [-2, -4],
      [
        patch(belly, [62, -44], [92, -52], [90, -8], [56, 6], [32, 6], [46, -12], [58, -26]),
        patch(head, [34, -72], [48, -112], [96, -110], [96, -72], [72, -66], [52, -62]),
      ],
    ),
    solid(
      curve([
        [4, 8, 'c'],
        [20, -32],
        [36, -56],
        [54, -56],
        [58, -38],
        [42, -12],
      ]),
      wing,
      [-1, -3],
    ),
    toes(48, legs),
    ...(look.has('mask')
      ? [dot(73, -87, 7.5, '#cf3b2c'), line('M66 -98L82 -96M64 -78L80 -76', GLINT, 3)]
      : []),
    ...eyeOn(head, 73, -87, 3.4),
  ]
}

/** Mousebirds: a small fluffy body, a crest, and a tail twice as long as the rest */
export function mousebird(_look: Look, colours: string[]): Mark[] {
  const { back, belly, head, wing, bill, legs, more } = feathers(colours)
  return [
    taper(wing, [34, -12, 12], [14, 46, 7], [-4, 110, 2.5]),
    taper(wing, [38, -12, 12], [24, 40, 7], [14, 92, 2.5]),
    ...branch(-16, 104),
    fill(
      limb([
        [62, -76, 15],
        [50, -92, 11],
        [36, -98, 2],
      ]),
      head,
    ),
    taper(bill, [78, -72, 11], [87, -70, 8], [92, -64, 3]),
    solid(
      curve([
        [24, -10],
        [24, -34],
        [38, -52],
        [48, -70],
        [62, -84],
        [78, -82],
        [86, -70],
        [82, -58],
        [84, -40],
        [76, -16],
        [56, -2],
        [36, -1],
      ]),
      back,
      [-2, -4],
      [
        patch(belly, [60, -46], [94, -54], [90, -6], [54, 6], [32, 6], [46, -10], [58, -26]),
        patch(head, [34, -62], [52, -94], [94, -92], [94, -60], [70, -54], [52, -54]),
        dot(50, -62, 9, more, 8),
      ],
    ),
    solid(
      curve([
        [14, 2, 'c'],
        [22, -30],
        [38, -48],
        [54, -46],
        [56, -30],
        [40, -8],
      ]),
      wing,
      [-1, -3],
    ),
    toes(48, legs),
    ...eyeOn(head, 74, -72, 3.2),
  ]
}

/** A trogon, sitting still and upright, with a red front and a square tail */
export function trogon(_look: Look, colours: string[]): Mark[] {
  const { back, belly, head, wing, bill, legs } = feathers(colours)
  return [
    solid(
      limb([
        [38, -12, 17],
        [28, 32, 19],
        [20, 72, 19],
      ]),
      shade(back, -0.15),
      [-1, -2],
      [line('M30 40L26 84', GLINT, 9)],
    ),
    ...branch(-10, 110),
    taper(bill, [78, -92, 13], [90, -90, 9], [97, -84, 3]),
    solid(
      curve([
        [28, -8],
        [26, -38],
        [36, -66],
        [42, -92],
        [56, -108],
        [74, -106],
        [86, -94],
        [83, -78],
        [84, -52],
        [78, -22],
        [60, -4],
        [40, -2],
      ]),
      back,
      [-2, -4],
      [
        patch(head, [28, -76], [44, -118], [96, -116], [98, -62], [76, -54], [48, -66]),
        patch(
          belly,
          [54, -48],
          [72, -54],
          [98, -60],
          [94, -8],
          [56, 6],
          [34, 6],
          [48, -12],
          [58, -30],
        ),
      ],
    ),
    solid(
      curve([
        [18, 2, 'c'],
        [20, -38],
        [34, -64],
        [50, -64],
        [56, -44],
        [42, -12],
      ]),
      wing,
      [-1, -3],
      [line('M24 -22L48 -38M26 -32L48 -48M22 -12L42 -26', shade(wing, 0.35), 1.8)],
    ),
    toes(50, legs),
    line('M78 -99Q88 -92 78 -84', '#4fb0c8', 3),
    ...eyeOn(head, 71, -93, 3.8),
  ]
}

/** Cuckoos, lying low along a branch with drooping wings, and the heavier coucals */
export function cuckoo(look: Look, colours: string[]): Mark[] {
  const { back, belly, head, wing, bill, legs, more } = feathers(colours)
  const heavy = look.has('heavy')
  const long = look.has('short-tail') ? 0.55 : 1
  return [
    solid(
      limb([
        [16, -24, 16],
        [-26 * long, -14, heavy ? 20 : 16],
        [-76 * long, 0, heavy ? 19 : 12],
      ]),
      heavy ? head : shade(back, -0.2),
      [-1, -2],
      heavy ? [] : [line('M-20 -10h.1M-36 -6h.1M-52 -2h.1M-68 2h.1', GLINT, 5)],
    ),
    ...branch(4, 124),
    taper(bill, [90, -62, heavy ? 12 : 8], [104, -60, heavy ? 9 : 5.5], [114, -53, 2]),
    solid(
      curve([
        [4, -24],
        [24, -40],
        [48, -50],
        [62, -62],
        [74, -74],
        [90, -74],
        [99, -63],
        [94, -51],
        [90, -36],
        [78, -16],
        [54, -4],
        [26, -9],
      ]),
      back,
      [-2, -3],
      [
        patch(belly, [70, -38], [100, -44], [96, 0], [30, 6], [24, -8], [56, -18]),
        ...markings(look, shade(back, -0.35), 30, -36, 66, 36),
        patch(head, [54, -56], [68, -84], [108, -82], [106, -50], [88, -44], [70, -44]),
        patch(more, [74, -54], [104, -58], [98, -32], [78, -30]),
        ...(look.has('stripe') ? [line('M94 -68Q80 -72 64 -60', GLINT, 4)] : []),
      ],
    ),
    solid(
      curve([
        [-30, 0, 'c'],
        [6, -30],
        [34, -44],
        [56, -42],
        [58, -28],
        [34, -10],
        [2, -4],
      ]),
      wing,
      [-1, -3],
    ),
    toes(56, legs),
    dot(87, -63, 4.8, heavy ? '#c8402f' : '#e8c23c'),
    dot(87, -63, 2.8, INK),
    dot(88, -64, 0.9, GLINT),
  ]
}

/** Woodpeckers, clinging to a trunk and propped up on their tails */
export function woodpecker(look: Look, colours: string[]): Mark[] {
  const { back, belly, head, wing, bill, legs, more } = feathers(colours)
  return [
    solid(
      'M96 -134L122 -138L126 22L92 22Z',
      '#7d5a42',
      [-3, 0],
      [line('M104 -126v34M113 -96v40M103 -60v36M114 -34v40', '#5d412f', 2.4)],
    ),
    taper(shade(wing, -0.2), [50, -18, 17], [66, 4, 12], [88, 18, 4]),
    taper(bill, [72, -104, 10], [84, -102, 7], [99, -100, 2.6]),
    solid(
      curve([
        [46, -10],
        [32, -32],
        [32, -62],
        [40, -86],
        [46, -106],
        [60, -118],
        [74, -113],
        [81, -101],
        [75, -88],
        [78, -68],
        [82, -44],
        [74, -20],
        [60, -8],
      ]),
      belly,
      [-2, -3],
      [
        ...(look.has('vent') ? [patch(more, [40, -26], [80, -32], [80, 2], [44, 2])] : []),
        ...markings(look, shade(back, -0.5), 56, -74, 26, 52),
        patch(head, [30, -92], [44, -126], [92, -122], [90, -90], [62, -86], [48, -80]),
        ...(look.has('cheek')
          ? [patch('#f7f1e4', [56, -100], [78, -104], [80, -92], [58, -86])]
          : []),
        ...(look.has('cap')
          ? [patch('#c9322b', [38, -98], [50, -124], [78, -122], [76, -110], [58, -108], [46, -94])]
          : []),
        ...(look.has('nape')
          ? [patch('#c9322b', [34, -90], [40, -108], [52, -104], [50, -88])]
          : []),
      ],
    ),
    line('M70 -98L80 -84', INK, 4),
    solid(
      curve([
        [52, -2, 'c'],
        [30, -28],
        [28, -62],
        [40, -86],
        [56, -80],
        [62, -52],
        [58, -24],
      ]),
      back,
      [-1, -3],
      [
        ...(look.has('flash') ? [dot(49, -62, 7, GLINT, 16)] : []),
        ...(look.has('ladder')
          ? [line('M26 -66h40M26 -54h40M26 -42h40M28 -30h36M32 -18h32', GLINT, 3.4)]
          : []),
        ...(look.has('speckled')
          ? [
              line(
                'M36 -64h.1M46 -70h.1M44 -54h.1M34 -48h.1M50 -42h.1M40 -36h.1M48 -26h.1',
                GLINT,
                3.6,
              ),
            ]
          : []),
      ],
    ),
    line('M76 -56L94 -62M78 -50L95 -50M74 -30L93 -34M74 -26L93 -22', legs, 4),
    ...eyeOn(head, 67, -105, 3),
  ]
}

/** Barbets: a thick neck and a heavy bill with whiskers round it */
export function barbet(look: Look, colours: string[]): Mark[] {
  const { back, belly, head, wing, bill, legs } = feathers(colours)
  return [
    taper(wing, [32, -14, 16], [20, 10, 15], [12, 28, 13]),
    ...branch(-16, 112),
    taper(bill, [78, -80, 17], [94, -77, 12], [105, -70, 3]),
    solid(
      curve([
        [22, -10],
        [20, -38],
        [30, -60],
        [38, -82],
        [52, -96],
        [72, -95],
        [85, -82],
        [84, -66],
        [88, -44],
        [80, -18],
        [60, -3],
        [36, -2],
      ]),
      back,
      [-2, -4],
      [
        patch(belly, [58, -56], [98, -64], [94, -6], [58, 6], [32, 6], [46, -10], [58, -32]),
        ...(look.has('spots') ? markings(look, shade(back, -0.2), 56, -50, 34, 40) : []),
        patch(head, [24, -70], [42, -106], [94, -104], [94, -68], [70, -60], [46, -60]),
        ...(look.has('collar') ? [line('M56 -56Q74 -48 92 -56', INK, 6)] : []),
        ...(look.has('stripe')
          ? [line('M82 -90Q64 -96 42 -76M84 -74Q66 -72 52 -60', GLINT, 4.4)]
          : []),
      ],
    ),
    solid(
      curve([
        [12, 2, 'c'],
        [16, -32],
        [30, -56],
        [50, -56],
        [56, -38],
        [42, -10],
      ]),
      wing,
      [-1, -3],
      [line('M28 -42h.1M40 -48h.1M38 -34h.1M26 -28h.1M36 -20h.1M48 -40h.1M24 -14h.1', GLINT, 4.6)],
    ),
    toes(48, legs, 4.4),
    line('M82 -72l9 3M80 -68l8 6', INK, 1.6),
    ...eyeOn(head, 69, -82, 3.4),
  ]
}

/** Swallows and martins, on the wing */
export function swallow(look: Look, colours: string[]): Mark[] {
  const { back, belly, head, wing, bill, more } = feathers(colours)
  const long = look.has('streamers') ? 1 : 0.15
  return [
    solid(
      curve([
        [66, -66],
        [82, -94],
        [84, -126],
        [74, -160, 'c'],
        [104, -126],
        [108, -94],
        [92, -66],
      ]),
      shade(wing, -0.2),
      [-1, -2],
    ),
    taper(wing, [20, -56, 11], [-10, -58, 7], [-24 - 46 * long, -66, 1.5]),
    taper(wing, [20, -52, 11], [-8, -46, 7], [-22 - 42 * long, -36, 1.5]),
    taper(bill, [110, -63, 6], [117, -61, 3], [121, -59, 1.4]),
    solid(
      curve([
        [6, -54],
        [28, -66],
        [60, -76],
        [86, -80],
        [106, -75],
        [114, -64],
        [106, -53],
        [84, -43],
        [52, -39],
        [24, -46],
      ]),
      back,
      [-2, -3],
      [
        patch(belly, [14, -46], [50, -54], [92, -58], [122, -58], [116, -30], [20, -30]),
        ...(look.has('bib')
          ? [
              patch(more, [90, -60], [122, -66], [118, -46], [98, -42]),
              line('M90 -62Q88 -48 96 -38', back, 5),
            ]
          : []),
        ...(look.has('rump') ? [patch(GLINT, [10, -66], [30, -72], [34, -54], [14, -50])] : []),
        patch(head, [88, -86], [122, -84], [122, -66], [102, -64], [90, -66]),
      ],
    ),
    solid(
      curve([
        [84, -70],
        [74, -98],
        [50, -122],
        [6, -146, 'c'],
        [22, -114],
        [34, -90],
        [50, -62],
        [70, -58],
      ]),
      wing,
      [-2, -2],
      [line('M14 -138Q40 -104 54 -66M30 -132Q54 -104 64 -68', shade(wing, -0.25), 2)],
    ),
    ...eyeOn(head, 103, -67, 2.8),
  ]
}

/** Swifts, which hardly ever land: a sickle with a bird in the middle */
export function swift(look: Look, colours: string[]): Mark[] {
  const { back, belly, head, wing, bill, more } = feathers(colours)
  return [
    solid(
      curve([
        [62, -62],
        [74, -94],
        [70, -128],
        [44, -166, 'c'],
        [88, -130],
        [94, -94],
        [82, -62],
      ]),
      shade(wing, -0.18),
      [-1, -2],
    ),
    solid(
      curve([
        [18, -56],
        [-14, -64],
        [-38, -74, 'c'],
        [-20, -56],
        [-40, -40, 'c'],
        [-10, -46],
        [18, -48],
      ]),
      wing,
      [-1, -2],
    ),
    taper(bill, [100, -60, 6], [106, -58, 3.6], [109, -56, 1.5]),
    solid(
      curve([
        [4, -54],
        [28, -65],
        [60, -72],
        [86, -73],
        [102, -66],
        [104, -57],
        [94, -48],
        [62, -42],
        [28, -46],
      ]),
      back,
      [-2, -3],
      [
        patch(belly, [14, -48], [50, -54], [88, -54], [84, -34], [20, -36]),
        patch(head, [82, -80], [112, -78], [110, -50], [88, -52]),
        patch(more, [84, -56], [108, -58], [102, -42], [86, -42]),
        ...(look.has('rump') ? [patch(GLINT, [8, -68], [28, -72], [32, -54], [12, -50])] : []),
      ],
    ),
    solid(
      curve([
        [80, -62],
        [68, -84],
        [34, -100],
        [-34, -104, 'c'],
        [18, -84],
        [44, -60],
        [62, -52],
      ]),
      wing,
      [-2, -2],
      [line('M-20 -101Q34 -88 62 -62', shade(wing, -0.25), 2)],
    ),
    ...eyeOn(head, 94, -62, 2.6),
  ]
}

/** Sunbirds: tiny, shining, and all bill */
export function sunbird(look: Look, colours: string[]): Mark[] {
  const { back, belly, head, wing, bill, legs, more } = feathers(colours)
  return [
    ...(look.has('streamers')
      ? [line('M26 12Q16 46 0 72M31 12Q26 46 14 76', shade(wing, -0.15), 4)]
      : []),
    taper(wing, [36, -14, 12], [26, 6, 10], [20, 22, 8]),
    ...branch(-10, 104),
    taper(bill, [74, -81, 7], [98, -82, 4.4], [120, -64, 1.3]),
    solid(
      curve([
        [28, -8],
        [28, -32],
        [40, -52],
        [44, -72],
        [54, -88],
        [69, -89],
        [80, -78],
        [76, -64],
        [78, -46],
        [72, -22],
        [56, -5],
        [38, -2],
      ]),
      back,
      [-2, -3],
      [
        patch(belly, [54, -46], [88, -54], [86, -8], [54, 6], [34, 6], [46, -12], [56, -28]),
        patch(head, [32, -60], [42, -98], [88, -98], [88, -56], [68, -48], [48, -50]),
        ...(more === back ? [] : [line('M50 -49Q66 -40 84 -49', more, 7)]),
      ],
    ),
    solid(
      curve([
        [18, 2, 'c'],
        [26, -28],
        [38, -48],
        [52, -46],
        [54, -30],
        [42, -8],
      ]),
      wing,
      [-1, -3],
    ),
    toes(48, legs, 3),
    ...eyeOn(head, 67, -78, 3.2),
  ]
}

/** Crows, jackdaws, magpies and jays: strong legs, a strong bill and a knowing look */
export function crow(look: Look, colours: string[]): Mark[] {
  const { back, belly, head, wing, bill, legs } = feathers(colours)
  const reach = 30 * look.size('bill', 1)
  const fine = look.has('fine')
  const tail: Joint[] = look.has('long-tail')
    ? [
        [16, -40, 17],
        [-36, -30, 14],
        [-96, -16, 5],
      ]
    : [
        [16, -40, 20],
        [-14, -32, 20],
        [-38, -24, 17],
      ]
  return [
    taper(shade(wing, -0.1), ...tail),
    ...feet([50, 66], -26, legs, 5.4, 16),
    taper(
      bill,
      [98, -90, fine ? 10 : 15],
      [102 + reach * 0.55, -87, fine ? 6 : 11],
      [102 + reach, look.has('bare') ? -82 : fine ? -77 : -79, 2],
    ),
    solid(
      curve([
        [2, -38],
        [24, -54],
        [50, -63],
        [64, -76],
        [72, -94],
        [86, -104],
        [101, -100],
        [108, -89],
        [101, -77],
        [102, -58],
        [94, -36],
        [70, -22],
        [42, -21],
        [16, -28],
      ]),
      back,
      [-2, -4],
      [
        patch(belly, [68, -62], [110, -72], [108, -16], [40, -10], [56, -28], [72, -44]),
        patch(head, [52, -76], [68, -112], [116, -112], [114, -76], [100, -64], [84, -66]),
        ...(look.has('collar') ? [line('M56 -72Q72 -62 78 -70', GLINT, 9)] : []),
        ...(look.has('nape')
          ? [patch(shade(head, 0.45), [60, -80], [68, -102], [82, -96], [78, -72])]
          : []),
        ...(look.has('bare') ? [dot(104, -88, 12, bill, 9)] : []),
        ...(look.has('moustache') ? [line('M98 -84L90 -72', INK, 7)] : []),
      ],
    ),
    solid(
      curve([
        [-26, -28, 'c'],
        [6, -47],
        [40, -59],
        [66, -55],
        [70, -40],
        [44, -28],
        [6, -27],
      ]),
      wing,
      [-1, -4],
      [
        ...(look.has('flash') ? [patch(GLINT, [30, -62], [62, -62], [60, -50], [34, -48])] : []),
        ...(look.has('patch')
          ? [
              fill('M30 -42h34v12h-34z', '#3f8fd0'),
              line('M35 -42v12M42 -42v12M49 -42v12M56 -42v12', INK, 2),
              fill('M-8 -40h34v9h-34z', GLINT),
            ]
          : []),
        line('M-10 -32Q26 -34 54 -44', shade(wing, 0.16), 2),
      ],
    ),
    ...(look.has('moustache') || look.has('bare') || fine
      ? []
      : [line('M102 -95L112 -92', shade(head, -0.3), 5)]),
    ...eyeOn(head, 93, -91, 3.2),
  ]
}
