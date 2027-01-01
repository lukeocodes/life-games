import type { Looks } from '../play/save.ts'
import { body, curve, dot, fill, line, type Mark, shade } from './pen.ts'
import { CHOICES } from './person.ts'

/** Pictures of everything someone can carry or wear. Each fits a square 64 across. */

const INK = '#2a2a30'
const GLASS = '#5d9fb5'
const box = (x: number, y: number, w: number, h: number, colour: string, round = 3): Mark =>
  fill(
    `M${x + round} ${y}h${w - 2 * round}q${round} 0 ${round} ${round}v${h - 2 * round}q0 ${round} ${-round} ${round}h${2 * round - w}q${-round} 0 ${-round} ${-round}v${2 * round - h}q0 ${-round} ${round} ${-round}z`,
    colour,
  )
const lens = (x: number, y: number, r: number): Mark[] => [
  dot(x, y, r, '#15151a'),
  dot(x, y, r * 0.72, '#3b4a55'),
  dot(x, y, r * 0.5, GLASS),
  dot(x - r * 0.2, y - r * 0.22, r * 0.16, '#d9eef4'),
]
const camera = (colour: string, top: string, r: number): Mark[] => [
  box(24, 13, 18, 12, top),
  box(9, 20, 46, 30, colour, 5),
  box(9, 27, 46, 5, top, 1),
  dot(48, 24, 2.4, '#e8553b'),
  ...lens(32, 36, r),
]
const barrel = (long: number, ring: string): Mark[] => [
  {
    move: [0.77, -0.64, 0.64, 0.77, -13, 28],
    marks: [
      box(32 - long / 2, 21, long, 22, '#3a3a42', 4),
      box(32 - long / 2 + 5, 20, 5, 24, ring, 1),
      box(32 + long / 2 - 12, 18, 12, 28, '#26262c', 4),
      dot(32 + long / 2, 32, 4, GLASS, 11),
    ],
  },
]
const boots = (colour: string, high: number): Mark[] => {
  const boot = (x: number, y: number): Mark[] => [
    body(`M${x} ${y - high}h15v${high - 8}q13 1 13 9v4h-28z`, colour, shade(colour, -0.24), -2, -2),
    box(x - 1, y + 4, 30, 4, INK, 2),
  ]
  return [...boot(20, 34 + high / 4), ...boot(9, 46)]
}
const boat = (colour: string, extra: Mark[]): Mark[] => [
  ...extra,
  body('M5 36h54q-4 14 -13 16h-28q-10 -2 -13 -16z', colour, shade(colour, -0.28), -1, -4),
  line('M6 37h52', '#fbf0d4', 3),
  line('M3 55q7 -5 14 0t14 0t14 0t15 0', '#8fc2d2', 3),
]
const rod = (colour: string, wide: number): Mark[] => [
  line('M11 55L50 9', colour, wide),
  line('M11 55L22 42', '#5b3f2a', wide + 3.5),
  line('M50 9Q58 24 53 41', '#aab4b8', 1.3),
  dot(53, 43, 3.6, '#e2532b'),
  dot(27, 42, 5.5, INK),
  dot(27, 42, 2.4, '#aab4b8'),
]
const coat = (colour: string, extra: Mark[] = [], long = 0): Mark[] => {
  const dark = shade(colour, -0.24)
  return [
    fill(`M15 16L4 ${40 + long / 2}l9 4L22 28zM49 16l11 ${24 + long / 2}l-9 4L42 28z`, dark),
    body(
      `M22 11L13 17l3 ${39 + long}h32l3 ${-39 - long}l-9 -6q-10 6 -20 0z`,
      colour,
      dark,
      -3,
      -2,
      extra,
    ),
    line(`M32 16V${55 + long}`, dark, 2),
  ]
}

/** A coat with patches all over it */
const patchy = (cloth: string, colours: string[], k = 1): Mark[] =>
  coat(
    cloth,
    [
      [22, 24, 6, 4],
      [40, 30, 7, 4],
      [42, 48, 6, 4],
      [25, 42, 6, 5],
      [18, 52, 5, 3],
      [32, 54, 5, 4],
    ].map(([x = 0, y = 0, rx = 0, ry = 0], i) =>
      dot(x, y, rx * k, colours[i % colours.length] ?? cloth, ry * k),
    ),
  )

const KIT: Record<string, () => Mark[]> = {
  'first-camera': () => camera('#d9663f', '#8f3f26', 10),
  'everyday-camera': () => camera('#3f4650', '#23272e', 12),
  'expedition-camera': () => [
    ...camera('#2b2c31', '#17181c', 14),
    line('M12 47h12', '#e3ae4a', 2.6),
  ],
  'film-camera': () => camera('#8a5a3c', '#c8c4b8', 11),
  'long-lens': () => barrel(48, '#e3ae4a'),
  'close-lens': () => barrel(30, '#5f8f45'),
  'film-roll': () => [
    box(14, 18, 22, 32, '#f3c145'),
    box(12, 14, 26, 6, INK, 2),
    box(12, 48, 26, 6, INK, 2),
    box(21, 9, 8, 6, INK, 2),
    fill('M36 24h20v22h-20z', '#4b3427'),
    ...[27, 34, 41].map((y) => box(40, y, 5, 3, '#c7a37c', 1)),
  ],
  binoculars: () => [
    box(9, 20, 18, 34, '#3d4a3f', 6),
    box(37, 20, 18, 34, '#3d4a3f', 6),
    box(25, 26, 14, 12, '#28322b', 3),
    box(12, 11, 12, 12, '#28322b', 3),
    box(40, 11, 12, 12, '#28322b', 3),
    dot(18, 52, 9, '#1b211d', 4),
    dot(46, 52, 9, '#1b211d', 4),
    dot(18, 52, 6.4, GLASS, 2.6),
    dot(46, 52, 6.4, GLASS, 2.6),
  ],
  hide: () => [
    body('M32 9L6 54h52z', '#7c8556', '#59633d', -3, -2),
    dot(22, 40, 5, '#a89a6a', 3),
    dot(44, 46, 6, '#59633d', 3),
    fill('M21 32h22v7h-22z', '#1f2620'),
    line('M32 9V4M6 54L3 58M58 54l3 4', '#5b3f2a', 2.6),
  ],
  'red-torch': () => [
    { fill: '#e8553b', d: 'M38 20L62 6V48L38 34z', alpha: 0.35 },
    box(6, 21, 24, 13, '#3a3a42'),
    fill('M29 18h9l4 -3v25l-4 -3h-9z', '#c8431f'),
    dot(42, 27.5, 2.6, '#ffb3a0', 11),
    box(13, 18.5, 7, 4, '#e8553b', 1),
  ],
  bicycle: () => [
    ...[14, 50].map(
      (x): Mark => ({
        stroke: INK,
        width: 3.4,
        d: `M${x - 11} 42a11 11 0 1 0 22 0a11 11 0 1 0 -22 0`,
      }),
    ),
    line('M14 42L24 24H44L50 42M24 24L31 42H14M31 42L44 24L42 17h7', '#c8431f', 3.4),
    line('M20 20h9M24 24l-1 -4', INK, 3.4),
  ],
  'first-rod': () => rod('#a9743f', 3),
  'strong-rod': () => rod('#33415f', 4.6),
  lures: () => [
    fill(
      curve([
        [8, 32],
        [22, 21],
        [38, 26],
        [46, 32],
        [38, 38],
        [22, 43],
      ]),
      '#e58a3c',
    ),
    fill('M44 32l12 -9v18z', '#c8431f'),
    dot(17, 30, 2.6, INK),
    line('M27 24v16M34 26v13', '#f3c145', 3),
    line('M28 43q-1 11 7 10q5 -2 3 -7', '#8b9094', 2.4),
  ],
  passport: () => [
    box(13, 7, 38, 50, '#33415f', 4),
    {
      stroke: '#e3ae4a',
      width: 2,
      d: 'M21 28a11 11 0 1 0 22 0a11 11 0 1 0 -22 0M21 28h22M32 17q-9 11 0 22M32 17q9 11 0 22',
    },
    line('M23 48h18', '#e3ae4a', 2.6),
  ],
  'small-boat': () =>
    boat('#c8431f', [line('M20 34L44 16', '#7d5533', 3), dot(46, 14, 4, '#7d5533', 6)]),
  'harbour-boat': () =>
    boat('#3f7fb0', [
      box(16, 18, 22, 20, '#f4eee2'),
      box(20, 22, 13, 8, GLASS, 1),
      box(13, 14, 28, 5, '#c8431f', 1),
    ]),
  'ocean-boat': () =>
    boat('#2b5d86', [
      box(13, 14, 30, 24, '#f4eee2'),
      box(17, 18, 21, 6, GLASS, 1),
      box(17, 28, 21, 5, GLASS, 1),
      box(24, 5, 9, 10, '#c8431f', 1),
    ]),
}

const WEAR: Record<string, (colour: string) => Mark[]> = {
  'sun-hat': (c) => [
    dot(32, 42, 28, shade(c, -0.24), 10),
    dot(32, 40, 28, c, 9),
    fill('M16 39q0 -23 16 -23t16 23q-16 6 -32 0z', c),
    line('M16.500 37q15.500 6 31 0', shade(c, -0.4), 4),
  ],
  cap: (c) => [
    fill('M38 38q18 -2 22 8q-12 2 -24 -1z', shade(c, -0.24)),
    body('M8 42q0 -25 19 -25t19 25q-19 5 -38 0z', c, shade(c, -0.24), -2, -3),
    dot(27, 17, 2.6, shade(c, -0.24)),
  ],
  'woolly-hat': (c) => [
    dot(32, 13, 6.5, shade(c, -0.24)),
    body('M12 44q0 -29 20 -29t20 29z', c, shade(c, -0.24), -2, -3),
    box(9, 40, 46, 12, shade(c, -0.24), 5),
  ],
  'flat-cap': (c) => [
    fill('M36 38q20 -1 24 8q-14 2 -26 0z', shade(c, -0.3)),
    body('M6 42q-1 -18 20 -19t30 15l-6 5q-22 4 -44 -1z', c, shade(c, -0.24), -1, -3),
  ],
  glasses: () => [
    {
      stroke: INK,
      width: 3.4,
      d: 'M8 34a9 9 0 1 0 18 0a9 9 0 1 0 -18 0M38 34a9 9 0 1 0 18 0a9 9 0 1 0 -18 0M26 32q6 -4 12 0M8 32L3 27M56 32l5 -5',
    },
  ],
  sunglasses: () => [
    fill('M5 27h23v7q-2 11 -11 11q-11 0 -12 -12zM36 27h23v6q-1 12 -12 12q-9 0 -11 -11z', INK),
    line('M26 29q6 -4 12 0M5 28L2 24M59 28l3 -4', INK, 3),
    line('M11 31l6 0M42 31l6 0', '#6d7480', 2),
  ],
  top: (c) => [
    fill('M18 15L5 27l8 9l8 -6zM46 15l13 12l-8 9l-8 -6z', shade(c, -0.24)),
    body('M22 13l-6 4l2 38h28l2 -38l-6 -4q-10 7 -20 0z', c, shade(c, -0.24), -3, -2),
  ],
  waistcoat: (c) => [
    body('M20 10l-4 10l2 36h12V26zM44 10l4 10l-2 36H34V26z', c, shade(c, -0.24), -2, -2),
    ...[34, 42, 50].map((y) => dot(28, y, 1.5, shade(c, -0.45))),
  ],
  jacket: (c) => coat(c),
  'warm-coat': (c) => [...coat(c, [], 4), box(20, 8, 24, 8, '#f4eee2', 4)],
  trousers: (c) => [body('M18 8h28l4 49h-14l-4 -32l-4 32h-14z', c, shade(c, -0.24), -2, -2)],
  shorts: (c) => [body('M16 16h32l5 28h-17l-4 -12l-4 12h-17z', c, shade(c, -0.24), -2, -2)],
  skirt: (c) => [body('M21 14h22l13 36q-24 9 -48 0z', c, shade(c, -0.24), -3, -2)],
  shoes: (c) => [...boots(c, 11)],
  'walking-boots': (c) => boots(c, 21),
  wellies: (c) => boots(c, 32),
  'quiet-boots': () => boots('#6b5a48', 26),
  waders: () => [
    line('M23 7l2 12M41 7l-2 12', '#4b5638', 4),
    body('M18 15h28l2 41h-13l-3 -22l-3 22h-13z', '#66734d', '#4b5638', -2, -2),
    box(12, 52, 19, 7, INK, 3),
    box(33, 52, 19, 7, INK, 3),
  ],
  'camouflage-jacket': () => patchy('#7c8556', ['#4f5b3a', '#a89a6a']),
  'spotted-jacket': () => patchy('#e3ae55', ['#5b3a22'], 0.6),
  'patchwork-jacket': () => patchy('#33415f', ['#e8553b', '#f3c145', '#5f8f45', '#d96f83']),
  'rain-jacket': (c) => [
    dot(32, 13, 13, shade(c, -0.36), 9),
    ...coat(c, [], 3),
    dot(36, 30, 1.5, shade(c, -0.45)),
    dot(36, 42, 1.5, shade(c, -0.45)),
  ],
  'bucket-hat': (c) => [
    fill('M6 48q4 -14 12 -16h28q8 2 12 16q-26 9 -52 0z', shade(c, -0.24)),
    body('M17 38l3 -20q12 -6 24 0l3 20q-15 6 -30 0z', c, shade(c, -0.24), -2, -2),
    dot(24, 33, 2.4, '#e8553b'),
    dot(34, 35, 2.4, '#f3c145'),
  ],
  'feather-hat': (c) => [
    dot(32, 44, 27, shade(c, -0.24), 9),
    dot(32, 42, 27, c, 8),
    fill('M17 41q0 -22 15 -22t15 22q-15 6 -30 0z', c),
    line('M17.500 39q14.500 6 29 0', '#5b3f2a', 4),
    fill('M44 38q-1 -18 12 -30q5 18 -6 30z', '#e8553b'),
    line('M46 37q2 -14 8 -24', '#fbf0d4', 1.6),
  ],
  'captains-cap': (c) => [
    body('M5 32q-1 -16 27 -16t27 16l-10 7h-34z', c, shade(c, -0.24), -2, -3),
    fill('M14 36h36v9h-36z', '#33415f'),
    fill('M14 45q18 -4 36 0q2 9 -18 9t-18 -9z', '#22283a'),
    dot(32, 36, 4, '#dfae3c'),
  ],
  'top-hat': (c) => [
    dot(32, 49, 27, shade(c, -0.24), 7),
    body('M17 10h30l-3 38q-12 5 -24 0z', c, shade(c, -0.24), -3, -2),
    fill('M19.400 38q12.600 5 25.200 0l-.5 8q-12 5 -24 0z', '#c8431f'),
  ],
  crown: () => [
    body('M12 50L8 20l12 12l12 -18l12 18l12 -12l-4 30z', '#e9b44f', '#c98f2a', -2, -2),
    ...[21, 32, 43].map((x, i) => dot(x, 43, 2.8, i % 2 ? '#3f7fb0' : '#c8431f')),
  ],
  'star-glasses': () => [
    ...[17, 47].flatMap((x) =>
      [[15, INK] as const, [10, '#f3c145'] as const].map(([r, colour]) =>
        fill(
          `M${Array.from({ length: 10 }, (_, i) => {
            const [angle, far] = [(i * Math.PI) / 5, i % 2 ? r / 2 : r]
            return `${x + Math.sin(angle) * far} ${33 - Math.cos(angle) * far}`
          }).join('L')}z`,
          colour,
        ),
      ),
    ),
    line('M28 31q4 -3 8 0', INK, 3),
  ],
  rucksack: (c) => [
    line('M22 14q10 -12 20 0', shade(c, -0.4), 4),
    body('M14 24q0 -14 18 -14t18 14v30q-18 5 -36 0z', c, shade(c, -0.24), -3, -2),
    box(20, 34, 24, 16, shade(c, -0.24), 4),
    line('M14 27h36', shade(c, -0.4), 2.6),
  ],
  satchel: (c) => [
    line('M14 28Q32 -10 50 28', shade(c, -0.4), 4),
    body('M9 26h46v28h-46z', c, shade(c, -0.24), -2, -3),
    fill('M9 26h46v13q-23 8 -46 0z', shade(c, -0.14)),
    box(29, 38, 6, 8, '#e3ae4a', 1),
  ],
}

/** The part of someone's looks that colours each thing they can wear */
export const DYES: Record<string, string> = {
  hat: 'hatColour',
  coat: 'coatColour',
  legs: 'legsColour',
  feet: 'shoes',
  bag: 'bagColour',
  top: 'top',
}

export const kitPicture = (id: string): Mark[] => KIT[id]?.() ?? []

/** A hat, a coat or a pair of boots, in the colour they've chosen for it */
export function wearPicture(part: string, id: string, looks: Looks): Mark[] {
  const options = CHOICES[DYES[part] ?? '']?.options ?? []
  const colour =
    options.find((each) => each.id === looks[DYES[part] ?? ''])?.colour ?? options[0]?.colour
  return WEAR[part === 'top' ? 'top' : id]?.(colour ?? '#888888') ?? []
}
