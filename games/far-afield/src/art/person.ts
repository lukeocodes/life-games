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

type Option = { id: string; name: string; colour?: string }
const colours = (text: string): Option[] =>
  text.split(', ').map((each) => {
    const [name = '', colour = ''] = each.split(' #')
    return { id: name.toLowerCase().replaceAll(' ', '-'), name, colour: `#${colour}` }
  })
const named = (text: string): Option[] =>
  text.split(', ').map((name) => ({ id: name.toLowerCase().replaceAll(' ', '-'), name }))

const CLOTH =
  'Red #e8553b, Yellow #f3c145, Green #5f8f45, Teal #2f7a68, Blue #3f7fb0, Navy #33415f, Purple #7d5a9c, Pink #d96f83, White #f4eee2, Grey #8b9094, Black #2f2d35, Brown #8a5a3c, Khaki #b9a36b, Orange #e58a3c'

/** Everything someone can choose about how they look. The first of each is where they start. */
export const CHOICES: Record<string, { name: string; group: string; options: Option[] }> = {
  shape: { name: 'Body shape', group: 'You', options: named('Medium, Slim, Broad, Round') },
  skin: {
    name: 'Skin tone',
    group: 'You',
    options: colours(
      'Tone 1 #8d5a3c, Tone 2 #5a3825, Tone 3 #6f452e, Tone 4 #a9714c, Tone 5 #c68d63, Tone 6 #dba981, Tone 7 #efc7a4, Tone 8 #f8dcc6',
    ),
  },
  hair: {
    name: 'Hair',
    group: 'You',
    options: named('Short, None, Curly, Long, Bun, Afro, Braids, Bob, Headscarf'),
  },
  hairColour: {
    name: 'Hair colour',
    group: 'You',
    options: colours(
      'Black #241c1a, Dark brown #45302b, Brown #7a4f33, Ginger #c2622d, Blond #dcb264, Grey #a5a5a3, White #ece8e0, Blue #3f7fb0, Pink #d96f83, Green #5f8f45',
    ),
  },
  face: {
    name: 'Face',
    group: 'You',
    options: named('Plain, Freckles, Beard, Moustache, Rosy cheeks'),
  },
  glasses: { name: 'Glasses', group: 'You', options: named('None, Glasses, Sunglasses') },
  aid: {
    name: 'Aids',
    group: 'You',
    options: named('None, Hearing aid, Prosthetic leg, Wheelchair, Walking stick'),
  },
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
  coat: { name: 'Coat', group: 'Clothes', options: named('None, Waistcoat, Jacket, Warm coat') },
  coatColour: { name: 'Coat colour', group: 'Clothes', options: colours(CLOTH) },
  legs: { name: 'Bottoms', group: 'Clothes', options: named('Trousers, Shorts, Skirt') },
  legsColour: {
    name: 'Bottoms colour',
    group: 'Clothes',
    options: colours(`Slate #46586b, ${CLOTH}`),
  },
  shoes: { name: 'Shoes', group: 'Clothes', options: colours(`Dark #241f2b, ${CLOTH}`) },
  bag: { name: 'Bag', group: 'Clothes', options: named('Rucksack, None, Satchel') },
  bagColour: { name: 'Bag colour', group: 'Clothes', options: colours(`Moss #2f7a68, ${CLOTH}`) },
}

const colourOf = (looks: Looks, part: string) => {
  const options = CHOICES[part]?.options ?? []
  return (options.find(({ id }) => id === looks[part]) ?? options[0])?.colour ?? '#888888'
}

/** How far each foot is from where it rests: standing still, then four steps. */
const STEPS = [0, 8, 0, -8, 0]
const WIDE: Record<string, number> = { slim: 0.82, broad: 1.18, round: 1.38 }

export type Pose = {
  /** 0 to stand still, and 1 to 4 for each part of a step */
  step?: number
  /** `hold` puts both arms out for a fish, and `camera` lifts the camera up */
  arms?: 'hold' | 'camera'
  /** Somewhere that's too cold to go without a coat, so they borrow one */
  cold?: boolean
}

/** Someone facing right, with their feet at 0, 0. */
export function person(
  looks: Looks,
  { step = 0, arms, cold = false }: Pose = {},
): {
  marks: Mark[]
  palette: Palette
} {
  const has = (part: string) => looks[part] ?? CHOICES[part]?.options[0]?.id ?? ''
  const palette: Palette = {}
  const dye = (name: string, colour: string) => {
    palette[name] = colour
    palette[`${name}S`] = shade(colour, -0.24)
  }
  dye('skin', colourOf(looks, 'skin'))
  dye('hair', colourOf(looks, 'hairColour'))
  dye('hat', colourOf(looks, 'hatColour'))
  dye('top', colourOf(looks, 'top'))
  dye('coat', cold && has('coat') === 'none' ? '#3f7fb0' : colourOf(looks, 'coatColour'))
  dye('legs', colourOf(looks, 'legsColour'))
  dye('shoe', colourOf(looks, 'shoes'))
  dye('bag', colourOf(looks, 'bagColour'))

  const coat = cold && has('coat') !== 'jacket' ? 'warm-coat' : has('coat')
  const seated = has('aid') === 'wheelchair'
  const swing = seated ? 0 : (STEPS[step] ?? 0)
  const k = WIDE[has('shape')] ?? 1
  const drop = seated ? 14 : 0
  const move = (marks: Mark[], x: number, y: number, wide = 1): Mark => ({
    move: [wide, 0, 0, 1, x, y],
    marks,
  })

  const leg = (hip: number, foot: number, back: boolean): Mark[] => {
    const [cloth, skin] = back ? ['legsS', 'skinS'] : ['legs', 'skin']
    const joints: Joint[] = seated
      ? [
          [hip, -32, 14],
          [hip + 17, -30, 12],
          [hip + 19, -6, 9],
        ]
      : [
          [hip, -36, 14],
          [hip + 3 + foot / 3, -18, 11],
          [hip + 2 + foot, -3, 9],
        ]
    const [a, b, c] = joints as [Joint, Joint, Joint]
    const kind = has('legs')
    const metal = has('aid') === 'prosthetic-leg' && !back
    const x = c[0]
    return [
      ...(kind === 'trousers' && !metal
        ? [fill(limb(joints, true), cloth)]
        : [
            metal
              ? line(`M${b[0]} ${b[1]}L${c[0]} ${c[1]}`, '#a9b1b5', 4)
              : fill(
                  limb([
                    [b[0], b[1] - 2, 9],
                    [(b[0] + x) / 2, (b[1] + c[1]) / 2, 8],
                    [x, c[1], 7],
                  ]),
                  skin,
                ),
            fill(
              limb([a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 13], [b[0], b[1] + 3, 12]], true),
              cloth,
            ),
          ]),
      fill(`M${x - 6} -6h9q9 1 9 7h-18z`, back ? 'shoeS' : 'shoe'),
    ]
  }

  const torso = curve([
    [-14, -74],
    [-2, -80],
    [11, -74],
    [14, -54],
    [12, -32],
    [-14, -32],
    [-15, -54],
  ])
  const long = curve([
    [-15, -75],
    [-2, -82],
    [12, -75],
    [16, -52],
    [17, -22],
    [-18, -22],
    [-17, -54],
  ])
  const trunk: Mark[] = [
    ...(has('legs') === 'skirt'
      ? [body(`M-13 -40h25l6 24q-18 6 -37 0z`, 'legs', 'legsS', -3, -2)]
      : []),
    body(torso, 'top', 'topS', -3, -3),
    ...(coat === 'waistcoat'
      ? [
          body(
            curve([
              [-14, -74],
              [-4, -78],
              [2, -60],
              [1, -32],
              [-14, -32],
            ]),
            'coat',
            'coatS',
            -3,
            -2,
          ),
        ]
      : coat === 'jacket'
        ? [body(torso, 'coat', 'coatS', -3, -3), fill('M8 -74l6 6l-1 36h-6z', 'top')]
        : coat === 'warm-coat'
          ? [
              body(long, 'coat', 'coatS', -3, -3),
              line('M9 -72Q14 -48 12 -24', 'coatS', 2),
              fill(
                curve([
                  [-13, -80],
                  [0, -84],
                  [12, -79],
                  [10, -71],
                  [-12, -71],
                ]),
                '#f4eee2',
              ),
            ]
          : []),
  ]
  const sleeve = coat === 'jacket' || coat === 'warm-coat' ? 'coatS' : 'topS'
  const arm = (joints: Joint[]): Mark[] => {
    const hand = joints.at(-1) as Joint
    return [fill(limb(joints), sleeve), dot(hand[0], hand[1], 5, 'skin')]
  }
  const front =
    arms === 'hold'
      ? arm([
          [-5, -68, 11],
          [10, -52, 10],
          [30, -50, 8],
        ])
      : arms === 'camera'
        ? arm([
            [-5, -68, 11],
            [4, -56, 10],
            [20, -82, 8],
          ])
        : seated
          ? arm([
              [-5, -68, 11],
              [-3, -50, 10],
              [6, -36, 8],
            ])
          : arm([
              [-5, -68, 11],
              [-3 - swing / 2, -52, 10],
              [6 - swing, -40, 8],
            ])

  const bag: Mark[] =
    {
      rucksack: [
        body(
          curve([
            [-33, -62],
            [-28, -76],
            [-14, -76],
            [-12, -38],
            [-26, -36],
            [-33, -44],
          ]),
          'bag',
          'bagS',
          -2,
          -3,
        ),
      ],
      satchel: [
        line('M8 -74L-16 -40', 'bagS', 4),
        body('M-28 -46h20v20h-20z', 'bag', 'bagS', -2, -3),
      ],
      none: [],
    }[has('bag')] ?? []

  const chair: Mark[] = seated
    ? [
        line('M-20 -66V-30H16L22 -8', '#4a5056', 4),
        line('M-20 -66l-8 -2', '#4a5056', 4),
        { stroke: '#2f2d35', d: 'M-22 -18a18 18 0 1 0 36 0a18 18 0 1 0 -36 0', width: 4 },
        line('M-4 -34V-2M-20 -18H12M-15 -29L7 -7M7 -29L-15 -7', '#9aa1a6', 1.2),
        { stroke: '#2f2d35', d: 'M18 -5a5 5 0 1 0 10 0a5 5 0 1 0 -10 0', width: 3 },
      ]
    : []

  const upper: Mark[] = [
    ...bag.slice(has('bag') === 'satchel' ? 1 : 0, has('bag') === 'satchel' ? 0 : 1),
    move(trunk, 0, 0, k),
    ...(has('bag') === 'satchel' ? bag : []),
    ...head(has, cold),
    ...front,
    // The camera's always round their neck
    ...(arms === 'hold'
      ? []
      : arms === 'camera'
        ? cameraAt(22, -90)
        : [line('M-4 -78L8 -56L6 -78', '#4a4450', 1.6), ...cameraAt(4 * k, -58)]),
  ]
  return {
    marks: [
      ...(has('aid') === 'walking-stick' && !seated
        ? [line(`M${14 - swing} -42q4 -6 8 0M${14 - swing} -42L${16 - swing} 0`, '#7d5533', 3.4)]
        : []),
      move([...leg(-6, -swing, true)], 0, 0),
      ...chair.slice(0, 2),
      move([...leg(2, swing, false)], 0, 0),
      ...(drop ? [move(upper, -2, drop - 12)] : upper),
      ...chair.slice(2),
    ],
    palette,
  }
}

const cameraAt = (x: number, y: number): Mark[] => [
  fill(`M${x} ${y}h15v12h-15z`, '#2f2d35'),
  fill(`M${x + 3} ${y - 3}h7v4h-7z`, '#2f2d35'),
  dot(x + 14, y + 6, 4.6, '#2f2d35'),
  dot(x + 15, y + 6, 2.4, '#5d9fb5'),
]

function head(has: (part: string) => string, cold: boolean): Mark[] {
  const hair = has('hair')
  const hat = cold && has('hat') === 'none' ? 'woolly-hat' : has('hat')
  const under: Mark[] = []
  const over: Mark[] = []
  const cap: Spot[] = [
    [-13, -90],
    [-11, -103],
    [1, -108],
    [12, -102],
    [12, -95],
    [4, -99],
    [-4, -96],
    [-6, -86],
    [-12, -84],
  ]
  if (hair === 'afro') under.push(dot(-1, -98, 19, 'hair', 18))
  if (hair === 'long')
    under.push(
      fill(
        curve([
          [-12, -100],
          [-2, -107],
          [6, -98],
          [-2, -80],
          [-6, -62],
          [-20, -62],
          [-17, -84],
        ]),
        'hair',
      ),
    )
  if (hair === 'bun') under.push(dot(-13, -104, 7, 'hair'))
  if (hair === 'bob')
    under.push(
      fill(
        curve([
          [-13, -102],
          [0, -108],
          [6, -96],
          [-2, -78],
          [-17, -78],
          [-17, -90],
        ]),
        'hair',
      ),
    )
  if (hair === 'braids')
    under.push(...[-15, -10].map((x) => line(`M${x + 4} -92Q${x - 5} -80 ${x} -62`, 'hair', 5)))
  if (!['none', 'headscarf'].includes(hair)) over.push(fill(curve(cap), 'hair'))
  if (hair === 'curly')
    over.push(...[-12, -6, 1, 8].map((x, i) => dot(x, -103 - (i % 3 ? 3 : 0), 6, 'hair')))
  if (hair === 'headscarf') {
    under.push(
      fill(
        curve([
          [-13, -98],
          [-4, -90],
          [4, -74],
          [-14, -66],
          [-19, -80],
        ]),
        'hatS',
      ),
    )
    over.push(
      fill(
        curve([
          [-14, -86],
          [-12, -104],
          [1, -109],
          [13, -101],
          [11, -96],
          [2, -100],
          [-5, -92],
          [-4, -78],
          [-12, -76],
        ]),
        'hat',
      ),
    )
  }
  const face: Mark[] =
    {
      freckles: [
        [4, -88],
        [7, -86],
        [2, -86],
      ].map(([x = 0, y = 0]) => dot(x, y, 0.9, 'skinS')),
      beard: [
        fill(
          curve([
            [-5, -88],
            [2, -84],
            [11, -86],
            [10, -76],
            [1, -74],
            [-5, -80],
          ]),
          'hair',
        ),
      ],
      moustache: [
        fill(
          curve([
            [2, -86],
            [8, -88],
            [13, -84],
            [7, -83],
          ]),
          'hair',
        ),
      ],
      'rosy-cheeks': [{ ...dot(3, -86, 3.4, '#e2694a'), alpha: 0.45 } as Mark],
    }[has('face')] ?? []
  const glasses: Mark[] =
    {
      glasses: [
        line(
          'M4.500 -92a3.500 3.500 0 1 0 7 0a3.500 3.500 0 1 0 -7 0M4.500 -92L-6 -93',
          '#2f2d35',
          1.4,
        ),
      ],
      sunglasses: [
        line('M4 -93L-6 -94', '#2f2d35', 1.6),
        fill('M3 -95h9v4q-1 3 -5 3q-4 0 -4 -4z', '#2f2d35'),
      ],
    }[has('glasses')] ?? []
  const hats: Mark[] =
    {
      'sun-hat': [
        fill(
          curve([
            [-26, -98],
            [-1, -106],
            [25, -96],
            [22, -92],
            [-1, -97],
            [-23, -93],
          ]),
          'hat',
        ),
        fill(
          curve([
            [-14, -99],
            [-11, -113],
            [2, -117],
            [13, -110],
            [15, -98],
            [1, -102],
          ]),
          'hat',
        ),
        line('M-13.500 -100Q1 -104 14.500 -99', 'hatS', 4),
      ],
      cap: [
        fill(
          curve([
            [-14, -97],
            [-10, -110],
            [2, -113],
            [12, -106],
            [13, -98],
          ]),
          'hat',
        ),
        fill(
          curve([
            [8, -101],
            [24, -98],
            [25, -94],
            [9, -96],
          ]),
          'hatS',
        ),
      ],
      'woolly-hat': [
        fill(
          curve([
            [-14, -98],
            [-10, -112],
            [1, -117],
            [11, -111],
            [14, -98],
          ]),
          'hat',
        ),
        line('M-13 -98H13', 'hatS', 6),
        dot(0, -118, 5, 'hatS'),
      ],
      'flat-cap': [
        fill(
          curve([
            [-15, -98],
            [-12, -106],
            [2, -110],
            [17, -101],
            [20, -96],
            [8, -98],
          ]),
          'hat',
        ),
      ],
    }[hat] ?? []
  return [
    ...under,
    fill('M-4 -84h9v12h-9z', 'skinS'),
    dot(0, -91, 12, 'skin', 12.5),
    dot(12, -89, 2.6, 'skin', 2.2),
    dot(7, -92, 1.7, '#241c1a', 2),
    ...face,
    ...(face.length && has('face') === 'beard' ? [] : [line('M6 -82q3 1 5 -1', 'skinS', 1.6)]),
    ...over,
    ...(hair === 'headscarf' ? [] : [dot(-3, -90, 2.6, 'skinS', 3.4)]),
    ...(has('aid') === 'hearing-aid' ? [line('M-6 -94q-3 5 2 8', '#e8553b', 2.6)] : []),
    ...glasses,
    ...hats,
  ]
}

/** How far a drawing of someone reaches: left, up, right and down. */
export const PERSON_REACH: [number, number, number, number] = [44, 126, 48, 6]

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
