import { solid } from './limbs.ts'
import type { Look } from './look.ts'
import { curve, dot, fill, type Joint, limb, line, type Mark, shade } from './pen.ts'
import {
  eyeOn,
  feathers,
  feet,
  GLINT,
  INK,
  markings,
  patch,
  ripples,
  stilts,
  taper,
} from './plumage.ts'

/** Storks: a straight thick neck, and a bill like a pair of garden shears */
export function stork(look: Look, colours: string[]): Mark[] {
  const { back, belly, head, wing, bill, legs } = feathers(colours)
  const reach = 62 * look.size('bill', 1)
  const open = look.has('open')
  const from = 104
  const beak: Mark[] = open
    ? [
        line(`M104 -170Q${from + reach * 0.5} -172 ${from + reach} -150`, bill, 6),
        line(`M104 -163Q${from + reach * 0.45} -146 ${from + reach} -148`, shade(bill, -0.2), 5),
      ]
    : [
        solid(
          limb([
            [102, -167, 15],
            [from + reach * 0.5, -161, 10],
            [from + reach, -152, 1.8],
          ]),
          bill,
          [-1, -2],
          look.has('saddle')
            ? [fill(`M${from + reach * 0.3} -190h${reach * 0.24}v40h${-reach * 0.24}z`, INK)]
            : [],
        ),
      ]
  return [
    ...stilts([54, 68], -82, legs, 5, 16),
    taper(wing, [22, -98, 20], [0, -88, 15], [-18, -80, 6]),
    ...beak,
    ...(look.has('saddle')
      ? [fill(`M102 -175Q114 -181 ${from + reach * 0.3} -169L104 -168Z`, '#f0c030')]
      : []),
    taper(head, [80, -106, 32], [92, -128, 19], [92, -150, 14], [95, -166, 17]),
    solid(
      curve([
        [8, -96],
        [28, -116],
        [60, -126],
        [86, -124],
        [100, -108],
        [94, -90],
        [70, -76],
        [34, -78],
      ]),
      belly,
      [-2, -4],
    ),
    solid(
      curve([
        [-16, -84, 'c'],
        [12, -108],
        [42, -122],
        [72, -120],
        [82, -106],
        [62, -92],
        [26, -84],
      ]),
      back,
      [-2, -4],
      [fill('M-20 -96L34 -104L66 -92L60 -70H-20Z', wing)],
    ),
    ...(look.has('face') ? [dot(104, -167, 7, bill, 7)] : []),
    ...eyeOn(head, 98, -169, 3),
  ]
}

/** Herons, egrets and bitterns: a neck folded in an S, and a dagger at the end of it */
export function heron(look: Look, colours: string[]): Mark[] {
  const { back, belly, head, wing, bill, legs } = feathers(colours)
  const hunched = look.has('hunched')
  const leg = 76 * look.size('leg', 1)
  const up = -leg
  const reach = 44 * look.size('bill', 1)
  const [hx, hy] = hunched ? [100, up - 66] : [100, up - 100]
  const neck: Joint[] = hunched
    ? [
        [78, up - 24, 34],
        [92, up - 40, 27],
        [90, up - 54, 23],
        [hx, hy, 18],
      ]
    : [
        [74, up - 22, 27],
        [100, up - 36, 15],
        [94, up - 58, 11],
        [82, up - 78, 10],
        [88, up - 96, 11],
        [hx, hy, 13],
      ]
  return [
    ...stilts([50, 62], up + 6, legs, 4.4, 17),
    taper(wing, [20, up - 18, 16], [2, up - 6, 11], [-8, up + 2, 4]),
    taper(bill, [hx + 4, hy, 11], [hx + 8 + reach * 0.5, hy + 2, 7], [hx + 8 + reach, hy + 5, 1.4]),
    ...(look.has('plume')
      ? [
          line(
            `M${hx - 4} ${hy - 4}Q${hx - 22} ${hy - 4} ${hx - 36} ${hy + 12}M${hx - 4} ${hy - 6}Q${hx - 20} ${hy - 12} ${hx - 38} ${hy}`,
            shade(head, -0.35),
            2.8,
          ),
        ]
      : []),
    solid(
      limb(neck),
      head,
      [-1, -2],
      look.has('streaks')
        ? [
            line(
              `M100 ${up - 20}L98 ${up - 52}M92 ${up - 24}L88 ${up - 54}`,
              shade(head, -0.5),
              2.6,
            ),
          ]
        : [],
    ),
    solid(
      curve([
        [4, up - 12],
        [22, up - 34],
        [50, up - 44],
        [76, up - 40],
        [88, up - 26],
        [78, up - 8],
        [50, up + 2],
        [22, up],
      ]),
      belly,
      [-2, -4],
      look.has('streaks')
        ? markings(
            { ...look, has: (word) => word === 'spots' },
            shade(back, -0.45),
            20,
            up - 40,
            64,
            40,
          )
        : [],
    ),
    solid(
      curve([
        [-10, up, 'c'],
        [6, up - 24],
        [34, up - 42],
        [64, up - 42],
        [72, up - 28],
        [48, up - 14],
        [18, up - 6],
      ]),
      back,
      [-2, -4],
      [fill(`M-14 ${up - 14}L40 ${up - 22}L60 ${up - 10}L40 ${up + 8}H-14Z`, wing)],
    ),
    solid(
      limb([
        [hx - 12, hy, 14],
        [hx - 1, hy - 1, 15],
        [hx + 10, hy + 1, 9],
      ]),
      head,
      [-1, -2],
      look.has('cap')
        ? [fill(`M${hx - 24} ${hy + 2}L${hx + 14} ${hy - 4}V${hy - 14}H${hx - 24}Z`, INK)]
        : [],
    ),
    ...eyeOn(head, hx + 3, hy - 2, 2.8),
  ]
}

/** Cranes: a long straight neck, a short bill and a bustle of drooping plumes */
export function crane(look: Look, colours: string[]): Mark[] {
  const { back, belly, head, wing, bill, legs } = feathers(colours)
  const crown: Mark[] = []
  if (look.has('crown')) {
    let rays = ''
    for (let i = 0; i < 15; i++) {
      const turn = Math.PI * (1.0 + (i / 14) * 0.62)
      rays += `M94 -186L${94 + Math.cos(turn) * 32} ${-186 + Math.sin(turn) * 32}`
    }
    crown.push(line(rays, '#e2b23c', 2.4))
  }
  return [
    ...stilts([54, 68], -84, legs, 5, 15),
    ...crown,
    taper(bill, [102, -181, 9], [116, -179, 6], [130, -175, 1.6]),
    taper(head, [80, -108, 30], [92, -132, 15], [92, -158, 11], [96, -180, 13]),
    solid(
      curve([
        [10, -92],
        [26, -112],
        [56, -124],
        [84, -122],
        [98, -106],
        [90, -90],
        [66, -78],
        [32, -78],
      ]),
      belly,
      [-2, -4],
    ),
    solid(
      curve([
        [-4, -70, 'c'],
        [-10, -92],
        [12, -114],
        [46, -124],
        [74, -120],
        [82, -106],
        [60, -92],
        [30, -88],
      ]),
      back,
      [-2, -4],
      look.has('crown') ? [fill('M6 -104L70 -100L52 -84L8 -90Z', GLINT)] : [],
    ),
    solid(
      curve([
        [30, -100],
        [6, -106],
        [-14, -92],
        [-22, -62, 'c'],
        [-8, -74],
        [-6, -56, 'c'],
        [6, -72],
        [12, -58, 'c'],
        [20, -80],
      ]),
      wing,
      [-1, -3],
    ),
    solid(
      limb([
        [88, -182, 15],
        [97, -184, 16],
        [106, -181, 9],
      ]),
      head,
      [-1, -2],
      look.has('crown')
        ? [dot(96, -179, 7, '#f6f2ea', 6), dot(98, -190, 11, INK, 6)]
        : [
            patch(GLINT, [84, -184], [94, -182], [90, -170], [82, -172]),
            dot(95, -191, 6, '#c8322c', 3),
          ],
    ),
    ...(look.has('crown') ? [dot(101, -172, 3.4, '#c8322c', 5)] : []),
    ...eyeOn(head, 101, -185, 2.6),
  ]
}

/** Ibises, with a bill like a sickle, and spoonbills, with one like a spoon */
export function ibis(look: Look, colours: string[]): Mark[] {
  const { back, belly, head, wing, bill, legs } = feathers(colours)
  const leg = 54 * look.size('leg', 1)
  const up = -leg
  const spoon = look.has('spoon')
  return [
    ...stilts([54, 68], up + 6, legs, 5, 15),
    taper(wing, [22, up - 22, 20], [2, up - 14, 17], [-14, up - 6, 12]),
    ...(look.has('crest')
      ? [fill(`M92 ${up - 88}Q72 ${up - 92} 62 ${up - 72}Q78 ${up - 76} 92 ${up - 74}Z`, head)]
      : []),
    ...(spoon
      ? [
          line(`M104 ${up - 82}L140 ${up - 64}`, bill, 8),
          dot(146, up - 61, 12, bill, 8),
          dot(147, up - 61, 6, shade(bill, 0.35), 3.4),
        ]
      : [taper(bill, [102, up - 82, 11], [126, up - 80, 8], [146, up - 66, 5], [154, up - 48, 2])]),
    taper(head, [80, up - 28, 30], [98, up - 44, 17], [94, up - 64, 12], [98, up - 80, 15]),
    solid(
      curve([
        [6, up - 18],
        [24, up - 40],
        [54, up - 50],
        [82, up - 46],
        [96, up - 30],
        [86, up - 10],
        [56, up + 2],
        [24, up - 2],
      ]),
      belly,
      [-2, -4],
    ),
    solid(
      curve([
        [-14, up - 6, 'c'],
        [10, up - 32],
        [40, up - 46],
        [70, up - 44],
        [80, up - 30],
        [58, up - 14],
        [22, up - 8],
      ]),
      back,
      [-2, -4],
      look.has('sheen')
        ? [patch(wing, [30, up - 40], [60, up - 40], [62, up - 28], [34, up - 24])]
        : look.has('bustle')
          ? [fill(`M-20 ${up - 30}H24L34 ${up}H-20Z`, INK)]
          : [fill(`M-20 ${up - 20}L30 ${up - 26}L60 ${up - 14}L40 ${up + 8}H-20Z`, wing)],
    ),
    solid(
      limb([
        [90, up - 83, 16],
        [99, up - 84, 17],
        [107, up - 81, 11],
      ]),
      head,
      [-1, -2],
    ),
    ...eyeOn(head, 101, up - 85, 2.8),
  ]
}

/** Bustards: heavy walkers with a thick neck, carried level */
export function bustard(look: Look, colours: string[]): Mark[] {
  const { back, belly, head, wing, bill, legs } = feathers(colours)
  const neck = look.size('neck', 1)
  const top = -94 - 54 * neck
  return [
    ...stilts([56, 72], -56, legs, 6, 12),
    taper(wing, [24, -78, 24], [-4, -76, 22], [-24, -70, 15]),
    taper(bill, [104, top + 2, 10], [116, top + 4, 7], [126, top + 8, 2]),
    ...(look.has('crest')
      ? [
          fill(
            `M100 ${top - 8}Q80 ${top - 12} 66 ${top + 6}Q84 ${top + 6} 98 ${top + 6}Z`,
            shade(head, -0.45),
          ),
        ]
      : []),
    solid(
      limb([
        [82, -84, 38],
        [96, -104, 24 * Math.sqrt(neck)],
        [96, top + 20, 15],
        [100, top + 2, 15],
      ]),
      head,
      [-1, -3],
      look.has('stripe') ? [line(`M104 ${top + 8}Q104 -110 108 -84`, INK, 7)] : [],
    ),
    solid(
      curve([
        [4, -76],
        [24, -98],
        [56, -106],
        [90, -102],
        [106, -84],
        [96, -62],
        [64, -48],
        [26, -54],
      ]),
      belly,
      [-2, -4],
    ),
    solid(
      curve([
        [-12, -72, 'c'],
        [14, -96],
        [48, -106],
        [80, -100],
        [88, -84],
        [62, -70],
        [22, -66],
      ]),
      back,
      [-2, -4],
      [
        line(
          'M16 -84l8 5M32 -92l8 5M48 -94l8 5M62 -90l8 5M28 -78l8 5M44 -82l8 5M58 -80l8 5',
          shade(back, -0.4),
          2.6,
        ),
        ...(look.has('flash')
          ? [line('M6 -70Q40 -66 76 -78', GLINT, 6), line('M20 -74h.1M36 -72h.1M52 -74h.1', INK, 5)]
          : []),
      ],
    ),
    solid(
      limb([
        [92, top + 1, 15],
        [101, top, 16],
        [109, top + 3, 9],
      ]),
      head,
      [-1, -2],
      look.has('crest') ? [line(`M88 ${top + 1}L112 ${top - 3}`, shade(head, 0.5), 2.6)] : [],
    ),
    ...eyeOn(head, 103, top - 1, 2.8),
  ]
}

/** A secretarybird: an eagle on stilts, in black shorts, with pens behind its ears */
export function secretarybird(_look: Look, colours: string[]): Mark[] {
  const { back, belly, head, wing, bill, legs } = feathers(colours)
  const neck = belly
  return [
    line('M20 -108Q-20 -92 -54 -62', shade(back, -0.2), 7),
    line('M16 -112Q-20 -102 -44 -84', wing, 8),
    ...stilts([54, 70], -84, legs, 6, 15),
    taper(wing, [56, -98, 32], [54, -78, 21], [51, -56, 11]),
    taper(wing, [70, -98, 32], [70, -78, 21], [67, -56, 11]),
    line('M92 -184L62 -194M90 -180L58 -182M90 -176L58 -168M90 -170L62 -156', wing, 5),
    taper(neck, [80, -116, 36], [94, -138, 21], [92, -160, 16], [96, -176, 18]),
    solid(
      curve([
        [10, -108],
        [26, -126],
        [56, -136],
        [84, -134],
        [100, -118],
        [92, -100],
        [66, -90],
        [32, -92],
      ]),
      belly,
      [-2, -4],
    ),
    solid(
      curve([
        [-8, -96, 'c'],
        [12, -120],
        [42, -134],
        [74, -130],
        [82, -116],
        [60, -102],
        [26, -96],
      ]),
      back,
      [-2, -4],
      [fill('M-14 -112L30 -112L62 -100L50 -84H-14Z', wing)],
    ),
    solid(
      curve([
        [106, -186],
        [118, -184],
        [125, -172, 'c'],
        [115, -176],
        [106, -175],
      ]),
      bill,
      [-1, -1],
    ),
    solid(
      curve([
        [82, -178],
        [86, -192],
        [98, -197],
        [109, -190],
        [111, -179],
        [102, -171],
        [88, -169],
      ]),
      neck,
      [-1, -2],
      [patch(head, [94, -192], [116, -194], [116, -172], [100, -172])],
    ),
    line('M96 -191L108 -187', shade(head, -0.5), 2.6),
    ...eyeOn(head, 102, -184, 3),
  ]
}

/** A hamerkop, whose crest and bill make its head a hammer */
export function hamerkop(_look: Look, colours: string[]): Mark[] {
  const { back, belly, head, wing, bill, legs } = feathers(colours)
  return [
    ...stilts([54, 68], -42, legs, 5, 15),
    solid(
      limb([
        [24, -58, 20],
        [2, -50, 18],
        [-16, -44, 16],
      ]),
      wing,
      [-1, -2],
      [line('M-4 -66L2 -36M-14 -60L-8 -34', shade(wing, -0.4), 3)],
    ),
    taper(bill, [102, -101, 16], [124, -98, 12], [142, -90, 2.4]),
    solid(
      curve([
        [104, -114],
        [84, -118],
        [60, -116],
        [44, -108, 'c'],
        [62, -100],
        [84, -92],
        [104, -94],
      ]),
      shade(head, -0.1),
      [-1, -3],
    ),
    solid(
      curve([
        [6, -54],
        [26, -74],
        [54, -84],
        [74, -92],
        [84, -108],
        [100, -114],
        [112, -106],
        [110, -94],
        [100, -86],
        [100, -68],
        [88, -48],
        [58, -36],
        [26, -40],
      ]),
      belly,
      [-2, -4],
      [patch(head, [68, -90], [82, -120], [120, -118], [116, -88], [94, -80])],
    ),
    solid(
      curve([
        [-10, -42, 'c'],
        [14, -66],
        [44, -79],
        [72, -76],
        [80, -62],
        [56, -48],
        [22, -43],
      ]),
      back,
      [-2, -4],
      [line('M4 -50Q36 -52 66 -66', shade(back, -0.25), 2.4)],
    ),
    ...eyeOn(head, 101, -103, 3),
  ]
}

/** A jacana, with toes long enough to walk on lily pads */
export function jacana(_look: Look, colours: string[]): Mark[] {
  const { back, belly, head, wing, bill, legs } = feathers(colours)
  const foot = (x: number, tint: string) =>
    line(
      `M${x} -40L${x - 6} -22L${x} -2M${x - 26} -1L${x} -3L${x + 34} -1M${x} -3L${x + 26} -8`,
      tint,
      3.6,
    )
  return [
    dot(64, 3, 62, '#4f8f4a', 7),
    foot(50, shade(legs, -0.2)),
    foot(66, legs),
    taper(wing, [18, -52, 14], [4, -50, 11], [-6, -46, 6]),
    taper(bill, [100, -98, 9], [112, -95, 6], [122, -90, 2]),
    solid(
      curve([
        [6, -52],
        [24, -68],
        [52, -74],
        [70, -82],
        [78, -100],
        [90, -111],
        [104, -106],
        [107, -94],
        [99, -84],
        [98, -66],
        [84, -46],
        [54, -36],
        [24, -40],
      ]),
      belly,
      [-2, -4],
      [
        patch(head, [66, -78], [76, -116], [114, -114], [112, -84], [104, -68], [84, -68]),
        patch(INK, [66, -72], [74, -98], [84, -114], [92, -108], [84, -92], [78, -72]),
      ],
    ),
    solid(
      curve([
        [-4, -46, 'c'],
        [16, -64],
        [44, -72],
        [70, -68],
        [76, -54],
        [52, -42],
        [20, -41],
      ]),
      back,
      [-2, -4],
    ),
    patch(bill, [90, -112], [102, -110], [108, -98], [98, -101]),
    ...eyeOn(head, 95, -97, 3),
  ]
}

/** Plovers, lapwings and thick-knees: a round head, a big eye and a short bill */
export function plover(look: Look, colours: string[]): Mark[] {
  const { back, belly, head, wing, bill, legs, more } = feathers(colours)
  const up = -38 * look.size('leg', 1)
  const reach = 15 * look.size('bill', 1)
  return [
    ...stilts([52, 65], up + 6, legs, 4, 12),
    taper(wing, [18, up - 18, 15], [-4, up - 14, 13], [-20, up - 10, 9]),
    ...(look.has('crest')
      ? [
          line(
            `M82 ${up - 74}Q66 ${up - 84} 62 ${up - 104}M78 ${up - 72}Q64 ${up - 78} 54 ${up - 92}`,
            INK,
            3.4,
          ),
        ]
      : []),
    taper(bill, [99, up - 62, 8], [103 + reach * 0.5, up - 61, 6], [103 + reach, up - 58, 2.4]),
    solid(
      curve([
        [4, up - 18],
        [24, up - 35],
        [50, up - 43],
        [66, up - 52],
        [72, up - 68],
        [84, up - 78],
        [98, up - 75],
        [105, up - 63],
        [99, up - 51],
        [98, up - 34],
        [84, up - 11],
        [54, up],
        [24, up - 6],
      ]),
      belly,
      [-2, -4],
      [
        patch(
          head,
          [62, up - 52],
          [68, up - 86],
          [110, up - 86],
          [110, up - 56],
          [98, up - 47],
          [78, up - 44],
        ),
        ...(look.has('bib')
          ? [
              patch(
                more,
                [68, up - 52],
                [88, up - 56],
                [108, up - 58],
                [108, up - 28],
                [78, up - 28],
              ),
            ]
          : []),
        ...(look.has('face')
          ? [patch(GLINT, [82, up - 62], [110, up - 66], [106, up - 50], [90, up - 52])]
          : []),
        ...(look.has('mask') ? [line(`M70 ${up - 62}L106 ${up - 62}`, INK, 9)] : []),
        ...(look.has('collar')
          ? [
              line(`M66 ${up - 50}Q82 ${up - 40} 104 ${up - 50}`, GLINT, 6),
              line(`M62 ${up - 44}Q82 ${up - 32} 106 ${up - 43}`, INK, 7),
            ]
          : []),
        ...(look.has('ring')
          ? [line(`M72 ${up - 76}Q86 ${up - 82} 102 ${up - 74}`, GLINT, 5)]
          : []),
        ...(look.has('streaks')
          ? [
              line(
                `M76 ${up - 42}v8M84 ${up - 40}v8M92 ${up - 42}v8M80 ${up - 28}v7M88 ${up - 28}v7`,
                shade(back, -0.35),
                2.2,
              ),
            ]
          : []),
        ...(look.has('white-head')
          ? [patch(GLINT, [60, up - 50], [66, up - 66], [84, up - 60], [84, up - 44])]
          : []),
      ],
    ),
    solid(
      curve([
        [-16, up - 10, 'c'],
        [14, up - 33],
        [44, up - 42],
        [68, up - 38],
        [72, up - 26],
        [48, up - 13],
        [14, up - 11],
      ]),
      back,
      [-2, -3],
      [
        fill(`M-20 ${up - 20}L20 ${up - 20}L44 ${up - 8}L20 ${up}H-20Z`, wing),
        ...(look.has('speckled')
          ? markings(
              { ...look, has: (word) => word === 'spots' },
              shade(back, -0.5),
              8,
              up - 42,
              60,
              32,
            )
          : []),
      ],
    ),
    ...(look.has('mask')
      ? eyeOn('#241f2b', 91, up - 64, 3.4)
      : eyeOn(head, 91, up - 64, look.has('big-eye') ? 5 : 3.8)),
    ...(look.has('big-eye') ? [line(`M84 ${up - 70}L102 ${up - 70}`, shade(back, -0.5), 2.4)] : []),
  ]
}

/** Geese, standing on grass: a deep body, a strong neck and a wedge of a bill */
export function goose(look: Look, colours: string[]): Mark[] {
  const { back, belly, head, wing, bill, legs } = feathers(colours)
  const neck = look.size('neck', 1)
  const top = -74 - 56 * neck
  return [
    ...feet([58, 76], -32, legs, 6.5, 18, true),
    taper(INK, [22, -50, 18], [2, -50, 14], [-12, -48, 7]),
    taper(bill, [108, top + 2, 15], [122, top + 5, 10], [131, top + 8, 5]),
    taper(head, [90, -62, 42], [104, -82, 24], [100, top + 24, 17], [104, top + 4, 19]),
    solid(
      curve([
        [6, -46],
        [26, -68],
        [60, -76],
        [94, -74],
        [114, -58],
        [108, -36],
        [80, -23],
        [44, -22],
        [18, -32],
      ]),
      belly,
      [-2, -5],
      [
        patch(GLINT, [0, -56], [26, -46], [40, -30], [34, -10], [0, -20]),
        ...(look.has('barred')
          ? [line('M46 -46v20M56 -44v20M66 -42v18M76 -40v16', shade(belly, -0.22), 3)]
          : []),
      ],
    ),
    solid(
      curve([
        [-16, -48, 'c'],
        [18, -66],
        [52, -74],
        [84, -70],
        [94, -56],
        [72, -42],
        [28, -42],
      ]),
      back,
      [-2, -4],
      [
        line(
          'M30 -76Q38 -58 32 -40M46 -78Q54 -60 48 -40M62 -78Q70 -60 64 -40M78 -76Q84 -60 80 -44',
          shade(back, 0.28),
          2.6,
        ),
        fill('M-20 -60L14 -58L44 -46L30 -34H-20Z', wing),
        ...(look.has('flash') ? [patch(GLINT, [56, -72], [88, -70], [88, -56], [60, -54])] : []),
      ],
    ),
    solid(
      curve([
        [92, top + 8],
        [92, top - 6],
        [104, top - 11],
        [116, top - 5],
        [118, top + 7],
        [108, top + 14],
        [98, top + 15],
      ]),
      head,
      [-1, -2],
      [
        ...(look.has('chin')
          ? [patch(GLINT, [97, top + 2], [107, top + 1], [110, top + 18], [96, top + 18])]
          : []),
        ...(look.has('face')
          ? [patch(GLINT, [99, top - 8], [122, top - 10], [122, top + 16], [102, top + 14])]
          : []),
        ...(look.has('mask') ? [dot(107, top - 1, 8, shade(head, -0.5), 7)] : []),
      ],
    ),
    ...eyeOn(look.has('face') || look.has('chin') ? '#888888' : head, 107, top - 2, 2.8),
  ]
}

/** Coots: a round black bird with a white shield on its face */
export function coot(look: Look, colours: string[]): Mark[] {
  const { back, belly, head, wing, bill } = feathers(colours)
  return [
    taper(back, [22, -18, 20], [4, -14, 13], [-6, -9, 5]),
    taper(bill, [106, -56, 11], [117, -53, 7], [124, -49, 2.6]),
    ...(look.has('knobs') ? [dot(98, -79, 4.6, '#b32a2a'), dot(106, -77, 4.6, '#b32a2a')] : []),
    solid(
      curve([
        [4, -12],
        [18, -34],
        [46, -44],
        [70, -44],
        [80, -58],
        [88, -72],
        [101, -74],
        [111, -64],
        [109, -50],
        [101, -40],
        [104, -22],
        [92, -3],
        [54, 1],
        [20, -1],
      ]),
      belly,
      [-2, -4],
      [patch(head, [72, -46], [84, -82], [118, -80], [116, -44], [96, -32], [80, -34])],
    ),
    solid(
      curve([
        [6, -14],
        [24, -33],
        [50, -40],
        [72, -34],
        [78, -20],
        [54, -9],
        [24, -7],
      ]),
      wing,
      [-2, -3],
    ),
    solid(
      curve([
        [101, -74],
        [110, -70],
        [113, -56],
        [106, -52],
        [101, -62],
      ]),
      bill,
      [-1, -1],
    ),
    dot(95, -61, 3.6, '#b8342c'),
    dot(95, -61, 2, INK),
    ripples(-6, 6),
  ]
}

/** Grebes: a thin neck, a fluffy stern and no tail to speak of */
export function grebe(look: Look, colours: string[]): Mark[] {
  const { back, belly, head, wing, bill, more } = feathers(colours)
  const neck = look.size('neck', 1)
  const top = -36 - 52 * neck
  return [
    taper(bill, [104, top, 8], [118, top + 1, 5.5], [130, top + 3, 1.5]),
    solid(
      limb([
        [92, -18, 30],
        [104, -34, 17],
        [96, top + 20, 13],
        [99, top + 4, 16],
      ]),
      belly,
      [-1, -2],
      [fill(`M70 ${top - 10}H98L94 -30L86 0H60Z`, back)],
    ),
    solid(
      curve([
        [6, -22],
        [22, -36],
        [56, -40],
        [90, -34],
        [108, -20],
        [98, -3],
        [54, 1],
        [16, -2],
        [8, -10],
      ]),
      back,
      [-2, -4],
      [patch(wing, [14, -16], [60, -18], [100, -12], [96, 6], [14, 6])],
    ),
    line('M10 -28l-8 -3M8 -22l-9 0M9 -15l-7 3', back, 4),
    ...(look.has('ruff')
      ? [
          solid(
            curve([
              [90, top - 2],
              [84, top + 10],
              [88, top + 24],
              [102, top + 20],
              [108, top + 8],
              [102, top],
            ]),
            head,
            [-1, -2],
          ),
          fill(`M102 ${top - 8}L82 ${top - 22}L90 ${top - 8}L74 ${top - 8}L94 ${top + 4}Z`, INK),
        ]
      : []),
    solid(
      limb([
        [92, top, 17],
        [101, top, 17],
        [109, top + 1, 9],
      ]),
      look.has('ruff') ? belly : back,
      [-1, -2],
      look.has('ruff')
        ? [fill(`M80 ${top - 12}H116V${top - 5}H80Z`, INK)]
        : [patch(more, [88, top + 2], [112, top + 2], [108, top + 14], [90, top + 14])],
    ),
    ...(look.has('ruff') ? [] : [dot(109, top + 4, 2.6, '#f0e3a8')]),
    ...eyeOn(back, 104, top - 1, 2.6),
    ripples(-6, 6),
  ]
}

/** Divers, low in the water like a submarine */
export function diver(look: Look, colours: string[]): Mark[] {
  const { back, belly, head, wing, bill, more } = feathers(colours)
  return [
    taper(back, [20, -14, 18], [0, -10, 12], [-12, -5, 5]),
    taper(
      bill,
      [122, look.has('tilted') ? -74 : -70, 10],
      [140, look.has('tilted') ? -78 : -70, 7],
      [158, look.has('tilted') ? -84 : -67, 1.6],
    ),
    solid(
      limb([
        [108, -14, 32],
        [124, -32, 22],
        [112, -52, 19],
        [114, -68, 21],
      ]),
      head,
      [-1, -3],
      [
        patch(more, [116, -58], [126, -56], [136, -34], [128, -20], [118, -36]),
        line('M100 -36L116 -6M106 -34L122 -6', GLINT, 2),
      ],
    ),
    solid(
      curve([
        [2, -12],
        [22, -28],
        [60, -34],
        [98, -32],
        [126, -20],
        [122, -4],
        [70, 1],
        [18, -1],
      ]),
      back,
      [-2, -4],
      [
        patch(belly, [92, -14], [134, -24], [134, 6], [60, 6], [70, -4]),
        ...(look.has('checks')
          ? [
              line(
                'M34 -28v16M42 -29v17M50 -30v18M58 -30v18M78 -30v16M86 -29v15M94 -28v14',
                GLINT,
                3.4,
              ),
              line('M28 -20H100', wing, 3),
            ]
          : []),
        ...(look.has('speckled')
          ? [
              line(
                'M30 -22h.1M42 -26h.1M54 -22h.1M66 -27h.1M78 -22h.1M90 -25h.1M48 -15h.1M72 -15h.1',
                GLINT,
                2.6,
              ),
            ]
          : []),
      ],
    ),
    solid(
      curve([
        [100, -66],
        [104, -80],
        [118, -84],
        [130, -76],
        [130, -66],
        [118, -58],
        [106, -58],
      ]),
      head,
      [-1, -2],
    ),
    dot(119, -73, 3.8, '#b8342c'),
    dot(119, -73, 2.2, INK),
    ripples(-10, 6),
  ]
}

/** Rails, crakes and moorhens, with a flicked-up tail and toes for walking on mud */
export function rail(look: Look, colours: string[]): Mark[] {
  const { back, belly, head, wing, bill, legs } = feathers(colours)
  const reach = 17 * look.size('bill', 1)
  const shield = look.has('shield')
  const foot = (x: number, tint: string) =>
    line(`M${x} -32L${x - 3} -18L${x} -2M${x - 9} -1H${x + 22}`, tint, 4.4)
  return [
    foot(50, shade(legs, -0.2)),
    foot(66, legs),
    solid(
      limb([
        [20, -46, 20],
        [2, -58, 15],
        [-10, -72, 7],
      ]),
      wing,
      [-1, -2],
      shield ? [line('M-2 -46L-18 -66', GLINT, 7)] : [],
    ),
    taper(bill, [102, -87, 11], [106 + reach * 0.5, -85, 7], [106 + reach, -80, 2]),
    ...(shield ? [dot(104 + reach, -80.5, 3.4, '#ecd23a', 2.8)] : []),
    solid(
      curve([
        [6, -48],
        [26, -60],
        [54, -66],
        [70, -74],
        [78, -90],
        [90, -100],
        [104, -95],
        [109, -84],
        [101, -73],
        [101, -56],
        [88, -34],
        [56, -24],
        [22, -31],
      ]),
      back,
      [-2, -4],
      [
        patch(belly, [68, -64], [86, -72], [116, -76], [112, -20], [40, -16], [58, -32], [74, -46]),
        ...(look.has('bars')
          ? [line('M34 -26L44 -42M44 -22L56 -40M54 -18L66 -38M64 -18L74 -34', GLINT, 2.6)]
          : []),
        patch(head, [64, -74], [74, -106], [116, -106], [114, -74], [96, -66], [78, -66]),
        ...(look.has('stripe') ? [line('M78 -92Q92 -96 104 -88', shade(back, -0.3), 4)] : []),
      ],
    ),
    solid(
      curve([
        [2, -46],
        [22, -56],
        [50, -60],
        [72, -54],
        [70, -40],
        [44, -32],
        [16, -35],
      ]),
      wing,
      [-1, -3],
      look.has('streaks')
        ? [
            line(
              'M16 -48l12 2M34 -54l12 2M50 -54l12 2M26 -42l12 2M44 -44l12 2',
              shade(wing, -0.5),
              3,
            ),
          ]
        : shield
          ? []
          : [],
    ),
    ...(shield
      ? [
          line('M34 -33Q56 -32 76 -44', GLINT, 3.4),
          patch(bill, [98, -98], [106, -96], [111, -84], [102, -84]),
        ]
      : []),
    dot(95, -88, 3.8, '#b8342c'),
    dot(95, -88, 2.2, INK),
  ]
}
