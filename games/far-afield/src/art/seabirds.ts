import { solid } from './limbs.ts'
import type { Look } from './look.ts'
import { curve, dot, fill, limb, line, type Mark, shade } from './pen.ts'
import { eyeAt, eyeOn, feathers, feet, GLINT, INK, patch, taper } from './plumage.ts'

/** Gulls and skuas, standing on webbed feet with their wings folded past their tails */
export function gull(look: Look, colours: string[]): Mark[] {
  const { back, belly, head, wing, bill, legs } = feathers(colours)
  const reach = 24 * look.size('bill', 1)
  return [
    ...feet([54, 68], -26, legs, 4, 14, true),
    taper(belly, [16, -38, 15], [-6, -36, 13], [-20, -34, 11]),
    taper(bill, [100, -84, 10], [102 + reach * 0.6, -82, 8], [102 + reach, -77, 3]),
    ...(look.has('spot') ? [dot(99 + reach * 0.8, -78, 2.6, '#d33a2a')] : []),
    solid(
      curve([
        [4, -38],
        [22, -54],
        [48, -62],
        [64, -72],
        [74, -92],
        [88, -99],
        [102, -93],
        [107, -82],
        [101, -69],
        [102, -50],
        [91, -31],
        [64, -20],
        [32, -23],
        [10, -31],
      ]),
      belly,
      [-2, -4],
      [patch(head, [58, -70], [66, -104], [112, -106], [114, -74], [99, -64], [82, -68])],
    ),
    solid(
      curve([
        [-36, -42, 'c'],
        [-2, -52],
        [30, -60],
        [60, -63],
        [78, -51],
        [70, -37],
        [38, -31],
        [2, -37],
      ]),
      back,
      [-1, -4],
      [
        line('M-4 -40Q34 -32 72 -44', wing, 6),
        ...(look.has('tips')
          ? [
              fill('M-44 -60H-4L2 -30H-44Z', INK),
              dot(-10, -44, 2.6, GLINT),
              dot(-20, -43, 2.2, GLINT),
            ]
          : []),
        ...(look.has('flash') ? [line('M-4 -46L14 -38', GLINT, 5)] : []),
      ],
    ),
    ...eyeOn(head, 94, -88, 3.2),
  ]
}

/** Terns: a cap, a dagger for a bill, short legs, and streamers on the tail */
export function tern(look: Look, colours: string[]): Mark[] {
  const { back, belly, head, wing, bill, legs } = feathers(colours)
  const reach = 30 * look.size('bill', 1)
  return [
    ...feet([52, 64], -14, legs, 3.4, 9, true),
    taper(belly, [14, -26, 11], [-26, -24, 6], [-62, -28, 1.5]),
    taper(wing, [14, -24, 11], [-24, -16, 6], [-54, -10, 1.5]),
    taper(bill, [98, -61, 8], [100 + reach * 0.5, -58, 5.5], [100 + reach, -53, 1.5]),
    ...(look.has('crest') ? [fill('M72 -74L50 -72L64 -66L46 -62L72 -56Z', head)] : []),
    solid(
      curve([
        [4, -26],
        [24, -38],
        [48, -45],
        [62, -54],
        [72, -70],
        [86, -76],
        [99, -70],
        [104, -60],
        [97, -49],
        [96, -36],
        [80, -19],
        [52, -12],
        [24, -17],
      ]),
      belly,
      [-2, -3],
      [patch(head, [56, -50, 'c'], [62, -84], [104, -84], [110, -60, 'c'], [88, -61])],
    ),
    solid(
      curve([
        [-46, -30, 'c'],
        [-8, -38],
        [28, -44],
        [58, -45],
        [70, -35],
        [58, -25],
        [24, -22],
        [-8, -26],
      ]),
      back,
      [-1, -3],
      [
        fill('M-50 -44H-14L-6 -20H-50Z', shade(wing, -0.4)),
        line('M-10 -28Q28 -22 62 -30', wing, 4),
      ],
    ),
    ...eyeOn(head, 90, -64, 2.8),
  ]
}

/** Fulmars, shearwaters and storm petrels. They can't stand up well, and smell through a tube on the bill. */
export function petrel(look: Look, colours: string[]): Mark[] {
  const { back, belly, head, wing, bill, legs } = feathers(colours)
  const reach = 24 * look.size('bill', 1)
  return [
    ...feet([56, 70], -10, legs, 5, 15, true),
    taper(back, [20, -20, 16], [-4, -18, 13], [-18, -16, 9]),
    taper(bill, [98, -49, 11], [102 + reach * 0.6, -46, 8], [102 + reach, -39, 3]),
    solid(
      curve([
        [4, -20],
        [24, -34],
        [50, -41],
        [66, -50],
        [78, -64],
        [94, -65],
        [105, -54],
        [104, -40],
        [98, -24],
        [76, -8],
        [44, -5],
        [18, -11],
      ]),
      belly,
      [-2, -3],
      [patch(head, [52, -42], [66, -74], [112, -74], [112, -48], [98, -42], [82, -40])],
    ),
    solid(
      curve([
        [-44, -20, 'c'],
        [-6, -33],
        [34, -40],
        [62, -40],
        [72, -30],
        [64, -20],
        [34, -14],
        [-4, -17],
      ]),
      wing,
      [-1, -3],
      look.has('rump') ? [line('M-2 -38L14 -14', GLINT, 9)] : [],
    ),
    taper(shade(bill, -0.2), [100, -55, 5], [102 + reach * 0.5, -52, 4.5]),
    ...eyeOn(head, 91, -53, 3.2),
  ]
}

/** Guillemots, razorbills and little auks, standing bolt upright at the edge of a cliff */
export function auk(look: Look, colours: string[]): Mark[] {
  const { back, belly, head, wing, bill, legs } = feathers(colours)
  const [deep, stubby] = [look.has('deep'), look.has('stubby')]
  const reach = (stubby ? 12 : deep ? 23 : 28) * look.size('bill', 1)
  return [
    taper(back, [36, -14, 15], [20, -6, 10], [10, -3, 4]),
    ...feet([48, 62], -9, legs, 6, 18, true),
    taper(
      bill,
      [80, -106, deep ? 15 : 9],
      [84 + reach * 0.65, -104, deep ? 14 : stubby ? 7 : 6],
      [84 + reach, deep ? -99 : -102, deep ? 5 : 2],
    ),
    ...(deep ? [line(`M${84 + reach * 0.6} -111L${86 + reach * 0.6} -98`, GLINT, 2.4)] : []),
    solid(
      curve([
        [32, -14],
        [24, -36],
        [28, -64],
        [42, -86],
        [50, -104],
        [62, -118],
        [78, -117],
        [88, -106],
        [84, -92],
        [86, -70],
        [86, -40],
        [72, -12],
        [50, -6],
      ]),
      back,
      [-2, -3],
      [
        patch(belly, [66, -86], [98, -94], [102, -36], [80, 2], [44, 2], [58, -28], [64, -58]),
        patch(head, [32, -86], [44, -126], [98, -126], [98, -92], [76, -82, 'c'], [60, -84]),
      ],
    ),
    solid(
      curve([
        [32, -76],
        [50, -82],
        [60, -60],
        [50, -30],
        [26, -10, 'c'],
        [26, -46],
      ]),
      wing,
      [-1, -3],
      look.has('flash') ? [dot(42, -56, 9, GLINT, 15)] : [line('M28 -24L48 -36', GLINT, 2.6)],
    ),
    ...eyeOn(head, 75, -106, 3),
  ]
}

/** A gannet: a long neck, a dagger of a bill, and wings dipped in ink */
export function gannet(_look: Look, colours: string[]): Mark[] {
  const { back, belly, head, wing, bill, legs } = feathers(colours)
  return [
    ...feet([52, 68], -24, legs, 5, 16, true),
    taper(back, [16, -34, 16], [-16, -26, 9], [-40, -20, 2]),
    taper(bill, [102, -112, 15], [124, -107, 9], [146, -99, 2]),
    solid(
      curve([
        [4, -34],
        [24, -50],
        [50, -60],
        [66, -76],
        [74, -104],
        [88, -123],
        [104, -122],
        [112, -110],
        [104, -97],
        [98, -78],
        [100, -50],
        [86, -29],
        [56, -19],
        [24, -22],
      ]),
      belly,
      [-2, -4],
      [patch(head, [64, -94], [76, -132], [120, -130], [118, -98], [100, -88], [82, -82])],
    ),
    solid(
      curve([
        [-46, -24, 'c'],
        [-6, -46],
        [30, -57],
        [60, -58],
        [76, -46],
        [66, -32],
        [34, -26],
        [-4, -28],
      ]),
      back,
      [-1, -4],
      [fill('M-50 -60H14L2 -14H-50Z', wing)],
    ),
    line('M102 -110L122 -105M99 -106L106 -98', INK, 2.6),
    dot(98, -112, 4.6, '#b9d4e0'),
    ...eyeAt(98, -112, 2.8),
  ]
}

/** Cormorants and shags, upright on a rock, with a hooked bill and bare skin at the throat */
export function cormorant(look: Look, colours: string[]): Mark[] {
  const { back, belly, head, wing, bill, legs } = feathers(colours)
  return [
    taper(wing, [32, -24, 17], [12, -6, 15], [0, 4, 11]),
    ...feet([46, 60], -14, legs, 6, 20, true),
    taper(bill, [88, -140, 9], [106, -139, 6], [117, -134, 3.4]),
    taper(head, [68, -72, 32], [80, -98, 18], [74, -120, 14], [80, -138, 15]),
    ...(look.has('crest')
      ? [
          fill(
            limb([
              [78, -146, 9],
              [84, -160, 7],
              [96, -166, 1.5],
            ]),
            head,
          ),
        ]
      : []),
    solid(
      curve([
        [26, -18],
        [20, -44],
        [34, -74],
        [56, -90],
        [78, -84],
        [88, -62],
        [80, -32],
        [58, -10],
        [38, -8],
      ]),
      belly,
      [-2, -4],
    ),
    solid(
      curve([
        [10, -14, 'c'],
        [18, -48],
        [34, -76],
        [54, -84],
        [62, -62],
        [50, -34],
        [30, -14],
      ]),
      back,
      [-1, -4],
      [line('M22 -44L48 -58M18 -30L46 -42M24 -58L50 -72', shade(wing, 0.22), 2)],
    ),
    solid(
      curve([
        [66, -136],
        [70, -148],
        [84, -151],
        [95, -144],
        [95, -134],
        [82, -128],
        [70, -128],
      ]),
      head,
      [-1, -2],
      look.has('cheek') ? [dot(82, -128, 8, GLINT, 6)] : [],
    ),
    fill(
      curve([
        [84, -140],
        [98, -142],
        [104, -137],
        [92, -131],
      ]),
      '#e3b23c',
    ),
    ...eyeOn(head, 82, -143, 2.8),
  ]
}
