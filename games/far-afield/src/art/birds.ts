import { solid } from './limbs.ts'
import type { Look } from './look.ts'
import {
  body,
  curve,
  dot,
  fill,
  type Joint,
  limb,
  line,
  type Mark,
  type Spot,
  shade,
} from './pen.ts'
import { eyeAt, eyeOn, feathers, GLINT, INK, markings, roundHead } from './plumage.ts'

/** Songbirds, from wrens to thrushes */
export function bird(look: Look, colours: string[]): Mark[] {
  const { back, belly, head, wing, bill, legs } = feathers(colours)
  const small = look.has('small')
  const under = shade(back, -0.28)
  const marks: Mark[] = []
  const foot = 12 * look.size('leg', 1)
  marks.push(line(`M48 ${-foot - 6}L46 0h10M60 ${-foot - 6}L62 0h10`, legs, small ? 2.6 : 3.4))
  const up = -foot
  // The tail
  const trail = look.has('long-tail') ? 86 : look.has('fork') ? 46 : 38
  const rise = look.has('cocked') ? -46 : look.has('long-tail') ? 26 : 10
  if (look.has('fork'))
    marks.push(
      fill(
        limb([
          [24, up - 26, 14],
          [-10, up - 20, 8],
          [-trail, up - 24, 2],
        ]),
        under,
      ),
      fill(
        limb([
          [24, up - 22, 14],
          [-8, up - 10, 8],
          [-trail + 6, up - 4, 2],
        ]),
        wing,
      ),
    )
  else
    marks.push(
      body(
        limb([
          [28, up - 26, 17],
          [2, up - 24 + rise * 0.4, 13],
          [22 - trail, up - 20 + rise, 11],
        ]),
        wing,
        shade(wing, -0.25),
        -1,
        -2,
      ),
    )
  // The body
  const plump = look.has('plump') || look.has('stout') ? 5 : 0
  const shape: Spot[] = [
    [12, up - 22],
    [28, up - 46],
    [50, up - 62],
    [72, up - 64],
    [88 + plump, up - 46],
    [84 + plump, up - 22],
    [62, up - 4],
    [34, up - 8],
  ]
  marks.push(
    body(curve(shape), back, under, -2, -3, [
      fill(
        curve([
          [44, up - 4],
          [38, up - 18],
          [58, up - 34],
          [70, up - 60],
          [100, up - 60],
          [98, up + 4],
          [48, up + 6],
        ]),
        belly,
      ),
      ...markings(look, shade(back, -0.45), 50, up - 48, 44, 42),
    ]),
  )
  // The wing
  marks.push(
    body(
      curve([
        [10, up - 22],
        [26, up - 44],
        [50, up - 54],
        [62, up - 42],
        [50, up - 24],
        [24, up - 18],
      ]),
      wing,
      shade(wing, -0.25),
      -1,
      -3,
    ),
  )
  // The head
  const [hx, hy] = [74, up - 74]
  const r = small ? 20 : 17
  if (look.has('crest'))
    marks.push(
      fill(
        limb([
          [hx - 2, hy - r + 5, 13],
          [hx - 12, hy - r - 9, 9],
          [hx - 24, hy - r - 16, 2],
        ]),
        head,
      ),
    )
  const length = look.has('big-bill') ? 30 : small ? 13 : 18
  const reach = length * look.size('bill', 1)
  const deep = look.has('stout') || look.has('big-bill') ? 13 : 7
  const beak: Joint[] = [
    [hx + r - 6, hy + 2, deep],
    [hx + r + reach * 0.5, hy + 2, deep * 0.62],
    [hx + r + reach, hy + 4, 1.6],
  ]
  marks.push(body(limb(beak), bill, shade(bill, -0.25), -1, -1))
  const hood: Mark[] = []
  if (look.has('bib')) hood.push(dot(hx + 11, hy + 17, 13, shade(wing, -0.35), 9))
  if (look.has('white-bib')) hood.push(dot(hx + 12, hy + 15, 17, GLINT, 13))
  if (look.has('mask')) hood.push(dot(hx + 13, hy + 1, 11, shade(head, -0.7), 9))
  if (look.has('stripe'))
    hood.push(
      line(
        `M${hx - 14} ${hy - 1}Q${hx} ${hy - 9} ${hx + r + 2} ${hy}`,
        small ? '#2a2630' : GLINT,
        5,
      ),
    )
  marks.push(body(roundHead(hx, hy, r), head, shade(head, -0.25), -1, -3, hood))
  if (look.has('hook')) marks.push(dot(hx + r + reach, hy + 6, 2, bill))
  marks.push(...eyeOn(head, hx + r * 0.38, hy - 2, small ? 3.8 : 3))
  return marks
}

/** Shorebirds: sandpipers, curlews, snipe, avocets and stilts */
export function wader(look: Look, colours: string[]): Mark[] {
  const { back, belly, head, wing, bill, legs } = feathers(colours)
  const small = look.has('small')
  const leg = (small ? 34 : 74) * look.size('leg', 1)
  const neck = small ? 8.4 : 27.7
  const under = shade(back, -0.28)
  const top = -leg - 34
  const [hx, hy] = [96 + neck * 0.1, top - neck - 8]
  const r = small ? 14 : 12
  const reach = (small ? 24 : 38) * look.size('bill', 0.8)
  const bend = look.has('down') ? reach * 0.35 : look.has('up') ? -reach * 0.25 : 0
  const marks: Mark[] = [
    line(`M52 ${-leg}L46 ${-leg * 0.5}L52 0h13`, shade(legs, -0.2), small ? 3 : 4.4),
    line(`M66 ${-leg}L70 ${-leg * 0.5}L64 0h13`, legs, small ? 3 : 4.4),
    fill(
      limb([
        [26, top + 14, 16],
        [2, top + 22, 9],
        [-14, top + 28, 3],
      ]),
      wing,
    ),
    body(
      limb([
        [82, top + 10, 24],
        [98, top - neck * 0.24, small ? 18 : 13],
        [92, top - neck * 0.62, small ? 16 : 10],
        [hx, hy, small ? 16 : 11],
      ]),
      belly,
      shade(belly, -0.2),
      -1,
      -2,
    ),
    body(
      curve([
        [14, top + 16],
        [34, top - 6],
        [66, top - 12],
        [94, top + 2],
        [94, top + 20],
        [72, top + 38],
        [40, top + 34],
      ]),
      belly,
      shade(belly, -0.22),
      -2,
      -4,
      markings(look, shade(back, -0.4), 40, top, 54, 36),
    ),
    body(
      curve([
        [4, top + 26],
        [26, top - 2],
        [62, top - 12],
        [82, top + 4],
        [58, top + 22],
        [28, top + 26],
      ]),
      back,
      under,
      -2,
      -4,
      [fill(`M-6 ${top + 14}h40v20h-40z`, wing)],
    ),
  ]
  marks.push(
    body(
      limb([
        [hx + r - 5, hy + 1, small ? 5 : 7],
        [hx + r + reach * 0.5, hy + 4 + bend * 0.25, small ? 3.6 : 5],
        [hx + r + reach, hy + 7 + bend, 1.6],
      ]),
      bill,
      shade(bill, -0.25),
      0,
      -1,
    ),
  )
  marks.push(
    body(roundHead(hx, hy, r), head, shade(head, -0.25), -1, -2, [
      ...(look.has('stripe') ? [line(`M${hx - 12} ${hy - 4}L${hx + 12} ${hy - 1}`, INK, 3)] : []),
    ]),
    ...eyeOn(head, hx + 4, hy - 2, 2.6),
  )
  return marks
}

/** Ducks and swans, sitting on the water */
export function duck(look: Look, colours: string[]): Mark[] {
  const { back, belly, head, wing, bill } = feathers(colours)
  const swan = look.shape === 'swan'
  const neck = swan ? 74 : look.has('neck') ? 40 : 14
  const under = shade(back, -0.22)
  const [hx, hy] = [116 + (swan ? 2 : 0), -44 - neck]
  const r = swan ? 14 : 17
  const marks: Mark[] = []
  marks.push(
    fill(
      limb([
        [26, -26, 20],
        [2, -34, 12],
        [look.has('long-tail') ? -34 : -14, -44, 3],
      ]),
      wing,
    ),
    body(
      limb([
        [100, -22, 34],
        [118, -40 - neck * 0.24, swan ? 16 : 22],
        [swan ? 98 : 110, -42 - neck * 0.64, swan ? 13 : 18],
        [hx, hy, swan ? 14 : 20],
      ]),
      head,
      shade(head, -0.25),
      -1,
      -2,
    ),
    body(
      curve([
        [8, -18],
        [24, -42],
        [64, -50],
        [104, -44],
        [124, -24],
        [110, -3],
        [60, 1],
        [24, -3],
      ]),
      back,
      under,
      -2,
      -5,
      [
        fill(
          curve([
            [84, -54],
            [130, -50],
            [134, 0 + 8],
            [90, 0 + 6],
            [78, -20],
          ]),
          belly,
        ),
      ],
    ),
    body(
      curve([
        [12, -28],
        [40, -46],
        [80, -42],
        [92, -28],
        [70, -14],
        [34, -14],
      ]),
      wing,
      shade(wing, -0.22),
      -2,
      -4,
      swan || look.has('plain-wing')
        ? []
        : [fill(`M34 -24h30v8h-30z`, '#3d6fb5'), line(`M34 -25h30`, '#fff', 2)],
    ),
  )
  if (look.has('sail'))
    marks.push(
      fill(
        curve([
          [40, -40],
          [44, -72, 'c'],
          [66, -58],
          [70, -40],
        ]),
        '#e2822f',
      ),
    )
  if (look.has('crest'))
    marks.push(
      fill(
        limb([
          [hx - 6, hy - 8, 12],
          [hx - 20, hy - 14, 8],
          [hx - 30, hy - 8, 2],
        ]),
        head,
      ),
    )
  const wide = look.has('big-bill') ? 30 : 22
  marks.push(
    body(
      limb([
        [hx + r - 6, hy + 2, 11],
        [hx + r + wide * 0.6, hy + 7, 8],
        [hx + r + wide, hy + 9, 6],
      ]),
      bill,
      shade(bill, -0.25),
      -1,
      -2,
    ),
    body(roundHead(hx, hy, r), head, shade(head, -0.25), -1, -3),
    ...(swan ? [dot(hx + 14, hy - 4, 5, INK, 4)] : []),
    ...eyeOn(head, hx + 5, hy - 3, 3),
  )
  marks.push(line('M-8 2q12 -7 24 0t24 0t24 0t24 0t24 0t24 0', '#e9f3f5', 3))
  return marks
}

/** Pheasants, grouse, partridges and other birds that would sooner run */
export function fowl(look: Look, colours: string[]): Mark[] {
  const { back, belly, head, wing, bill, legs } = feathers(colours)
  const under = shade(back, -0.28)
  const up = -26 * look.size('leg', 1)
  const r = 13
  const [hx, hy] = [106, up - 72]
  const marks: Mark[] = [line(`M54 ${up}L50 0h14M70 ${up}L72 0h14`, legs, 4.5)]
  if (look.has('fan')) {
    let fan = `M24 ${up - 24}`
    for (let i = 0; i <= 8; i++) {
      const turn = Math.PI * (0.86 + (i / 8) * 0.62)
      fan += `L${24 + Math.cos(turn) * 58} ${up - 26 + Math.sin(turn) * 58}`
    }
    marks.push(fill(`${fan}Z`, wing), line(`M-28 ${up - 40}Q0 ${up - 66} 26 ${up - 72}`, GLINT, 3))
  } else if (look.has('long-tail'))
    marks.push(
      body(
        limb([
          [26, up - 26, 20],
          [-30, up - 22, 12],
          [-92, up - 6, 3],
        ]),
        wing,
        shade(wing, -0.25),
        -1,
        -2,
        [line(`M0 ${up - 40}v40M-18 ${up - 40}v40M-36 ${up - 40}v40M-54 ${up - 40}v40`, INK, 3)],
      ),
    )
  else if (look.has('comb'))
    for (const [x, y] of [
      [-24, -52],
      [-10, -70],
      [4, -78],
    ] as const)
      marks.push(
        solid(
          limb([
            [26, up - 30, 18],
            [x + 14, up + y + 18, 15],
            [x, up + y, 5],
          ]),
          wing,
        ),
      )
  else
    marks.push(
      fill(
        limb([
          [26, up - 26, 20],
          [2, up - 26, 16],
          [-12, up - 20, 6],
        ]),
        wing,
      ),
    )
  marks.push(
    body(
      limb([
        [88, up - 34, 32],
        [100, up - 52, 17],
        [hx, hy, 15],
      ]),
      back,
      under,
      -1,
      -2,
    ),
    body(
      curve([
        [8, up - 26],
        [28, up - 48],
        [66, up - 54],
        [98, up - 46],
        [104, up - 26],
        [84, up - 4],
        [44, up],
      ]),
      back,
      under,
      -2,
      -5,
      [
        fill(
          curve([
            [80, up - 60],
            [110, up - 50],
            [108, up],
            [60, up + 6],
            [72, up - 24],
          ]),
          belly,
        ),
        ...markings(look, shade(back, -0.42), 14, up - 54, 86, 50),
      ],
    ),
    body(
      curve([
        [14, up - 30],
        [40, up - 46],
        [72, up - 40],
        [70, up - 22],
        [38, up - 14],
      ]),
      wing,
      shade(wing, -0.25),
      -1,
      -3,
      markings(look, shade(wing, -0.4), 14, up - 48, 60, 36),
    ),
  )
  if (look.has('crest'))
    marks.push(
      fill(
        limb([
          [hx + 2, hy - 8, 11],
          [hx - 12, hy - 14, 9],
          [hx - 24, hy - 4, 2],
        ]),
        head,
      ),
    )
  // A chicken's comb, and the wattle under its chin
  if (look.has('comb'))
    marks.push(
      ...[
        [-7, -13, 6],
        [1, -17, 7],
        [9, -14, 6],
        [13, 14, 5.5],
      ].map(([x = 0, y = 0, r = 6]) => dot(hx + x, hy + y, r, '#cf3b2c', r * 1.25)),
    )
  const reach = 13 * look.size('bill', 1)
  marks.push(
    body(
      limb([
        [hx + r - 6, hy + 1, 8],
        [hx + r + reach * 0.6, hy + 5, 5],
        [hx + r + reach, hy + 10, 2],
      ]),
      bill,
      shade(bill, -0.25),
      -1,
      -1,
    ),
    body(roundHead(hx, hy, r), head, shade(head, -0.25), -1, -2, [
      ...(look.has('fan') ? [dot(hx + 3, hy - 8, 7, '#cf3b2c', 4)] : []),
      ...(look.has('stripe') ? [line(`M${hx - 12} ${hy}h26`, GLINT, 3)] : []),
    ]),
    ...eyeOn(head, hx + 4, hy - 1, 2.6),
  )
  return marks
}

/** Eagles, hawks and kites, sitting up straight */
export function raptor(look: Look, colours: string[]): Mark[] {
  const { back, belly, head, wing, bill, legs } = feathers(colours)
  const small = look.has('small')
  const under = shade(back, -0.28)
  const tail = look.has('white-tail') ? '#f3efe6' : wing
  const down = look.has('short-tail') ? 0 : 12
  const [hx, hy, r] = [66, -128, small ? 20 : 17]
  const marks: Mark[] = [
    look.has('fork')
      ? line(`M36 -30L16 ${down}M38 -30L36 ${down - 4}`, tail, 13)
      : fill(
          limb([
            [40, -36, 22],
            [30, -14, 20],
            [24, down, 18],
          ]),
          tail,
        ),
    fill(
      limb([
        [52, -34, 18],
        [56, -16, 12],
      ]),
      belly,
    ),
    line('M56 -14v11M50 -2h18', legs, 7),
    body(
      curve([
        [26, -34],
        [22, -76],
        [40, -112],
        [64, -120],
        [86, -104],
        [90, -70],
        [76, -34],
        [52, -22],
      ]),
      belly,
      shade(belly, -0.22),
      -2,
      -4,
      markings(look, shade(back, -0.2), 46, -108, 44, 78),
    ),
    body(
      curve([
        [20, -20],
        [10, -64],
        [28, -104],
        [52, -118],
        [62, -100],
        [58, -64],
        [40, -30],
      ]),
      back,
      under,
      -2,
      -4,
      [
        fill(
          curve([
            [0, -10],
            [6, -58],
            [30, -40],
            [46, -20],
            [30, 0],
          ]),
          wing,
        ),
      ],
    ),
  ]
  if (look.has('crest'))
    marks.push(
      line(`M${hx - 6} ${hy - 12}q-14 -6 -20 -22M${hx - 2} ${hy - 14}q-10 -8 -12 -22`, head, 5),
    )
  marks.push(
    body(
      curve([
        [hx + r - 7, hy - 8],
        [hx + r + 9, hy - 5],
        [hx + r + 14, hy + 8],
        [hx + r + 8, hy + 14],
        [hx + r + 5, hy + 5],
        [hx + r - 8, hy + 7],
      ]),
      bill,
      shade(bill, -0.25),
      -1,
      -1,
    ),
    body(roundHead(hx, hy, r), head, shade(head, -0.25), -1, -3, [
      ...(look.has('stripe') || look.has('bars')
        ? [line(`M${hx + 7} ${hy}q0 12 -4 20`, shade(back, -0.45), 6)]
        : []),
    ]),
    line(`M${hx + r - 9} ${hy + 3}h7`, legs, 4),
    ...eyeOn(head, hx + 6, hy - 2, 3.4),
    line(`M${hx - 3} ${hy - 9}l${r - 1} 4`, shade(head, -0.4), 3),
  )
  return marks
}

/** An owl on a branch, looking straight at you. */
export function owl(look: Look, colours: string[]): Mark[] {
  const { back, belly, head, wing, bill, legs } = feathers(colours)
  const under = shade(back, -0.28)
  const marks: Mark[] = []
  if (look.has('ears'))
    marks.push(
      fill(
        curve([
          [20, -112],
          [16, -146, 'c'],
          [40, -124],
        ]),
        wing,
      ),
      fill(
        curve([
          [80, -112],
          [84, -146, 'c'],
          [60, -124],
        ]),
        wing,
      ),
    )
  let streaks = ''
  for (let y = -74; y < -14; y += 13)
    for (let x = 30 + ((y / 13) % 2) * 5; x < 76; x += 12) streaks += `M${x} ${y}v7`
  const face = (x: number): Mark[] => [
    dot(x, -100, 19, shade(belly, 0.12), 20),
    dot(x, -100, 10.5, '#e8a92e'),
    dot(x, -100, 6.4, INK),
    dot(x + 2.2, -102.5, 2, GLINT),
  ]
  marks.push(
    fill(
      limb([
        [50, -20, 34],
        [50, 6, 26],
        [50, 18, 20],
      ]),
      wing,
    ),
    body(
      curve([
        [16, -60],
        [18, -104],
        [34, -128],
        [66, -128],
        [82, -104],
        [84, -60],
        [72, -18],
        [50, -8],
        [28, -18],
      ]),
      back,
      under,
      -2,
      -4,
      [dot(50, -46, 27, belly, 36), line(streaks, wing, 4), dot(50, -112, 32, head, 26)],
    ),
    body(
      curve([
        [14, -72],
        [26, -84],
        [30, -52],
        [24, -18],
        [14, -36],
      ]),
      wing,
      shade(wing, -0.25),
      -1,
      -3,
    ),
    body(
      curve([
        [86, -72],
        [74, -84],
        [70, -52],
        [76, -18],
        [86, -36],
      ]),
      wing,
      shade(wing, -0.25),
      -1,
      -3,
    ),
    ...face(34),
    ...face(66),
    fill(
      curve([
        [45, -94],
        [55, -94],
        [50, -78, 'c'],
      ]),
      bill === '#333' ? '#555' : bill,
    ),
    line('M36 -8v8M43 -8v8M57 -8v8M64 -8v8', legs, 6),
    line('M-14 5Q50 -3 114 5', '#6d4a34', 10),
  )
  return marks
}

export function pelican(_look: Look, colours: string[]): Mark[] {
  const { back, belly, head, wing, bill } = feathers(colours)
  return [
    ...duck({ ..._look, shape: 'swan', has: (word) => word === 'plain' }, [
      back,
      belly,
      head,
      wing,
      bill,
    ]).slice(0, -5),
    body(
      limb([
        [126, -122, 14],
        [150, -106, 13],
        [184, -86, 6],
      ]),
      bill,
      shade(bill, -0.2),
      0,
      -3,
    ),
    body(
      curve([
        [130, -114],
        [156, -96],
        [182, -84],
        [154, -74],
        [132, -92],
      ]),
      shade(bill, -0.12),
      shade(bill, -0.3),
      -1,
      -3,
    ),
    body(roundHead(118, -120, 15), head, shade(head, -0.2), -1, -2),
    ...eyeAt(123, -122, 3),
    line('M-8 2q12 -7 24 0t24 0t24 0t24 0t24 0t24 0', '#e9f3f5', 3),
  ]
}

export const marabou = (): Mark[] => [
  line('M54 -70L50 0h16M70 -70L74 0h16', '#cbbfb4', 6),
  body(
    curve([
      [14, -62],
      [22, -112],
      [58, -138],
      [88, -128],
      [94, -96],
      [72, -66],
      [40, -56],
    ]),
    '#4a525c',
    '#363d47',
    -2,
    -4,
    [
      fill(
        curve([
          [64, -140],
          [104, -130],
          [104, -80],
          [76, -60],
          [80, -96],
        ]),
        '#f3efe6',
      ),
    ],
  ),
  body(
    limb([
      [84, -120, 18],
      [98, -142, 13],
      [94, -160, 13],
    ]),
    '#d79a86',
    '#b3745f',
    -1,
    -2,
  ),
  body(
    limb([
      [100, -166, 16],
      [124, -146, 11],
      [146, -122, 2],
    ]),
    '#cdbf9f',
    '#a5967a',
    -1,
    -2,
  ),
  body(roundHead(96, -166, 12), '#cf8d78', '#a5664f', -1, -2),
  body(
    curve([
      [92, -122],
      [104, -122],
      [106, -88],
      [96, -84],
    ]),
    '#e0a08c',
    '#b3745f',
    -1,
    -2,
  ),
  ...eyeAt(100, -169, 2.4),
]
