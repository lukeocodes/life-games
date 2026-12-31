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
} from './pen.ts'

/** Drawings of things that stand up. The foot of each is at 0, 0, and up is negative. */

function rock(look: number): Mark[] {
  const roll = dice(look + 600)
  const w = 20 + roll() * 8
  const h = 18 + roll() * 10
  const shape = curve(
    [
      [-w, 2],
      [-w * 0.8, -h * 0.7],
      [-w * 0.1, -h],
      [w * 0.6, -h * 0.8],
      [w, -h * 0.2],
      [w * 0.8, 3],
    ],
    true,
    0.35,
  )
  return [body(shape, 'rock', 'rockS', -4, -5)]
}

const sign = (): Mark[] => [
  line('M0 0V-44', 'bark', 7),
  fill('M-26 -58h46l16 13l-16 13h-46z', 'sign'),
  line('M-14 -45h22', 'ivory', 4),
]

/** How far each foot is from where it rests: standing still, then four steps. */
const STEPS = [0, 8, 0, -8, 0]

/** The player: a hat, a rucksack and a camera. */
const walker = (swing: number): Mark[] => [
  fill(
    limb(
      [
        [-11, -34, 14],
        [-13 + swing / 2, -16, 11],
        [-9 + swing, 0, 11],
      ],
      true,
    ),
    'trouS',
  ),
  fill(
    limb(
      [
        [1, -34, 14],
        [5 - swing / 2, -16, 11],
        [3 - swing, 0, 11],
      ],
      true,
    ),
    'trou',
  ),
  fill(`M${-15 + swing} -4h14v5h-14zM${-2 - swing} -4h14v5h-14z`, 'ink'),
  body(
    curve([
      [-35, -66],
      [-29, -78],
      [-15, -78],
      [-13, -40],
      [-27, -38],
      [-35, -46],
    ]),
    'pack',
    'packS',
    -2,
    -3,
  ),
  body(
    curve([
      [-17, -76],
      [-3, -82],
      [9, -74],
      [13, -52],
      [11, -30],
      [-17, -30],
    ]),
    'shirt',
    'shirtS',
    -3,
    -3,
  ),
  fill(
    curve([
      [-11, -92],
      [-3, -98],
      [9, -94],
      [9, -80],
      [-3, -76],
      [-11, -82],
    ]),
    'skin',
  ),
  fill(
    limb([
      [-9, -70, 12],
      [-3, -54, 10],
      [13, -54, 8],
    ]),
    'shirtS',
  ),
  fill(
    curve(
      [
        [9, -64],
        [23, -64],
        [23, -50],
        [9, -50],
      ],
      true,
      0.1,
    ),
    'ink',
  ),
  dot(24, -57, 5, 'ink'),
  dot(25.5, -57, 2.6, 'lens'),
  fill(
    curve([
      [-23, -94],
      [-1, -102],
      [23, -92],
      [21, -88],
      [-1, -92],
      [-21, -89],
    ]),
    'hat',
  ),
  fill(
    curve([
      [-13, -96],
      [-10, -110],
      [3, -113],
      [13, -106],
      [15, -95],
      [1, -98],
    ]),
    'hat',
  ),
  line('M-12.5 -97Q1 -101 14.500 -96', 'trou', 4),
]

export function thing(kind: string, look: number): Mark[] {
  if (kind === 'walker') return walker(STEPS[look] ?? 0)
  if (kind === 'rock') return rock(look)
  return sign()
}

/** How far each drawing reaches: left, up, right and down from its foot. */
export const REACH: Record<string, [number, number, number, number]> = {
  rock: [36, 34, 36, 10],
  sign: [32, 64, 42, 6],
  walker: [42, 120, 36, 6],
}
