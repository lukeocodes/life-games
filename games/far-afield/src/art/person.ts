import type { Looks } from '../play/save.ts'
import { bars, bicycle, grip, handcycle, LIFT, pedalling } from './bike.ts'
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
}
const idOf = (name: string) => name.toLowerCase().replaceAll(' ', '-')
const colours = (text: string): Option[] =>
  text.split(', ').map((each) => {
    const [name = '', colour = ''] = each.split(' #')
    return { id: idOf(name), name, colour: `#${colour}` }
  })
const named = (text: string): Option[] => text.split(', ').map((name) => ({ id: idOf(name), name }))

const CLOTH =
  'Red #e8553b, Yellow #f3c145, Green #5f8f45, Teal #2f7a68, Blue #3f7fb0, Navy #33415f, Purple #7d5a9c, Pink #d96f83, White #f4eee2, Grey #8b9094, Black #2f2d35, Brown #8a5a3c, Khaki #b9a36b, Orange #e58a3c, Gold #dfae3c'

type Choice = {
  name: string
  group: 'Body' | 'Head' | 'Clothes'
  options: Option[]
  /** Any number of these go together */
  many?: true
}

/**
 * Every way someone can look. They choose all but their clothes when they start, and clothes are
 * things to own, which `seeds/base/kit.csv` lists.
 */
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
  scarfColour: {
    name: 'Scarf or bead colour',
    group: 'Head',
    options: colours(`Straw #f3e2b8, ${CLOTH}`),
  },
  face: {
    name: 'Face, as many as you like',
    group: 'Head',
    many: true,
    options: named(
      'Freckles, Rosy cheeks, Stubble, Moustache, Beard, Long beard, Bold brows, Lashes, Lipstick, Laughter lines, Scar, Vitiligo',
    ),
  },
  glasses: {
    name: 'Glasses',
    group: 'Clothes',
    options: named('None, Glasses, Sunglasses, Star glasses'),
  },
  hat: {
    name: 'Hat',
    group: 'Clothes',
    options: [
      ...named('Sun hat, None, Cap, Woolly hat, Flat cap'),
      { id: 'bucket-hat', name: 'Fishing hat' },
      { id: 'feather-hat', name: 'Feathered hat' },
      { id: 'captains-cap', name: 'Captain’s cap' },
      ...named('Top hat, Crown'),
    ],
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
    options: named(
      'None, Waistcoat, Jacket, Warm coat, Camouflage jacket, Rain jacket, Spotted jacket, Patchwork jacket',
    ),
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
    options: named('Shoes, Walking boots, Wellies, Quiet boots, Waders'),
  },
  shoes: { name: 'Shoe colour', group: 'Clothes', options: colours(`Dark #241f2b, ${CLOTH}`) },
  bag: { name: 'Bag', group: 'Clothes', options: named('Rucksack, None, Satchel') },
  bagColour: { name: 'Bag colour', group: 'Clothes', options: colours(`Moss #2f7a68, ${CLOTH}`) },
}
export const isMany = (part: string) => CHOICES[part]?.many === true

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
  /** On a bicycle: 0 when it's stopped, then 1 to 8 for each part of a turn of the pedals */
  ride?: number
  /** Somewhere that's too cold to go without a coat, so they borrow one */
  cold?: boolean
}

/** Someone with their feet at 0, 0, seen from any of the eight sides. */
export function person(
  looks: Looks,
  { facing = 'E', step = 0, arms, ride, cold = false }: Pose = {},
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
  // It was the same as a hat's once, and old photos still say so
  dye('scarf', colourOf(looks, looks.scarfColour ? 'scarfColour' : 'hatColour'))
  dye('top', colourOf(looks, 'top'))
  const patched = PATCHED[has('coat')]
  dye(
    'coat',
    patched
      ? patched.cloth
      : cold && has('coat') === 'none'
        ? '#3f7fb0'
        : colourOf(looks, 'coatColour'),
  )
  dye('legs', colourOf(looks, 'legsColour'))
  dye('shoe', OWN_SHADE[has('feet')] ?? colourOf(looks, 'shoes'))
  // Waders go over whatever's on their legs, and up to their chest
  const waders = has('feet') === 'waders'
  const bottoms = waders ? 'trousers' : has('legs')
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

  const coat = cold && ['none', 'waistcoat'].includes(has('coat')) ? 'warm-coat' : has('coat')
  const seated = wears('aid', 'wheelchair')
  const swing = seated ? 0 : (STEPS[step] ?? 0)
  const lower = seated ? 12 : 0
  /** On a bicycle with pedals. In a wheelchair, theirs clips to the front instead */
  const pedals = ride !== undefined && !seated
  const view = { front, side, at, near }
  const [shoulders, chest, waist, hips, chestDeep, waistDeep, hipsDeep] = BUILDS[
    has('shape')
  ] as (typeof BUILDS)[string]
  const bust = CHESTS[has('chest')] ?? 0

  type Layer = { near: number; marks: Mark[] }
  const layers: Layer[] = []
  const put = (depth: number, ...marks: Mark[]) => layers.push({ near: depth, marks })
  // Sitting down, their legs stay on the seat while the rest of them sinks into it. On a bicycle,
  // they stay on the pedals while the rest of them is lifted onto the saddle
  const legs: Layer[] = []
  // What hangs from the back of a wheelchair
  const hung: Mark[] = []

  // Legs and feet

  const leg = (left: number, out: number) => {
    const away = near(left, 0) < -1
    const [trousers, skin, shoe] = away ? ['legsS', 'skinS', 'shoeS'] : ['legs', 'skin', 'shoe']
    const cloth = waders ? shoe : trousers
    const wide = 8.5 + hips * 0.36
    const on = pedals ? pedalling(view, left, ride) : undefined
    const joints: Joint[] = on
      ? [on.joint(on.hip, 0, wide), on.joint(on.knee, 0, wide - 2), on.joint(on.foot, 4, 9)]
      : seated
        ? [
            joint(left, 26, 1, wide),
            joint(left, 25, 16, wide - 1),
            joint(left, 5, SEATED_FOOT, 9, 0.28),
          ]
        : [
            joint(left * 0.9, 37, 0, wide + 1),
            joint(left, 19, 2.5 + out / 3, wide - 2),
            joint(left, 4, out, 9, 0.35),
          ]
    const [a, b, c] = joints as [Joint, Joint, Joint]
    const kind = bottoms
    const metal = wears('aid', 'prosthetic-leg') && left > 0 && !waders
    const marks: Mark[] = []
    if (kind === 'trousers' && !metal)
      marks.push(
        ...(seated
          ? [fill(limb([b, [(b[0] + c[0]) / 2, (b[1] + c[1]) / 2, 10.5], c], true), cloth)]
          : [fill(limb(joints, true), cloth)]),
      )
    else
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
    // Their thighs lie along the seat
    if (seated) marks.push(line(`M${a[0]} ${a[1]}L${b[0]} ${b[1]}`, cloth, wide))
    else if (pedals) {
      if (kind !== 'trousers' || metal)
        marks.push(line(`M${a[0]} ${a[1]}L${b[0]} ${b[1]}`, cloth, wide - 1))
    } else if (kind === 'shorts' || (kind === 'trousers' && metal))
      marks.push(
        fill(
          limb([a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, wide], [b[0], b[1] + 3, wide]], true),
          cloth,
        ),
      )
    const boots = has('feet')
    const high = boots === 'wellies' || waders ? 14 : boots === 'shoes' ? 0 : 8
    const [foot, tilt] = seated ? [SEATED_FOOT, 0.28] : [out, 0.35]
    const heel = on
      ? on.joint({ ...on.foot, out: on.foot.out - 4 }, 2.5, 7.5)
      : joint(left, 2.5, foot - 3, 7.5, tilt)
    const toe = on
      ? on.joint({ ...on.foot, out: on.foot.out + 6.5 }, 2, 7)
      : joint(left * 1.05, 2, foot + 7.5, 7, tilt)
    if (high) {
      // Up the leg from the heel, and wide enough to tuck what they're wearing into
      const t = high / 15
      const [x, y] = [c[0] + (b[0] - c[0]) * t, c[1] + (b[1] - c[1]) * t]
      const tucked = kind === 'trousers' && !metal ? 9 + (b[2] - 9) * t : 8.5
      const half = Math.max(10.5, tucked + 1.2) / 2
      marks.push(
        fill(`M${x - half} ${y}H${x + half}L${heel[0] + 4.4} ${heel[1]}H${heel[0] - 4.4}Z`, shoe),
      )
    }
    const sole = (down: number, colour: string) =>
      line(`M${heel[0]} ${heel[1] + down}L${toe[0]} ${toe[1] + down}`, colour, 7.6)
    if (boots === 'quiet-boots' || waders) marks.push(sole(1, '#2f2d35'))
    marks.push(sole(-0.6, shoe))
    if (seated || pedals) legs.push({ near: near(left, 3), marks })
    else put(near(left, out / 2) - 20, ...marks)
  }
  leg(hips * 0.48 + 0.6, -swing)
  leg(-hips * 0.48 - 0.6, swing)
  if (seated && bottoms === 'skirt') {
    // Over their lap and both knees
    const half = Math.max(hips * 0.85, 12.5)
    const corners = [
      [half, 32, -5],
      [half, 22, -5],
      [half, 31, 17],
      [half + 0.5, 13, 19],
    ].flatMap(([left = 0, up = 0, out = 0]) => [at(left, up, out), at(-left, up, out)])
    legs.push({
      near: 99,
      marks: [body(curve(around(corners), true, 0.35), 'legs', 'legsS', -2, -2)],
    })
  }

  if (pedals && bottoms === 'skirt') {
    // From their hips over both knees
    const half = Math.max(hips * 0.85, 9)
    const corners = [half, -half].flatMap((left) => {
      const { knee, put } = pedalling(view, (Math.sign(left) * hips) / 2, ride)
      return [
        put(left, 50, -4),
        put(left, 38, -5),
        put(knee.left * 1.5, knee.up + 5, knee.out + 2),
        put(knee.left * 1.5, knee.up - 6, knee.out + 4),
      ]
    })
    legs.push({
      near: 9,
      marks: [body(curve(around(corners), true, 0.35), 'legs', 'legsS', -2, -2)],
    })
  }

  // Hair and hoods go over whatever's on their back
  const neck = front < -0.3 && has('bag') === 'rucksack' ? near(0, -13) + 0.5 : 5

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
  if (bottoms === 'skirt' && !seated && !pedals) {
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
  const folds: Mark[] = []
  if (bust && front > 0.3 && ['none', 'waistcoat'].includes(coat)) {
    const [x, y] = at(0, 60, chestDeep)
    const half = chest * 0.72 * front
    folds.push(
      line(
        `M${x - half} ${y - 1}q${half / 2} ${bust * 0.8} ${half} 0q${half / 2} ${bust * 0.8} ${half} 0`,
        'topS',
        1.5,
      ),
    )
  }
  trunk.push(body(outline(0, 34), 'top', 'topS', -3, -3, folds))
  if (waders) {
    const wide = across(chest, chestDeep + bust) + 2
    const braces = [-7, 7].flatMap((left) => {
      const [x] = at(left, 0, front > 0 ? 8 : -8)
      return [line(`M${x} -80V-62`, 'shoeS', 3)]
    })
    trunk.push({
      clip: [outline(0.6, 34)],
      marks: [
        ...braces,
        body(`M${-wide} -63h${wide * 2}v32h${-wide * 2}z`, 'shoe', 'shoeS', -3, 0),
      ],
    })
  }
  // Patches go round them, so they turn when they do
  const patch = (x: number, y: number, r: number, i: number, thin = 1) => {
    const { colours = [], size = 1 } = patched ?? {}
    return dot(x, y, r * size * thin, colours[i % colours.length] ?? 'coatS', r * size * 0.7)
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
    const rain = coat === 'rain-jacket'
    const shell = outline(
      warm ? 3 : rain ? 2.2 : 1.4,
      (warm || rain) && !seated && !pedals ? (rain ? 27 : 22) : 34,
      (warm || rain) && !seated ? 2 : 0,
    )
    const patches = patched
      ? PATCHES.flatMap(([round, up, r], i) => {
          const angle = turn + (round * Math.PI) / 180
          const facing = Math.cos(angle)
          if (facing < 0.1) return []
          const x = Math.sin(angle) * across(Math.max(chest, waist), Math.max(chestDeep, waistDeep))
          return [patch(x, -up, r, i, Math.max(0.5, facing))]
        })
      : []
    // Whatever's on a coat is cut off at its edges
    const inside =
      coat === 'waistcoat'
        ? opening(13, 'top', 33)
        : opening(rain ? 3 : 6, warm || rain ? 'coatS' : 'top', 20)
    trunk.push(body(shell, 'coat', 'coatS', -3, -3, [...patches, ...inside]))
    if (rain) {
      // Its hood's down
      const half = across(9.5, 8)
      const [x] = at(0, 0, -3)
      put(
        neck - 0.15,
        fill(
          limb([
            [x - half, -77, 8],
            [x, front > 0.3 ? -75 : -73, front > 0.3 ? 7 : 13],
            [x + half, -77, 8],
          ]),
          'coatS',
        ),
      )
    }
    if (warm) {
      const half = across(9, 8)
      put(
        neck - 0.15,
        fill(
          limb([
            [-half, -77, 9],
            [0, front > 0.3 ? -73.5 : -76.5, 9],
            [half, -77, 9],
          ]),
          '#f4eee2',
        ),
      )
    }
  }
  put(0, ...trunk)

  // Arms hang clear of their sides, whatever shape those are
  const reach = shoulders + 1
  const elbow = Math.max(reach + 2.6, waist + 3)
  const wrist = Math.max(reach + 2, hips + 1.5, waist + 1)
  const armDepth = (left: number) => {
    const ahead = arms || ride !== undefined
    const depth = near(left, ahead ? 14 : seated ? 4 : 0)
    return ahead ? depth + (front > 0.3 ? 6 : 0) : Math.abs(depth) < 1.5 ? 1.5 : depth
  }

  // What they carry

  const bag = has('bag')
  if (bag === 'rucksack') {
    if (front > 0.3 && !seated)
      for (const left of [-7.5, 7.5]) {
        const [x] = at(left, 0, 8)
        put(1.2, {
          // Cut off where they go over the shoulder
          clip: [outline(1.4, 34)],
          marks: [line(`M${x} -78Q${x + side * 3} -64 ${x + left * 0.25} -52`, 'bagS', 3.4)],
        })
      }
    const [x, y] = at(0, 57 - lower, seated ? -18 : -chestDeep - 6)
    const half = across(11.5, 7)
    const pack = body(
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
    )
    if (seated) hung.push(pack)
    else put(near(0, -13), pack)
  } else if (bag === 'satchel') {
    const [x, y] = at(-waist - 3, 41, -1)
    const [sx, sy] = at(shoulders * 0.7, 77, 0)
    const half = across(3.5, 9)
    // It hangs behind their arm, so they never lose a hand
    const depth = armDepth(-reach) - 0.3
    put(
      Math.abs(front) > 0.3 ? 1.1 : depth,
      Math.abs(front) > 0.3
        ? line(`M${sx} ${sy}L${x} ${y - 7}`, 'bagS', 3.6)
        : line(`M${x - 5} ${y - 7}L${side} -77L${x + 5} ${y - 7}`, 'bagS', 3),
    )
    put(depth, body(`M${x - half} ${y - 8}h${half * 2}v17h${-half * 2}z`, 'bag', 'bagS', -2, -3))
  }

  // Arms

  const sleeve = coat === 'none' || coat === 'waistcoat' ? 'top' : 'coat'
  const arm = (left: number, forward: number) => {
    const s = Math.sign(left)
    const held = ride === undefined ? undefined : grip(ride, seated)
    // From the ground, so allow for how far they've been lifted or lowered
    const high = held ? held.up + lower - (pedals ? LIFT : 0) : 0
    const joints: Joint[] = held
      ? [
          joint(left, 72, 0, 10),
          joint(left + s * 3, (72 + high) / 2 - 4, held.out * 0.45, 9.5),
          joint(s * held.left, high + 1, held.out, 8),
        ]
      : arms === 'hold'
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
    const shape = limb(joints)
    put(
      armDepth(left),
      // A shade darker than their body, or they'd vanish against it
      fill(shape, `${sleeve}S`),
      ...(patched
        ? [
            {
              clip: [shape],
              marks: joints.flatMap(([x, y], i) => [
                patch(x - 2, y - 2, 4, i),
                patch(x + 3, y + 6, 4, i + 1),
              ]),
            },
          ]
        : []),
      dot(hand[0], hand[1], 4.8, away ? 'skinS' : 'skin'),
    )
  }
  arm(reach, swing * 0.9)
  arm(-reach, -swing * 0.9)
  if (ride !== undefined)
    put(Math.min(near(0, 19), armDepth(reach) - 0.2, armDepth(-reach) - 0.2), {
      move: [1, 0, 0, 1, 0, pedals ? LIFT : -lower],
      marks: bars(view, ride, seated),
    })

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

  // Both hands are busy with a fish or a camera
  if (wears('aid', 'walking-stick') && !seated && !arms && !pedals) {
    const [x, y] = at(-wrist, 42, 2 - swing * 0.9)
    const [fx, fy] = at(-wrist - 1, 2, 5 - swing * 0.6, 0.35)
    put(
      armDepth(-reach) - 0.1,
      line(`M${x - 7} ${y - 1}q1 -6 5 -5q3 1 3 5L${fx} ${fy}`, '#7d5533', 3.2),
    )
  }

  // Head, and the chair, then everything from the furthest to the nearest

  const top = headOf({ has, wears, cold, front, side, at, near })
  // Long hair falls behind them when they face us, and down their back when they don't
  if (top.behind.length) put(front > 0.3 ? -30 : neck - 0.1, ...top.behind)
  put(neck - 0.2, top.neck)
  if (top.below.length) put(neck - 0.1, ...top.below)
  put(neck, ...top.marks)
  // Braids hang over their shoulders
  if (top.front.length) put(20, ...top.front)

  const sorted = (some: Layer[]) =>
    some.sort((a, b) => a.near - b.near).flatMap(({ marks }) => marks)
  // The wheel a wheelchair's pulled by is in front of them
  const pulled = seated && ride !== undefined ? handcycle(view, ride) : []
  const all: Mark[] = seated
    ? [
        ...(front > -0.3 ? [] : pulled),
        ...(front > -0.3 ? hung : []),
        ...chair(front, side, at, false),
        ...(front > -0.3 ? [] : sorted(legs)),
        { move: [1, 0, 0, 1, 0, lower], marks: sorted(layers) },
        ...(front > -0.3 ? sorted(legs) : []),
        ...chair(front, side, at, true),
        ...(front > -0.3 ? pulled : hung),
      ]
    : pedals
      ? [
          ...sorted([...legs, ...bicycle(view, ride)]),
          { move: [1, 0, 0, 1, 0, -LIFT], marks: sorted(layers) },
        ]
      : sorted(layers)
  const tall = HEIGHTS[has('height')] ?? 1
  return {
    marks: tall === 1 ? all : [{ move: [(1 + tall) / 2, 0, 0, tall, 0, 0], marks: all }],
    palette,
  }
}

/** How far in front of them their feet are, sitting down */
const SEATED_FOOT = 15
/** Shoes that only come in one colour */
const OWN_SHADE: Record<string, string> = { 'quiet-boots': '#6b5a48', waders: '#66734d' }
/** Coats with patches all over them, which only come in their own colours */
const PATCHED: Record<string, { cloth: string; colours: string[]; size?: number }> = {
  'camouflage-jacket': { cloth: '#7c8556', colours: ['#a89a6a', '#4f5b3a'] },
  'spotted-jacket': { cloth: '#e3ae55', colours: ['#5b3a22'], size: 0.6 },
  'patchwork-jacket': {
    cloth: '#33415f',
    colours: ['#e8553b', '#f3c145', '#5f8f45', '#d96f83', '#3f9c98'],
  },
}
/** Patches on a coat: how far round, how high and how big */
const PATCHES: [number, number, number][] = [
  [-75, 72, 5],
  [-50, 50, 5],
  [-35, 65, 6],
  [-15, 42, 5],
  [15, 73, 4],
  [30, 55, 6],
  [55, 69, 5],
  [60, 42, 5],
  [95, 58, 5],
  [115, 71, 5],
  [135, 47, 6],
  [160, 62, 5],
  [185, 74, 4],
  [195, 45, 5],
  [215, 59, 6],
  [240, 71, 5],
  [250, 43, 5],
  [265, 60, 5],
]

/** The outline around some points, as a stretched band would lie */
function around(points: [number, number][]): Spot[] {
  const sorted = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const half = (some: [number, number][]) => {
    const kept: [number, number][] = []
    for (const point of some) {
      for (;;) {
        const [a, b] = [kept.at(-2), kept.at(-1)]
        if (!a || !b) break
        if ((b[0] - a[0]) * (point[1] - a[1]) > (b[1] - a[1]) * (point[0] - a[0])) break
        kept.pop()
      }
      kept.push(point)
    }
    return kept.slice(0, -1)
  }
  return [...half(sorted), ...half(sorted.reverse())]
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
    fill(`M${bx - half} -63h${half * 2}v40h${-half * 2}z`, '#4a5056'),
    line(`M${bx - half} -66v43M${bx + half} -66v43`, '#2f2d35', 3.4),
  ]
  const [a, b] = [at(-9, 0, SEATED_FOOT + 2, 0.28), at(9, 0, SEATED_FOOT + 2, 0.28)]
  const rest = line(`M${a[0] - 3} ${a[1]}L${b[0] + 3} ${b[1]}`, '#4a5056', 4)
  if (over)
    return [
      ...(front < -0.3 ? back : []),
      ...(nearest ? wheel(nearest * 16) : [...wheel(-16), ...wheel(16)]),
    ]
  const [sx, sy] = at(0, 24, 3)
  const seat = Math.hypot(14 * front, 15 * side)
  return [
    ...(nearest ? wheel(-nearest * 16) : []),
    rest,
    ...(front < -0.3 ? [] : back),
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

/** Half as wide as a head is, at each height: round on top, with a squarer jaw. */
const HEAD = 12.2
const headWide = (up: number) => {
  const [high, k] = up > 90 ? [13.2, 2] : [12.9, 2.4]
  return HEAD * (1 - Math.min(0.98, Math.abs(up - 90) / high) ** k) ** (1 / k)
}
const HIDES_EARS = ['headscarf', 'long', 'bob', 'afro', 'wavy', 'locs']

/** A head is a ball. Things on it are placed by how far round and how high they are. */
function headOf({ has, wears, cold, front, side, at }: Heads): {
  marks: Mark[]
  /** Behind all of them, or down their back */
  behind: Mark[]
  /** Under their chin, and over their clothes */
  below: Mark[]
  /** In front of their shoulders */
  front: Mark[]
  neck: Mark
} {
  const [cx, cy] = [side * 1.5, -91]
  const hair = has('hair')
  const hat = cold && has('hat') === 'none' ? 'woolly-hat' : has('hat')
  const turn = Math.atan2(side, front)
  /** How far round from us, from -180 to 180 degrees but in radians. Past 90, it's out of sight. */
  const angleOf = (round: number) => {
    const angle = turn + (round * Math.PI) / 180
    return Math.atan2(Math.sin(angle), Math.cos(angle))
  }
  /** A point on the head, in degrees round from the nose. Kept at the edge once it's out of sight. */
  const on = (round: number, up: number, r = 11.4): [number, number] => {
    const angle = angleOf(round)
    const kept = Math.max(-1.52, Math.min(1.52, angle))
    return [cx + (Math.sin(kept) * r * headWide(up)) / HEAD, -up + Math.cos(angle) * 0.6]
  }
  const seen = (round: number, limit = 80) =>
    Math.cos(angleOf(round)) > Math.cos((limit * Math.PI) / 180)
  /** How narrow something flat on the head looks from here */
  const thin = (round: number) => Math.max(0.5, Math.cos(angleOf(round)))

  const heights = [103, 102, 100, 96, 90, 85, 81, 78.5, 77.4]
  const skull = curve([
    ...heights.map((up): Spot => [cx + headWide(up), -up]),
    ...heights.toReversed().map((up): Spot => [cx - headWide(up), -up]),
  ])
  /** A patch of colour on the head, which stops at its edge as they turn */
  const patch = (points: [number, number][], colour: string, alpha?: number): Mark => ({
    clip: [skull],
    marks: [
      {
        ...fill(
          curve(
            points.map(([round, up]): Spot => {
              const angle = angleOf(round)
              return Math.abs(angle) > Math.PI / 2
                ? [cx + Math.sign(angle) * 18, -up]
                : [cx + Math.sin(angle) * HEAD, -up]
            }),
          ),
          colour,
        ),
        ...(alpha === undefined ? {} : { alpha }),
      } as Mark,
    ],
  })
  const facing = front > -0.5
  const bald = hair === 'none'
  const scalp = hair === 'buzz-cut' || hair === 'mohawk'
  const scarf = hair === 'headscarf'
  const covered = hat !== 'none'
  // Under a hat of the same colour, a headscarf is a shade darker
  const [cloth, fold] = covered ? ['scarfS', 'scarf'] : ['scarf', 'scarfS']

  // The face shows through the hair, further round the more they turn
  const window: Mark[] =
    facing && !bald
      ? [
          patch(
            [
              [-60, 97],
              [-30, 100.5],
              [0, 101.5],
              [30, 100.5],
              [60, 97],
              [66, 88],
              [68, 79],
              [0, 74],
              [-68, 79],
              [-66, 88],
            ],
            'skin',
          ),
        ]
      : []

  const behind: Mark[] = []
  const below: Mark[] = []
  const loose: Mark[] = []
  const under: Mark[] = []
  const over: Mark[] = []
  const back = front < -0.3
  /** Hair down to `foot`, which hangs further back than the head it grows from */
  const long = (foot: number, wide: number) => {
    const half = wide * (0.72 + 0.28 * Math.abs(front))
    const x = cx - side * 5
    const [l, r] = back ? [cx - side - 13.2, cx - side + 13.2] : [x - half, x + half]
    return fill(
      curve([
        [l + 3.6, -100.5],
        [cx - side * 3, -105.6],
        [r - 3.6, -100.5],
        [r, -88],
        [x + half * 0.95, -(84 + foot) / 2],
        [x + half * 0.9, -foot],
        [x, -foot + 2],
        [x - half * 0.9, -foot],
        [x - half * 0.95, -(84 + foot) / 2],
        [l, -88],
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
    for (const round of [80, 113, 146, 180, 214, 247, 280]) {
      const angle = angleOf(round)
      const x = cx + Math.sin(angle) * 12
      // The ones on our side of their head fall over their clothes
      ;(Math.cos(angle) > 0 ? below : behind).push(
        line(`M${x} -91Q${x * 1.12} -78 ${x * 1.08} -64`, 'hair', 4.8),
      )
    }
  if (hair === 'ponytail') {
    const [x, y] = at(0, 97, -12)
    ;(back ? over : behind).push(
      fill(
        limb([
          [x, y, 7],
          [x - side * 6, y + 10, 9],
          [x - side * 5, y + 30, 5],
        ]),
        'hair',
      ),
      dot(x, y + 2, 3, 'hairS'),
    )
  }
  if (hair === 'bun') {
    // A hat leaves room for one only at the nape
    const [x, y] = covered ? at(0, 86, -13) : at(0, 104, -10)
    ;(back ? over : under).push(dot(x, y, 7, 'hairS'), dot(x - 0.6, y - 0.8, 6.2, 'hair'))
  }
  if (hair === 'afro')
    under.push(
      covered
        ? dot(cx - side * (back ? 2 : 7), -88, 18, 'hair', 14)
        : dot(cx - side * (back ? 2 : 6), -97, 19, 'hair', 18),
    )
  if (hair === 'braids')
    for (const s of [-1, 1]) {
      const angle = angleOf(s * 98)
      const x = cx + Math.sin(angle) * 12.6
      // The far one comes out from under their chin
      const far = !back && side * s > 0.3
      if (far && side * s > 0.9) continue
      ;(far ? below : loose).push(
        line(`M${x} -85Q${x + Math.sign(x) * 2} -74 ${x + Math.sign(x)} -60`, 'hair', 5),
        dot(x + Math.sign(x), -61, 2.9, 'scarf'),
      )
    }
  if (scarf) {
    // Wrapped under their chin, or down their back
    const x = cx - side * 2
    const foot = back ? 62 : 68
    below.push(
      fill(
        curve([
          [x - 13.2, -90],
          [x, -96],
          [x + 13.2, -90],
          [x + 13.6, -76],
          [x + 6, -foot - 2],
          [x, -foot],
          [x - 6, -foot - 2],
          [x - 13.6, -76],
        ]),
        cloth,
      ),
      line(`M${x - 11.5} -78Q${x} -69 ${x + 11.5} -79`, fold, 1.3),
      line(`M${x - 8} -73.5Q${x + 1} -${foot} ${x + 10} -75.5`, fold, 1.3),
    )
  }

  const crown = scarf ? cloth : 'hair'
  const ball: Mark[] =
    bald || scalp
      ? [
          fill(skull, 'skin'),
          ...(scalp
            ? [{ ...fill(skull, 'hair'), alpha: hair === 'mohawk' ? 0.3 : 0.8 } as Mark]
            : []),
        ]
      : [
          // A little further back than their face, so none of it's in front of their nose
          dot(cx - side * 1.3, cy - 1, scarf ? 13.8 : 13, crown, scarf ? 14 : 13.4),
          ...(back ? [dot(cx, cy + 5, 11.6, crown, 10)] : []),
        ]
  if (hair === 'mohawk' && !covered)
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
    for (const degrees of [-112, -84, -56, -28, 0, 28, 56, 84, 112]) {
      const a = (degrees * Math.PI) / 180
      // None in front of their face, and none coming through a hat
      if (Math.sin(a) * side > 0.65 || (covered && Math.abs(degrees) < 70)) continue
      if (Math.abs(degrees) > 90 && Math.sin(a) * side > -0.5 && !back) continue
      ball.push(dot(cx - side * 2 + Math.sin(a) * 11.5, cy - 1 - Math.cos(a) * 11.5, 5.6, 'hair'))
    }

  // Ears, and what's in them
  const ears: Mark[] = []
  const flat = Math.abs(side) > 0.6
  const aided = side > 0.2 ? -1 : 1
  const aid = wears('aid', 'hearing-aid')
  for (const s of [-1, 1]) {
    // Turned even halfway, their far ear's behind their head
    if (flat && side * s > 0) continue
    // Long hair's tucked behind an ear with a hearing aid in it
    if (HIDES_EARS.includes(hair) && !(aid && s === aided && !scarf)) continue
    const [x, y] = on(s * 88, 90, 11.8)
    ears.push(dot(flat ? x - side : x, y, flat ? 2.8 : 2.2, 'skinS', 3.4))
  }
  if (aid) {
    const [x, y] = on(aided * 86, 91, 12)
    ears.push(line(`M${x} ${y - 3}q${x > cx ? 3 : -3} 4 0 7`, '#e8553b', 2.6))
  }

  const face: Mark[] = []
  if (facing) {
    const feature = (id: string) => wears('face', id)
    const bearded = feature('beard') || feature('long-beard')
    if (feature('vitiligo')) {
      const pale = has('skin') === 'tone-8' ? '#fffaf4' : '#f8dcc6'
      face.push(
        patch(
          [
            [28, 97],
            [50, 95],
            [52, 88],
            [34, 86],
            [24, 91],
          ],
          pale,
          0.75,
        ),
        patch(
          [
            [-24, 83],
            [-6, 82],
            [-8, 79],
            [-28, 79.5],
          ],
          pale,
          0.75,
        ),
      )
    }
    if (feature('rosy-cheeks'))
      for (const round of [-42, 42])
        if (seen(round))
          face.push({
            ...dot(...on(round, 86), 3.2 * thin(round), '#e2694a', 2.6),
            alpha: 0.45,
          } as Mark)
    if (feature('freckles'))
      for (const [round, up] of [
        [-44, 88],
        [-34, 86],
        [-26, 88.4],
        [26, 88.4],
        [34, 86],
        [44, 88],
      ] as const)
        if (seen(round)) face.push(dot(...on(round, up), 0.9, 'skinS'))
    if (feature('laughter-lines'))
      for (const s of [-1, 1])
        if (seen(s * 30)) {
          const [[ax, ay], [bx, by]] = [on(s * 20, 87), on(s * 28, 82.5)]
          face.push(line(`M${ax} ${ay}Q${bx} ${ay + 1} ${bx} ${by}`, 'skinS', 1))
        }
    if (feature('scar') && seen(40, 86)) {
      const [[ax, ay], [bx, by]] = [on(44, 96), on(34, 85)]
      face.push(line(`M${ax} ${ay}L${bx} ${by}`, '#d98d78', 1.4))
    }
    if (feature('stubble'))
      face.push(
        patch(
          [
            [-64, 88],
            [-30, 84.5],
            [0, 85.5],
            [30, 84.5],
            [64, 88],
            [52, 79],
            [0, 75],
            [-52, 79],
          ],
          'hair',
          0.32,
        ),
      )
    if (bearded) {
      const [down, chin] = feature('long-beard') ? [65, 42] : [74.5, 24]
      // It stands out from their chin, and it's narrower the further down it goes
      const points: [number, number][] = [
        [-66, 90],
        [-34, 84.5],
        [0, 85.5],
        [34, 84.5],
        [66, 90],
        [70, 79],
        [chin, down],
        [0, down - 0.6],
        [-chin, down],
        [-70, 79],
      ]
      face.push(
        fill(
          curve(
            points
              .filter(([round]) => Math.abs(angleOf(round)) < 1.6)
              .map(([round, up]): Spot => {
                const r = 12.5 - Math.max(0, 79 - up) * 0.42
                return [cx + Math.sin(angleOf(round)) * r, -up]
              }),
          ),
          'hair',
        ),
      )
    }
    for (const round of [-30, 30]) {
      if (!seen(round)) continue
      const [x, y] = on(round, 91.5, 10.4)
      const k = thin(round)
      face.push(dot(x, y, 1.65 * Math.max(0.75, k), '#241c1a', 2))
      if (feature('lashes')) {
        const s = Math.sign(x - cx - side * 6) || 1
        face.push(
          line(
            `M${x - 2 * k} ${y - 1.4}Q${x} ${y - 3.6} ${x + 2 * k} ${y - 1.4}M${x + s * 1.6 * k} ${y - 2}l${s * 1.8 * k} -1.4`,
            '#241c1a',
            1,
          ),
        )
      }
      const wide = 2.4 * k
      face.push({
        clip: [skull],
        marks: [
          line(
            `M${x - wide} ${y - 4.6}q${wide} -1.6 ${wide * 2} 0`,
            bald || scarf ? '#5a4238' : 'hair',
            feature('bold-brows') ? 2.2 : 1,
          ),
        ],
      })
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
        ),
      )
    // From the side, we see one corner of their mouth and the middle
    const profile = Math.abs(side) > 0.9
    const [from, to] = profile ? [-38 * side, -4 * side] : [-17, 17]
    const [[ma, mb], [mc, md]] = [on(from, 82.6), on(to, profile ? 82 : 82.6)]
    const [me, mf] = on((from + to) / 2, profile ? 81.4 : 80.6)
    if (feature('lipstick'))
      face.push({
        clip: [skull],
        marks: [
          fill(
            curve([
              [ma, mb],
              [me, mb - 1.2],
              [mc, md],
              [me, mf + 1],
            ]),
            '#b8354a',
          ),
        ],
      })
    else face.push(line(`M${ma} ${mb}Q${me} ${mf} ${mc} ${md}`, bearded ? 'skin' : 'skinS', 1.5))
  }

  const specs: Mark[] = []
  if (facing && has('glasses') !== 'none') {
    const dark = has('glasses') === 'sunglasses'
    const eyes = [-30, 30]
      .filter((round) => seen(round))
      .map((round) => [...on(round, 91.5, 10.8), 3.9 * Math.max(0.6, thin(round))] as const)
    for (const [x, y, half] of eyes)
      specs.push(
        ...(has('glasses') === 'star-glasses'
          ? [
              fill(star(x, y, half * 1.75, 6.6), '#2f2d35'),
              fill(star(x, y, half * 1.2, 4.6), '#f3c145'),
            ]
          : [
              dark
                ? dot(x, y, half, '#2f2d35', 3.4)
                : {
                    stroke: '#2f2d35',
                    d: `M${x - half} ${y}a${half} 3.6 0 1 0 ${half * 2} 0a${half} 3.6 0 1 0 ${-half * 2} 0`,
                    width: 1.3,
                  },
            ]),
      )
    const [one, two] = eyes
    if (one && two)
      specs.push(line(`M${one[0] + one[2]} ${one[1]}L${two[0] - two[2]} ${two[1]}`, '#2f2d35', 1.3))
    const nearest = side > 0 ? one : eyes.at(-1)
    if (flat && nearest) {
      // Back to their ear, or to where it goes under their hair
      const [x, y, half] = nearest
      const s = Math.sign(side)
      const [end] = on(s * (HIDES_EARS.includes(hair) ? -62 : -84), 92, HEAD)
      specs.push(line(`M${x - s * half} ${y - 0.6}L${end} ${y - 1}`, '#2f2d35', 1.3))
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
  /** A point on the side of a hat, which is straighter than a head */
  const onHat = (round: number, up: number): [number, number] => {
    const angle = angleOf(round)
    return [cx + Math.sin(angle) * 12, -up + Math.cos(angle) * 1.8]
  }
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
  if (hat === 'bucket-hat')
    hats.push(
      dot(cx, -100, 18, 'hatS', 6),
      dome(13.6, 13, 102),
      line(`M${cx - 13.2} -103.4Q${cx} -99.4 ${cx + 13.2} -103.4`, 'hatS', 2.4),
      // Flies, for fishing with
      ...[-50, 10, 65, 130, 200, 260]
        .filter((round) => seen(round))
        .map((round, i) => dot(...onHat(round, 106), 1.7, i % 2 ? '#f3c145' : '#e8553b')),
    )
  if (hat === 'feather-hat') {
    const angle = angleOf(75)
    const x = cx + Math.sin(angle) * 12.5
    const lean = Math.sign(Math.sin(angle) || 1)
    const feather = [
      fill(`M${x} -103q${lean * 1} -13 ${lean * 9} -21q${lean * 2} 13 ${lean * -5} 21z`, '#e8553b'),
      line(`M${x} -102q${lean * 3} -11 ${lean * 8} -18`, '#fbf0d4', 1),
    ]
    const behindIt = Math.cos(angle) < 0
    hats.push(
      dot(cx, -101, 20, 'hatS', 5.4),
      dot(cx, -102, 20, 'hat', 5),
      ...(behindIt ? feather : []),
      dome(13.4, 15, 102),
      line(`M${cx - 13} -103.4Q${cx} -99.4 ${cx + 13} -103.4`, '#5b3f2a', 3.2),
      ...(behindIt ? [] : feather),
    )
  }
  if (hat === 'captains-cap') {
    const peak = dot(
      cx + side * 14,
      -99 + front * 2.4,
      6 + 6 * Math.abs(front),
      '#22283a',
      2.6 + Math.max(0, front) * 1.6,
    )
    if (front < -0.3) hats.push(peak)
    hats.push(
      dome(16.4, 12, 103),
      line(`M${cx - 12.4} -101.6Q${cx} -98.6 ${cx + 12.4} -101.6`, '#33415f', 5),
    )
    if (front >= -0.3) hats.push(peak)
    if (seen(0)) hats.push(dot(...onHat(0, 105.5), 2.5 * thin(0), '#dfae3c', 2.5))
  }
  if (hat === 'top-hat')
    hats.push(
      dot(cx, -101, 18.5, 'hatS', 4.6),
      dot(cx, -101.8, 18.5, 'hat', 4.2),
      fill(
        `M${cx - 11.6} -102L${cx - 12.8} -124H${cx + 12.8}L${cx + 11.6} -102Q${cx} -98.400 ${cx - 11.6} -102z`,
        'hat',
      ),
      dot(cx, -124, 12.8, 'hatS', 2.6),
      line(`M${cx - 11.7} -104.6Q${cx} -101 ${cx + 11.7} -104.6`, '#c8431f', 4),
    )
  if (hat === 'crown') {
    const points = [-12.5, -6.2, 0, 6.2, 12.5]
    const top = points
      .map(
        (x, i) => `L${cx + x * 1.12} ${i % 2 ? -113 : -118}${i < 4 ? `L${cx + x + 3.1} -109` : ''}`,
      )
      .join('')
    hats.push(
      dot(cx, -106, 12.6, '#a97519', 3.4),
      fill(
        `M${cx - 12.8} -101${top}L${cx + 12.8} -101Q${cx} -96.500 ${cx - 12.8} -101z`,
        '#e9b44f',
      ),
      line(`M${cx - 12.4} -101.6Q${cx} -97.600 ${cx + 12.4} -101.6`, '#c98f2a', 2.4),
      ...[-60, 0, 60, 120, 180, 240]
        .filter((round) => seen(round))
        .map((round, i) => dot(...onHat(round, 105), 1.9, i % 2 ? '#c8431f' : '#3f7fb0')),
    )
  }

  const nape = fill(`M${side - 4.6} -85h9.2v9.5q-4.6 4.5 -9.2 0z`, 'skinS')
  return {
    neck: nape,
    behind,
    below,
    front: loose,
    marks: [
      ...under,
      ...(Math.abs(side) > 0.6 ? [] : ears),
      ...ball,
      ...window,
      ...face,
      ...(Math.abs(side) > 0.6 ? ears : []),
      ...over,
      ...specs,
      ...hats,
    ],
  }
}

/** A five-pointed star, as wide and as tall as it's told */
const star = (x: number, y: number, wide: number, tall: number) =>
  `M${Array.from({ length: 10 }, (_, i) => {
    const angle = (i * Math.PI) / 5
    const r = i % 2 ? 0.5 : 1
    return `${x + Math.sin(angle) * wide * r} ${y - Math.cos(angle) * tall * r}`
  }).join('L')}z`

/** How far a drawing of someone reaches: left, up, right and down. */
export const PERSON_REACH: [number, number, number, number] = [52, 142, 52, 12]
export const RIDER_REACH: [number, number, number, number] = [60, 154, 60, 20]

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
