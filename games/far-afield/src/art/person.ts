import type { Looks } from '../play/save.ts'
import {
  body,
  curve,
  dot,
  fill,
  type Joint,
  limb,
  line,
  type Mark,
  type Palette,
  type Spot,
  shade,
} from './pen.ts'

type Option = {
  id: string
  name: string
  colour?: string
  /** The thing from a shop that they have to own to choose this */
  needs?: string
}
const idOf = (name: string) => name.toLowerCase().replaceAll(' ', '-')
const colours = (text: string): Option[] =>
  text.split(', ').map((each) => {
    const [name = '', colour = ''] = each.split(' #')
    return { id: idOf(name), name, colour: `#${colour}` }
  })
const named = (text: string): Option[] => text.split(', ').map((name) => ({ id: idOf(name), name }))

const CLOTH =
  'Red #e8553b, Yellow #f3c145, Green #5f8f45, Teal #2f7a68, Blue #3f7fb0, Navy #33415f, Purple #7d5a9c, Pink #d96f83, White #f4eee2, Grey #8b9094, Black #2f2d35, Brown #8a5a3c, Khaki #b9a36b, Orange #e58a3c'

type Choice = {
  name: string
  group: 'Body' | 'Head' | 'Clothes'
  options: Option[]
  /** Any number of these go together */
  many?: true
}

/** Everything someone can choose about how they look. The first of each is where they start. */
export const CHOICES: Record<string, Choice> = {
  shape: {
    name: 'Build',
    group: 'Body',
    options: named('Medium, Slim, Straight, Athletic, Curvy, Pear, Stocky, Broad, Round, Big'),
  },
  height: {
    name: 'Height',
    group: 'Body',
    options: named('Middling, Short, Shorter, Tall, Taller'),
  },
  chest: { name: 'Chest', group: 'Body', options: named('Flat, Small, Medium, Full') },
  skin: {
    name: 'Skin tone',
    group: 'Body',
    options: colours(
      'Tone 1 #8d5a3c, Tone 2 #5a3825, Tone 3 #6f452e, Tone 4 #a9714c, Tone 5 #c68d63, Tone 6 #dba981, Tone 7 #efc7a4, Tone 8 #f8dcc6',
    ),
  },
  aid: {
    name: 'Aids',
    group: 'Body',
    many: true,
    options: named('Hearing aid, Prosthetic leg, Wheelchair, Walking stick'),
  },
  hair: {
    name: 'Hair',
    group: 'Head',
    options: named(
      'Short, None, Buzz cut, Curly, Wavy, Bob, Long, Ponytail, Bun, Braids, Locs, Afro, Mohawk, Headscarf',
    ),
  },
  hairColour: {
    name: 'Hair colour',
    group: 'Head',
    options: colours(
      'Black #241c1a, Dark brown #45302b, Brown #7a4f33, Ginger #c2622d, Blond #dcb264, Grey #a5a5a3, White #ece8e0, Blue #3f7fb0, Pink #d96f83, Green #5f8f45',
    ),
  },
  face: {
    name: 'Face, as many as you like',
    group: 'Head',
    many: true,
    options: named(
      'Freckles, Rosy cheeks, Stubble, Moustache, Beard, Long beard, Bold brows, Lashes, Lipstick, Laughter lines, Scar, Vitiligo',
    ),
  },
  glasses: { name: 'Glasses', group: 'Clothes', options: named('None, Glasses, Sunglasses') },
  hat: {
    name: 'Hat',
    group: 'Clothes',
    options: named('Sun hat, None, Cap, Woolly hat, Flat cap'),
  },
  hatColour: {
    name: 'Hat colour',
    group: 'Clothes',
    options: colours(`Straw #f3e2b8, ${CLOTH}`),
  },
  top: { name: 'Top', group: 'Clothes', options: colours(CLOTH) },
  coat: {
    name: 'Coat',
    group: 'Clothes',
    options: [
      ...named('None, Waistcoat, Jacket, Warm coat'),
      { id: 'camouflage-jacket', name: 'Camouflage jacket', needs: 'camouflage' },
    ],
  },
  coatColour: { name: 'Coat colour', group: 'Clothes', options: colours(CLOTH) },
  legs: { name: 'Bottoms', group: 'Clothes', options: named('Trousers, Shorts, Skirt') },
  legsColour: {
    name: 'Bottoms colour',
    group: 'Clothes',
    options: colours(`Slate #46586b, ${CLOTH}`),
  },
  feet: {
    name: 'Shoes',
    group: 'Clothes',
    options: [
      ...named('Shoes, Walking boots, Wellies'),
      { id: 'quiet-boots', name: 'Quiet boots', needs: 'quiet-boots' },
    ],
  },
  shoes: { name: 'Shoe colour', group: 'Clothes', options: colours(`Dark #241f2b, ${CLOTH}`) },
  bag: { name: 'Bag', group: 'Clothes', options: named('Rucksack, None, Satchel') },
  bagColour: { name: 'Bag colour', group: 'Clothes', options: colours(`Moss #2f7a68, ${CLOTH}`) },
}
export const isMany = (part: string) => CHOICES[part]?.many === true

const outfit = (name: string, text: string) => ({
  name,
  looks: Object.fromEntries(text.split(' ').map((each) => each.split('='))) as Looks,
})
/** Whole outfits to start from */
export const OUTFITS = [
  outfit(
    'Safari',
    'hat=sun-hat hatColour=straw top=white coat=waistcoat coatColour=khaki legs=shorts legsColour=khaki feet=walking-boots shoes=brown bag=satchel bagColour=brown glasses=none',
  ),
  outfit(
    'Hillwalker',
    'hat=none top=orange coat=jacket coatColour=teal legs=trousers legsColour=slate feet=walking-boots shoes=dark bag=rucksack bagColour=red glasses=none',
  ),
  outfit(
    'Birder',
    'hat=flat-cap hatColour=brown top=green coat=waistcoat coatColour=brown legs=trousers legsColour=khaki feet=walking-boots shoes=brown bag=satchel bagColour=green glasses=glasses',
  ),
  outfit(
    'Rainy day',
    'hat=none top=navy coat=warm-coat coatColour=yellow legs=trousers legsColour=navy feet=wellies shoes=red bag=rucksack bagColour=navy glasses=none',
  ),
  outfit(
    'City',
    'hat=cap hatColour=black top=white coat=jacket coatColour=black legs=trousers legsColour=slate feet=shoes shoes=white bag=satchel bagColour=black glasses=sunglasses',
  ),
  outfit(
    'Seaside',
    'hat=sun-hat hatColour=straw top=blue coat=none legs=skirt legsColour=white feet=shoes shoes=orange bag=satchel bagColour=orange glasses=sunglasses',
  ),
  outfit(
    'Midwinter',
    'hat=woolly-hat hatColour=red top=white coat=warm-coat coatColour=navy legs=trousers legsColour=grey feet=walking-boots shoes=dark bag=rucksack bagColour=moss glasses=none',
  ),
  outfit(
    'All the colours',
    'hat=woolly-hat hatColour=yellow top=pink coat=waistcoat coatColour=purple legs=skirt legsColour=teal feet=wellies shoes=yellow bag=rucksack bagColour=orange glasses=none',
  ),
]

const colourOf = (looks: Looks, part: string) => {
  const options = CHOICES[part]?.options ?? []
  return (options.find(({ id }) => id === looks[part]) ?? options[0])?.colour ?? '#888888'
}

/** The eight ways someone can face, clockwise from the bottom of the screen */
export const FACINGS = ['S', 'SW', 'W', 'NW', 'N', 'NE', 'E', 'SE'] as const
export type Facing = (typeof FACINGS)[number]
/** How far round each is, from facing us, anticlockwise from above */
const TURN: Record<Facing, number> = {
  S: 0,
  SE: 45,
  E: 90,
  NE: 135,
  N: 180,
  NW: 225,
  W: 270,
  SW: 315,
}
/** The nearest of the eight to a direction on the screen */
export const facingOf = (dx: number, dy: number): Facing =>
  FACINGS[((Math.round(Math.atan2(-dx, dy) / (Math.PI / 4)) % 8) + 8) % 8] ?? 'S'

/** How far each foot is from where it rests: standing still, then four steps. */
const STEPS = [0, 9, 0, -9, 0]
/**
 * Each build, from the front and from the side: how wide it is at the shoulders, chest, waist and
 * hips, then how deep it is at the chest, waist and hips.
 */
const BUILDS: Record<string, [number, number, number, number, number, number, number]> = {
  medium: [13, 13, 11.5, 12.5, 8, 7.5, 8.5],
  slim: [10, 9.5, 8, 9.5, 6, 5.5, 6.5],
  straight: [11, 11, 11, 11, 7.5, 7.5, 8],
  athletic: [17, 16, 11, 11.5, 9, 7.5, 8.5],
  curvy: [12, 13, 9.5, 16.5, 9, 7.5, 11],
  pear: [10.5, 11.5, 13, 18, 8, 9, 12],
  stocky: [16, 16.5, 16.5, 16, 10, 11, 10.5],
  broad: [19.5, 19.5, 16, 14.5, 11, 10, 9.5],
  round: [13, 17.5, 21.5, 18.5, 11, 16, 13.5],
  big: [18, 21.5, 24.5, 22, 13.5, 19, 16],
}
const CHESTS: Record<string, number> = { flat: 0, small: 1.8, medium: 3.4, full: 5.2 }
export const HEIGHTS: Record<string, number> = {
  shorter: 0.86,
  short: 0.93,
  tall: 1.06,
  taller: 1.12,
}

export type Pose = {
  facing?: Facing
  /** 0 to stand still, and 1 to 4 for each part of a step */
  step?: number
  /** `hold` puts both arms out for a fish, and `camera` lifts the camera up */
  arms?: 'hold' | 'camera'
  /** Somewhere that's too cold to go without a coat, so they borrow one */
  cold?: boolean
}

/** Someone with their feet at 0, 0, seen from any of the eight sides. */
export function person(
  looks: Looks,
  { facing = 'E', step = 0, arms, cold = false }: Pose = {},
): {
  marks: Mark[]
  palette: Palette
} {
  const has = (part: string) => looks[part] || CHOICES[part]?.options[0]?.id || ''
  const wears = (part: string, id: string) => (looks[part] ?? '').split(' ').includes(id)
  const palette: Palette = {}
  const dye = (name: string, colour: string) => {
    palette[name] = colour
    palette[`${name}S`] = shade(colour, -0.24)
  }
  dye('skin', colourOf(looks, 'skin'))
  dye('hair', colourOf(looks, 'hairColour'))
  dye('hat', colourOf(looks, 'hatColour'))
  dye('top', colourOf(looks, 'top'))
  const camouflage = has('coat') === 'camouflage-jacket'
  dye(
    'coat',
    camouflage
      ? '#7c8556'
      : cold && has('coat') === 'none'
        ? '#3f7fb0'
        : colourOf(looks, 'coatColour'),
  )
  dye('legs', colourOf(looks, 'legsColour'))
  dye('shoe', has('feet') === 'quiet-boots' ? '#6b5a48' : colourOf(looks, 'shoes'))
  dye('bag', colourOf(looks, 'bagColour'))

  const turn = (TURN[facing] * Math.PI) / 180
  // How much of their front we see, and how much of their side
  const front = Math.round(Math.cos(turn) * 100) / 100
  const side = Math.round(Math.sin(turn) * 100) / 100
  /** Where something is on the screen: how far to their left, how high, and how far in front */
  const at = (left: number, up: number, out: number, tilt = 0.1): [number, number] => [
    left * front + out * side,
    -up + (out * front - left * side) * tilt,
  ]
  /** How near something is to us, to draw the nearest last */
  const near = (left: number, out: number) => out * front - left * side
  const across = (wide: number, deep: number) => Math.hypot(wide * front, deep * side)
  const joint = (left: number, up: number, out: number, wide: number, tilt?: number): Joint => {
    const [x, y] = at(left, up, out, tilt)
    return [x, y, wide]
  }

  const coat =
    cold && !['jacket', 'camouflage-jacket'].includes(has('coat')) ? 'warm-coat' : has('coat')
  const seated = wears('aid', 'wheelchair')
  const swing = seated ? 0 : (STEPS[step] ?? 0)
  const lower = seated ? 12 : 0
  const [shoulders, chest, waist, hips, chestDeep, waistDeep, hipsDeep] = BUILDS[
    has('shape')
  ] as (typeof BUILDS)[string]
  const bust = CHESTS[has('chest')] ?? 0

  type Layer = { near: number; marks: Mark[] }
  const layers: Layer[] = []
  const put = (depth: number, ...marks: Mark[]) => layers.push({ near: depth, marks })

  // Legs and feet

  const leg = (left: number, out: number) => {
    const away = near(left, 0) < -1
    const [cloth, skin, shoe] = away ? ['legsS', 'skinS', 'shoeS'] : ['legs', 'skin', 'shoe']
    const wide = 8.5 + hips * 0.36
    const joints: Joint[] = seated
      ? [
          joint(left, 34 - lower + 2, 0, 14),
          joint(left, 32 - lower + 2, 17, 12),
          joint(left, 5, 19, 9, 0.3),
        ]
      : [
          joint(left * 0.9, 37, 0, wide + 1),
          joint(left, 19, 2.5 + out / 3, wide - 2),
          joint(left, 4, out, 9, 0.35),
        ]
    const [a, b, c] = joints as [Joint, Joint, Joint]
    const kind = has('legs')
    const metal = wears('aid', 'prosthetic-leg') && left > 0
    const marks: Mark[] = []
    if (kind === 'trousers' && !metal) marks.push(fill(limb(joints, true), cloth))
    else {
      marks.push(
        metal
          ? line(`M${b[0]} ${b[1]}L${c[0]} ${c[1]}`, '#a9b1b5', 4)
          : fill(
              limb([
                [b[0], b[1] - 2, 9],
                [(b[0] + c[0]) / 2, (b[1] + c[1]) / 2, 8.5],
                [c[0], c[1], 7],
              ]),
              skin,
            ),
      )
      if (kind !== 'skirt' || seated)
        marks.push(
          fill(
            limb([a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, wide], [b[0], b[1] + 3, wide]], true),
            cloth,
          ),
        )
    }
    const boots = has('feet')
    const high = boots === 'wellies' ? 14 : boots === 'shoes' ? 0 : 8
    const foot = seated ? 19 : out
    const heel = joint(left, 2.5, foot - 3, 7.5, 0.35)
    const toe = joint(left * 1.05, 2, foot + 7.5, 7, 0.35)
    if (high)
      marks.push(
        fill(
          limb(
            [
              [(c[0] * 2 + b[0]) / 3, c[1] - high + 2, 10.5],
              [heel[0], heel[1] - 1, 9.5],
            ],
            true,
          ),
          shoe,
        ),
      )
    marks.push(line(`M${heel[0]} ${heel[1] - 0.6}L${toe[0]} ${toe[1] - 0.6}`, shoe, 7.6))
    if (boots === 'quiet-boots')
      marks.push(line(`M${heel[0] - 3} ${heel[1] + 2.6}L${toe[0]} ${toe[1] + 2.4}`, '#2f2d35', 1.6))
    put(near(left, seated ? 14 : out / 2) - 20, ...marks)
  }
  leg(hips * 0.48 + 0.6, -swing)
  leg(-hips * 0.48 - 0.6, swing)

  // Body: an outline through the shoulders, chest, waist and hips

  const outline = (bigger: number, hem: number, flare = 0): string => {
    const lean = (out: number) => out * side
    const rows: [up: number, half: number, out: number][] = [
      [79, across(shoulders * 0.55, 5) + bigger * 0.4, 0],
      [74, across(shoulders, 6.5) + bigger, 0],
      [63, across(chest, chestDeep + bust / 2) + bigger, bust / 2 + 0.5],
      [49, across(waist, waistDeep) + bigger, waistDeep > 10 ? 2 : 0],
      [37, across(hips, hipsDeep) + bigger, -0.5],
      ...(hem < 34
        ? [[hem, across(hips, hipsDeep) + bigger + flare, 0] as [number, number, number]]
        : []),
    ]
    const right = rows.map(([up, half, out]): Spot => [lean(out) + half, -up])
    const left = rows.map(([up, half, out]): Spot => [lean(out) - half, -up]).reverse()
    for (const each of [right.at(-1), left[0]]) each?.push('c')
    return curve([...right, ...left])
  }
  const trunk: Mark[] = []
  if (has('legs') === 'skirt' && !seated) {
    const top = across(hips, hipsDeep)
    trunk.push(
      body(
        `M${-top} -42H${top}L${top + 7} -17q${-top - 7} 7 ${-2 * (top + 7)} 0Z`,
        'legs',
        'legsS',
        -3,
        -2,
      ),
    )
  }
  trunk.push(body(outline(0, 34), 'top', 'topS', -3, -3))
  if (bust && front > 0.3 && ['none', 'waistcoat'].includes(coat)) {
    const [x, y] = at(0, 60, chestDeep)
    const half = chest * 0.72 * front
    trunk.push(
      line(
        `M${x - half} ${y - 1}q${half / 2} ${bust * 0.8} ${half} 0q${half / 2} ${bust * 0.8} ${half} 0`,
        'topS',
        1.5,
      ),
    )
  }
  const opening = (wide: number, colour: string, foot: number): Mark[] => {
    if (front < 0.3) return []
    const [x] = at(0, 70, chestDeep)
    return [
      fill(
        `M${x - wide * 0.7} -79h${wide * 1.4}l${-wide * 0.35} ${79 - foot}h${-wide * 0.7}z`,
        colour,
      ),
    ]
  }
  if (coat !== 'none') {
    const warm = coat === 'warm-coat'
    const shell = outline(warm ? 3 : 1.4, warm ? 22 : 34, warm ? 2 : 0)
    const patches =
      camouflage && coat === 'camouflage-jacket'
        ? [
            [-9, -70, 5],
            [4, -64, 6],
            [-4, -54, 5],
            [10, -48, 5],
            [-12, -44, 5],
            [2, -40, 4],
            [9, -74, 4],
          ].map(([x = 0, y = 0, r = 0], i) => dot(x, y, r, i % 2 ? '#4f5b3a' : '#a89a6a', r * 0.7))
        : []
    trunk.push(body(shell, 'coat', 'coatS', -3, -3, patches))
    if (coat === 'waistcoat') trunk.push(...opening(13, 'top', 34))
    else trunk.push(...opening(6, warm ? 'coatS' : 'top', warm ? 24 : 35))
    if (warm) {
      const half = across(9, 8)
      trunk.push(
        fill(
          limb([
            [-half, -77, 9],
            [0, front > 0 ? -74 : -79, 9],
            [half, -77, 9],
          ]),
          '#f4eee2',
        ),
      )
    }
  }
  put(0, ...trunk)

  // What they carry

  const bag = has('bag')
  if (bag === 'rucksack') {
    if (front > 0.3)
      for (const left of [-7.5, 7.5]) {
        const [x] = at(left, 0, 8)
        put(1.2, line(`M${x} -78Q${x + side * 3} -64 ${x + left * 0.25} -52`, 'bagS', 3.4))
      }
    const [x, y] = at(0, 57, -chestDeep - 6)
    const half = across(11.5, 7)
    put(
      // Wherever they turn, it's behind a seat's back and never mistaken for their legs
      seated && front > 0 ? -7.9 : near(0, -13),
      body(
        curve([
          [x - half, y - 14],
          [x - half * 0.7, y - 20],
          [x + half * 0.7, y - 20],
          [x + half, y - 14],
          [x + half, y + 16],
          [x, y + 19],
          [x - half, y + 16],
        ]),
        'bag',
        'bagS',
        -2,
        -3,
        front < 0
          ? [
              line(`M${x - half} ${y - 7}h${half * 2}`, 'bagS', 2),
              body(
                `M${x - half * 0.6} ${y + 2}h${half * 1.2}v11h${-half * 1.2}z`,
                'bagS',
                'bagS',
                0,
                0,
              ),
            ]
          : [],
      ),
    )
  } else if (bag === 'satchel') {
    const [x, y] = at(-waist - 3, 41, -1)
    const [sx, sy] = at(shoulders * 0.7, 77, 0)
    const half = across(3.5, 9)
    if (Math.abs(front) > 0.3) put(1.3, line(`M${sx} ${sy}L${x} ${y - 7}`, 'bagS', 3.6))
    put(
      near(-waist - 3, 0) + 2,
      body(`M${x - half} ${y - 8}h${half * 2}v17h${-half * 2}z`, 'bag', 'bagS', -2, -3),
    )
  }

  // Arms

  const sleeve = coat === 'none' || coat === 'waistcoat' ? 'top' : 'coat'
  // Arms hang clear of their sides, whatever shape those are
  const reach = shoulders + 1
  const elbow = Math.max(reach + 2.6, waist + 3)
  const wrist = Math.max(reach + 2, hips + 1.5, waist + 1)
  const arm = (left: number, forward: number) => {
    const s = Math.sign(left)
    const joints: Joint[] =
      arms === 'hold'
        ? [joint(left, 72, 0, 10), joint(left + s * 2, 55, 8, 9.5), joint(s * 9, 52, 23, 8)]
        : arms === 'camera'
          ? [joint(left, 72, 0, 10), joint(left + s * 3, 62, 11, 9.5), joint(s * 6, 86, 15, 8)]
          : seated
            ? [joint(left, 72, 0, 10), joint(left + s * 3, 56, 2, 9.5), joint(left + s, 45, 9, 8)]
            : [
                joint(left, 72, 0, 10),
                joint(s * elbow, 55, forward / 2 - 1.5, 9.5),
                joint(s * wrist, 41, forward + 2, 8),
              ]
    const hand = joints.at(-1) as Joint
    const away = near(left, 0) < -4
    const depth = near(left, arms ? 14 : seated ? 4 : 0)
    put(
      arms ? depth + (front > 0.3 ? 6 : 0) : Math.abs(depth) < 1.5 ? 1.5 : depth,
      fill(
        limb(joints),
        away || (left < 0 && front > 0.3) || (left > 0 && front < -0.3)
          ? `${sleeve}S`
          : `${sleeve}S`,
      ),
      dot(hand[0], hand[1], 4.8, away ? 'skinS' : 'skin'),
    )
  }
  arm(reach, swing * 0.9)
  arm(-reach, -swing * 0.9)

  // The camera's always round their neck
  if (arms === 'camera') {
    const [x, y] = at(0, 90, 17)
    put(front > -0.3 ? 40 : -9, ...cameraAt(x, y, front, side))
  } else if (arms !== 'hold') {
    const [x, y] = at(0, 57, chestDeep + bust + 3)
    if (front > -0.3) {
      const half = across(6, 3)
      put(1.4, line(`M${x * 0.3 - half} -78L${x} ${y - 4}L${x * 0.3 + half} -78`, '#4a4450', 1.6))
      put(near(0, chestDeep + 3) + 1.5, ...cameraAt(x, y, front, side))
    }
  }

  if (wears('aid', 'walking-stick') && !seated) {
    const [x, y] = at(-reach - 3, 41, 6 - swing * 0.9)
    const [fx, fy] = at(-reach - 4, 0, 8 - swing * 0.6, 0.35)
    put(near(-reach, 4) + 0.5, line(`M${x - 4} ${y + 1}q3 -6 7 -1L${fx} ${fy}`, '#7d5533', 3.2))
  }

  // Head, and the chair, then everything from the furthest to the nearest

  const top = headOf({ has, wears, cold, front, side, at, near })
  const neck = front < -0.3 && bag === 'rucksack' ? near(0, -13) + 0.5 : 5
  // Long hair falls behind them when they face us, and down their back when they don't
  if (top.behind.length) put(front > 0.3 ? -30 : neck - 0.1, ...top.behind)
  put(neck - 0.2, top.neck)
  put(neck, ...top.marks)

  layers.sort((a, b) => a.near - b.near)
  const legs = layers.filter((each) => each.near < -8 && each.near > -29.9)
  const rest = layers.filter((each) => !legs.includes(each))
  const upper = rest.flatMap(({ marks }) => marks)
  const all: Mark[] = seated
    ? [
        ...chair(front, side, at, false),
        ...(front > -0.3 ? [] : legs.flatMap(({ marks }) => marks)),
        { move: [1, 0, 0, 1, 0, lower], marks: upper },
        ...(front > -0.3 ? legs.flatMap(({ marks }) => marks) : []),
        ...chair(front, side, at, true),
      ]
    : layers.flatMap(({ marks }) => marks)
  const tall = HEIGHTS[has('height')] ?? 1
  return {
    marks: tall === 1 ? all : [{ move: [(1 + tall) / 2, 0, 0, tall, 0, 0], marks: all }],
    palette,
  }
}

type At = (left: number, up: number, out: number, tilt?: number) => [number, number]

/** A wheelchair, in two parts: what's behind whoever's in it, and what's in front. */
function chair(front: number, side: number, at: At, over: boolean): Mark[] {
  const wheel = (left: number): Mark[] => {
    const [x, y] = at(left, 18, -1, 0.35)
    const wide = Math.max(2.4, Math.abs(side) * 18)
    return [
      {
        stroke: '#2f2d35',
        d: `M${x - wide} ${y}a${wide} 18 0 1 0 ${wide * 2} 0a${wide} 18 0 1 0 ${-wide * 2} 0`,
        width: 4,
      },
      ...(Math.abs(side) > 0.5
        ? [
            line(
              `M${x} ${y - 17}v34M${x - wide} ${y}h${wide * 2}M${x - wide * 0.7} ${y - 12}l${wide * 1.4} 24M${x + wide * 0.7} ${y - 12}l${-wide * 1.4} 24`,
              '#9aa1a6',
              1.2,
            ),
          ]
        : []),
    ]
  }
  const nearest = side > 0.2 ? -1 : side < -0.2 ? 1 : 0
  const [bx] = at(0, 0, -11)
  const half = Math.hypot(14 * front, 3 * side)
  const back: Mark[] = [
    fill(`M${bx - half} -63h${half * 2}v33h${-half * 2}z`, '#4a5056'),
    line(`M${bx - half} -66v38M${bx + half} -66v38`, '#2f2d35', 3.4),
  ]
  const [a, b] = [at(-9, 3, 21, 0.3), at(9, 3, 21, 0.3)]
  const rest = line(`M${a[0] - 3} ${a[1] + 2}L${b[0] + 3} ${b[1] + 2}`, '#4a5056', 4)
  if (over)
    return [
      ...(front < -0.3 ? back : []),
      ...(nearest ? wheel(nearest * 16) : [...wheel(-16), ...wheel(16)]),
      ...(front > -0.3 ? [rest] : []),
    ]
  const [sx, sy] = at(0, 24, 3)
  const seat = Math.hypot(14 * front, 15 * side)
  return [
    ...(nearest ? wheel(-nearest * 16) : []),
    ...(front < -0.3 ? [rest] : back),
    fill(`M${sx - seat} ${sy - 3}h${seat * 2}v6h${-seat * 2}z`, '#4a5056'),
  ]
}

/** A camera, showing us its front, its side or its back */
function cameraAt(x: number, y: number, front: number, side: number): Mark[] {
  const half = Math.max(5, Math.hypot(8.5 * front, 4 * side))
  const marks: Mark[] = [
    fill(`M${x - half} ${y - 5.5}h${half * 2}v11h${-half * 2}z`, '#2f2d35'),
    fill(`M${x - half * 0.45} ${y - 8.5}h${half * 0.9}v4h${-half * 0.9}z`, '#2f2d35'),
  ]
  if (front < -0.3) return marks
  const [lx, wide] = [x + side * (half + 1), 1.6 + 3 * Math.max(0.35, front)]
  marks.push(dot(lx, y, wide, '#17161b', 4.6), dot(lx + side, y, wide * 0.55, '#5d9fb5', 2.5))
  return marks
}

type Heads = {
  has: (part: string) => string
  wears: (part: string, id: string) => boolean
  cold: boolean
  front: number
  side: number
  at: At
  near: (left: number, out: number) => number
}

/** A head is a ball. Things on it are placed by how far round and how high they are. */
function headOf({ has, wears, cold, front, side, at }: Heads): {
  marks: Mark[]
  behind: Mark[]
  neck: Mark
} {
  const [cx, cy] = [side * 1.5, -91]
  const hair = has('hair')
  const hat = cold && has('hat') === 'none' ? 'woolly-hat' : has('hat')
  const turn = Math.atan2(side, front)
  /** A point on the face, in degrees round from the nose. Kept at the edge once it's out of sight. */
  const on = (round: number, up: number, r = 11.4): [number, number] => {
    const angle = turn + (round * Math.PI) / 180
    const kept = Math.max(-1.52, Math.min(1.52, angle))
    return [cx + Math.sin(kept) * r, -up + Math.cos(angle) * 0.6]
  }
  const seen = (round: number, limit = 80) => {
    const angle = turn + (round * Math.PI) / 180
    return Math.cos(angle) > Math.cos((limit * Math.PI) / 180)
  }
  const patch = (points: [number, number][], colour: string, r?: number): Mark =>
    fill(curve(points.map(([round, up]): Spot => on(round, up, r))), colour)
  const facing = front > -0.5

  // The face shows through the hair, further round the more they turn
  const window = facing
    ? patch(
        [
          [-62, 97],
          [-30, 100.5],
          [0, 101.5],
          [30, 100.5],
          [62, 97],
          [66, 88],
          [48, 80],
          [0, 77.5],
          [-48, 80],
          [-66, 88],
        ],
        'skin',
        12.2,
      )
    : undefined
  const bald = hair === 'none'
  const scalp = hair === 'buzz-cut' || hair === 'mohawk'

  const behind: Mark[] = []
  const under: Mark[] = []
  const over: Mark[] = []
  const back = front < -0.3
  const long = (foot: number, wide: number) => {
    const x = cx - side * 5
    const half = wide * (0.72 + 0.28 * Math.abs(front))
    return fill(
      curve([
        [x - half * 0.85, -101],
        [x, -106],
        [x + half * 0.85, -101],
        [x + half, -84],
        [x + half * 0.9, -foot],
        [x, -foot + 2],
        [x - half * 0.9, -foot],
        [x - half, -84],
      ]),
      'hair',
    )
  }
  if (hair === 'long' || hair === 'wavy') behind.push(long(hair === 'long' ? 58 : 66, 14))
  if (hair === 'wavy')
    behind.push(
      ...[-1, 1].flatMap((s) =>
        [84, 75, 67].map((up) =>
          dot(cx - side * 5 + s * 12 * (0.72 + 0.28 * Math.abs(front)), -up, 4.6, 'hair'),
        ),
      ),
    )
  if (hair === 'bob') behind.push(long(77, 14.5))
  if (hair === 'locs')
    for (const left of [-11, -6, 0, 6, 11]) {
      const [x] = at(left, 90, -6)
      behind.push(line(`M${x} -98Q${x * 1.15} -80 ${x * 1.1} -64`, 'hair', 5))
    }
  if (hair === 'ponytail') {
    const [x, y] = at(0, 98, -12)
    behind.push(
      fill(
        limb([
          [x, y, 7],
          [x - side * 6, y + 10, 9],
          [x - side * 5, y + 30, 5],
        ]),
        'hair',
      ),
    )
  }
  if (hair === 'bun') {
    const [x, y] = at(0, 104, -10)
    ;(back ? over : under).push(dot(x, y, 7, 'hair'))
  }
  if (hair === 'afro') under.push(dot(cx - side * 2, -97, 19, 'hair', 18))
  if (hair === 'braids')
    for (const left of [-11, 11]) {
      const [x] = at(left, 90, -2)
      ;(back || front > 0.3 ? over : behind).push(
        line(`M${x} -88Q${x * 1.3} -74 ${x * 1.15} -58`, 'hair', 5),
      )
      ;(back || front > 0.3 ? over : behind).push(dot(x * 1.15, -60, 2.6, 'hat'))
    }
  if (hair === 'headscarf') {
    const x = cx - side * 3
    behind.push(
      fill(
        curve([
          [x - 14, -96],
          [x, -106],
          [x + 14, -96],
          [x + 15, -78],
          [x, -66],
          [x - 15, -78],
        ]),
        'hatS',
      ),
    )
  }

  const crown = bald ? 'skin' : hair === 'headscarf' ? 'hat' : 'hair'
  const ball: Mark[] = [
    ...(bald || scalp
      ? [
          dot(cx, cy, 12.2, 'skin', 12.7),
          ...(scalp
            ? [
                {
                  ...dot(cx, cy - 0.6, 12.4, 'hair', 12.8),
                  alpha: hair === 'mohawk' ? 0.3 : 0.8,
                } as Mark,
              ]
            : []),
        ]
      : [dot(cx, cy - 1, 13, crown, 13.4)]),
  ]
  if (back && !bald && !scalp) ball.push(dot(cx, cy + 5, 11.6, crown, 10))
  if (hair === 'mohawk')
    ball.push(
      fill(
        limb([
          [cx - side * 12, cy - 4, 6],
          [cx - side * 5, cy - 14, 9 - 2 * Math.abs(front)],
          [cx + side * 9, cy - 13, 7],
        ]),
        'hair',
      ),
      dot(cx, cy - 15, 4 + 5 * Math.abs(side), 'hair', 6),
    )
  if (hair === 'curly')
    ball.push(
      ...[-70, -40, -10, 20, 50, 80].map((angle) => {
        const a = ((angle - 90) * Math.PI) / 180
        return dot(cx + Math.cos(a) * 11.5, cy - 1 + Math.sin(a) * 11.5, 5.6, 'hair')
      }),
      ...(back ? [dot(cx - 6, cy + 7, 6, 'hair'), dot(cx + 6, cy + 7, 6, 'hair')] : []),
    )

  // Ears, and what's in them
  const ears: Mark[] = []
  for (const s of [-1, 1]) {
    // Turned even halfway, their far ear's behind their head
    const show = Math.abs(side) > 0.6 ? side * s < 0 : true
    if (!show || ['headscarf', 'long', 'bob', 'afro', 'wavy', 'locs'].includes(hair)) continue
    const [x, y] = on(s * 88, 90, 11.8)
    const flat = Math.abs(side) > 0.6
    ears.push(dot(flat ? x - side * 1 : x, y, flat ? 2.8 : 2.2, 'skinS', 3.4))
  }
  if (wears('aid', 'hearing-aid')) {
    const s = side > 0.2 ? -1 : 1
    const [x, y] = on(s * 86, 91, 12)
    ears.push(line(`M${x} ${y - 3}q${x > cx ? 3 : -3} 4 0 7`, '#e8553b', 2.6))
  }

  const face: Mark[] = []
  if (facing) {
    const feature = (id: string) => wears('face', id)
    if (feature('vitiligo'))
      face.push(
        {
          ...patch(
            [
              [28, 97],
              [50, 95],
              [52, 88],
              [34, 86],
              [24, 91],
            ],
            '#f8dcc6',
          ),
          alpha: 0.75,
        } as Mark,
        {
          ...patch(
            [
              [-24, 83],
              [-6, 82],
              [-8, 79],
              [-28, 79.5],
            ],
            '#f8dcc6',
          ),
          alpha: 0.75,
        } as Mark,
      )
    if (feature('rosy-cheeks'))
      for (const round of [-42, 42])
        if (seen(round))
          face.push({ ...dot(...on(round, 86), 3.2, '#e2694a', 2.6), alpha: 0.45 } as Mark)
    if (feature('freckles'))
      for (const [round, up] of [
        [-44, 88],
        [-34, 86],
        [-26, 88.4],
        [26, 88.4],
        [34, 86],
        [44, 88],
      ] as const)
        if (seen(round, 86)) face.push(dot(...on(round, up), 0.9, 'skinS'))
    if (feature('laughter-lines'))
      for (const s of [-1, 1])
        if (seen(s * 30, 86)) {
          const [[ax, ay], [bx, by]] = [on(s * 20, 87), on(s * 28, 82.5)]
          face.push(line(`M${ax} ${ay}Q${bx} ${ay + 1} ${bx} ${by}`, 'skinS', 1))
        }
    if (feature('scar') && seen(40, 86)) {
      const [[ax, ay], [bx, by]] = [on(44, 96), on(34, 85)]
      face.push(line(`M${ax} ${ay}L${bx} ${by}`, '#d98d78', 1.4))
    }
    if (feature('stubble'))
      face.push({
        ...patch(
          [
            [-64, 88],
            [-30, 84.5],
            [0, 85.5],
            [30, 84.5],
            [64, 88],
            [46, 79.5],
            [0, 77.6],
            [-46, 79.5],
          ],
          'hair',
          12.1,
        ),
        alpha: 0.32,
      } as Mark)
    if (feature('beard') || feature('long-beard')) {
      const down = feature('long-beard') ? 65 : 74.5
      face.push(
        patch(
          [
            [-66, 90],
            [-34, 84.5],
            [0, 85.5],
            [34, 84.5],
            [66, 90],
            [52, 79],
            [16, down],
            [-16, down],
            [-52, 79],
          ],
          'hair',
          12.4,
        ),
      )
    }
    for (const round of [-30, 30]) {
      if (!seen(round)) continue
      const [x, y] = on(round, 91.5, 10.4)
      face.push(dot(x, y, 1.65, '#241c1a', 2))
      if (feature('lashes')) {
        const s = Math.sign(x - cx - side * 6) || 1
        face.push(
          line(
            `M${x - 2} ${y - 1.4}Q${x} ${y - 3.6} ${x + 2} ${y - 1.4}M${x + s * 1.6} ${y - 2}l${s * 1.8} -1.4`,
            '#241c1a',
            1,
          ),
        )
      }
      const bold = feature('bold-brows')
      face.push(
        line(`M${x - 2.4} ${y - 4.6}q2.4 -1.6 4.8 0`, bald ? '#5a4238' : 'hair', bold ? 2.2 : 1),
      )
    }
    // The nose sticks out from the side, and it's only a shadow from the front
    const [nx, ny] = on(0, 88.5, 11.8)
    face.push(
      Math.abs(side) > 0.9
        ? dot(nx + side * 0.8, ny, 2.4, 'skin', 2.1)
        : dot(nx, ny, 1.5, 'skinS', 1.1),
    )
    if (feature('moustache'))
      face.push(
        patch(
          [
            [-30, 84],
            [-12, 87],
            [0, 86.4],
            [12, 87],
            [30, 84],
            [14, 83.6],
            [0, 84.6],
            [-14, 83.6],
          ],
          'hair',
          12,
        ),
      )
    const [[ma, mb], [mc, md], [me, mf]] = [on(-17, 82.6), on(17, 82.6), on(0, 80.6)]
    if (feature('lipstick'))
      face.push(
        fill(
          curve([
            [ma, mb],
            [me, mb - 1.2],
            [mc, md],
            [me, mf + 1],
          ]),
          '#b8354a',
        ),
      )
    else
      face.push(
        line(
          `M${ma} ${mb}Q${me} ${mf} ${mc} ${md}`,
          feature('beard') || feature('long-beard') ? 'skin' : 'skinS',
          1.5,
        ),
      )
  }

  const specs: Mark[] = []
  if (facing && has('glasses') !== 'none') {
    const dark = has('glasses') === 'sunglasses'
    const eyes = [-30, 30].filter((round) => seen(round, 88)).map((round) => on(round, 91.5, 10.8))
    for (const [x, y] of eyes) {
      const half = 3.9 * Math.max(0.6, 1 - Math.abs(x - cx) / 22)
      specs.push(
        dark
          ? dot(x, y, half, '#2f2d35', 3.4)
          : {
              stroke: '#2f2d35',
              d: `M${x - half} ${y}a${half} 3.6 0 1 0 ${half * 2} 0a${half} 3.6 0 1 0 ${-half * 2} 0`,
              width: 1.3,
            },
      )
    }
    const [one, two] = eyes
    if (one && two)
      specs.push(line(`M${one[0] + 3} ${one[1]}L${two[0] - 3} ${two[1]}`, '#2f2d35', 1.3))
    if (Math.abs(side) > 0.6 && eyes[0]) {
      const [x, y] = eyes[side > 0 ? 0 : eyes.length - 1] as [number, number]
      specs.push(line(`M${x} ${y - 1}L${cx - side * 2} ${y - 2}`, '#2f2d35', 1.3))
    }
  }

  // Hats sit round the whole head, and a peak goes where they're looking
  const hats: Mark[] = []
  const dome = (wide: number, high: number, foot: number): Mark =>
    fill(
      curve([
        [cx - wide, -foot],
        [cx - wide * 0.86, -foot - high * 0.72],
        [cx, -foot - high],
        [cx + wide * 0.86, -foot - high * 0.72],
        [cx + wide, -foot],
        [cx, -foot + 3],
      ]),
      'hat',
    )
  if (hat === 'sun-hat')
    hats.push(
      dot(cx, -101, 24, 'hatS', 6),
      dot(cx, -102, 24, 'hat', 5.6),
      dome(13.6, 16, 102),
      line(`M${cx - 13.4} -103.4Q${cx} -99.4 ${cx + 13.4} -103.4`, 'hatS', 3.6),
    )
  if (hat === 'cap' || hat === 'flat-cap') {
    const flat = hat === 'flat-cap'
    const [px, py] = [cx + side * 15, -100 + front * 2.4]
    const peak = dot(
      px,
      py,
      6 + 6 * Math.abs(front),
      flat ? 'hat' : 'hatS',
      2.6 + Math.max(0, front) * 1.6,
    )
    if (front < -0.3) hats.push(peak)
    hats.push(dome(flat ? 15 : 13.8, flat ? 10 : 14, 100))
    if (front >= -0.3) hats.push(peak)
    if (!flat) hats.push(dot(cx, -113, 1.8, 'hatS'))
  }
  if (hat === 'woolly-hat')
    hats.push(
      dome(13.8, 17, 100),
      line(`M${cx - 12.6} -100.6Q${cx} -98 ${cx + 12.6} -100.6`, 'hatS', 5.6),
      dot(cx, -118, 5, 'hatS'),
    )

  const neck = fill(`M${side - 4.6} -85h9.2v12h-9.2z`, 'skinS')
  return {
    neck,
    behind,
    marks: [
      ...under,
      ...(Math.abs(side) > 0.6 ? [] : ears),
      ...ball,
      ...(window && !bald ? [window] : []),
      ...face,
      ...(Math.abs(side) > 0.6 ? ears : []),
      ...over,
      ...specs,
      ...hats,
    ],
  }
}

/** How far a drawing of someone reaches: left, up, right and down. */
export const PERSON_REACH: [number, number, number, number] = [52, 142, 52, 12]

/** The near side of a boat, to draw over someone's legs. 1 is the smallest. */
export function boat(size: number): Mark[] {
  const long = 70 + size * 26
  const high = 20 + size * 5
  return [
    ...(size > 1
      ? [
          fill(`M${-long * 0.62} -${high}v-46h${long * 0.5}v46z`, '#f4eee2'),
          fill(`M${-long * 0.56} -${high + 38}h${long * 0.36}v18h${-long * 0.36}z`, '#5d8f9b'),
          fill(`M${-long * 0.66} -${high + 46}h${long * 0.58}v-6h${-long * 0.58}z`, '#c8431f'),
        ]
      : []),
    body(
      `M${-long} -${high}H${long * 0.7}L${long * 1.1} -${high + 8}Q${long * 0.95} 4 ${long * 0.6} 6H${-long * 0.86}Q${-long} 0 ${-long} -${high}Z`,
      size > 1 ? '#3f7fb0' : '#c8431f',
      size > 1 ? '#2b5d86' : '#8f2f18',
      -2,
      -9,
    ),
    line(`M${-long} -${high}H${long * 0.7}L${long * 1.08} -${high + 7}`, '#fbf0d4', 4),
    {
      ...line(
        `M${-long - 8} 6q${long / 4} -7 ${long / 2} 0t${long / 2} 0t${long / 2} 0t${long / 2} 0`,
        '#dcebf0',
        3.5,
      ),
      alpha: 0.9,
    } as Mark,
  ]
}
