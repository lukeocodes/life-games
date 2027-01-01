import type { Look } from './look.ts'
import { SINGLE } from './patterns.ts'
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
  shade,
} from './pen.ts'

const INK = '#241f2b'
const GLINT = '#f6eedb'

/** Any four-legged animal. It faces right with its feet at 0. */
export function quad(look: Look, [coat = '#987', pale = '#dcb', dark = INK]: string[]): Mark[] {
  const small = look.has('mouse')
  const low = look.has('low')
  const deer = look.has('deer')
  const cat = look.has('cat')
  const long = 150 * look.size('long', small ? 0.9 : 1)
  const leg = 78 * look.size('leg', small ? 0.3 : 1)
  const deep = (deer ? 48 : low ? 44 : 54) * look.size('fat', small ? 1.25 : 1)
  const neck = look.size('neck', small || low ? 0.25 : cat ? 0.5 : 0.8)
  const drop = look.has('slope') ? 16 : 0
  const under = shade(coat, -0.28)
  const back = -leg - deep
  const roll = dice(long * 7 + deep)
  const thin = (deer ? 9 : low || small ? 11 : 13) * (0.7 + 0.3 * look.size('fat', 1))
  const thigh = deep * 0.72

  const legAt = (x: number, front: boolean, colour: string, bend: number): Mark[] => {
    const top = back + deep * 0.6 + (front ? 0 : drop)
    const joints: Joint[] = front
      ? [
          [x, top, thigh * 0.8],
          [x + 3, -leg * 0.5, thin * 1.15],
          [x + bend, -4, thin],
        ]
      : [
          [x, top, thigh],
          [x - 7, -leg * 0.52, thin * 1.35],
          [x + bend, -4, thin],
        ]
    const foot: Mark[] = [line(`M${x + bend - 2} -4h7`, dark, thin * 0.85)]
    if (look.has('socks')) foot.unshift(line(`M${x + bend} -${leg * 0.45}V-6`, dark, thin))
    return [body(limb(joints), colour, shade(colour, -0.2), -2, -2), ...foot]
  }

  // The torso, and whatever is on it
  const torso = curve([
    [-8, back + 16 + drop],
    [14, back + drop],
    [long * 0.5, back + 4 + drop * 0.5],
    [long * 0.86, back - 3],
    [long + 8, back + 14],
    [long + 6, back + deep * 0.72],
    [long * 0.76, back + deep * 1.02],
    [long * 0.4, back + deep * (deer || cat ? 0.9 : 1)],
    [8, back + deep * 0.86 + drop],
    [-9, back + deep * 0.5 + drop],
  ])
  const on: Mark[] = [
    fill(
      curve([
        [6, -leg - 7],
        [long * 0.5, -leg - 13],
        [long, -leg - 10],
        [long, -leg + 14],
        [0, -leg + 14],
      ]),
      pale,
    ),
  ]
  const across = (each: (x: number) => void, gap: number) => {
    for (let x = 4; x < long + 6; x += gap) each(x)
  }
  if (look.has('stripes'))
    across(
      (x) => on.push(line(`M${x} ${back - 6 + drop * 0.6}q7 ${deep * 0.5} -2 ${deep}`, dark, 4)),
      14,
    )
  if (look.has('few-stripes'))
    across((x) => on.push(line(`M${x} ${back - 6}q4 ${deep * 0.5} 0 ${deep * 0.72}`, pale, 2)), 22)
  if (look.has('bands'))
    across((x) => on.push(line(`M${x} ${back - 6}q4 14 0 ${deep * 0.6}`, dark, 3)), 9)
  if (look.has('spots') || look.has('patches') || look.has('scales')) {
    const big = look.has('patches') ? 12 : look.has('scales') ? 5.5 : 3.4
    let marks = ''
    for (let y = back + 4; y < -leg - 6; y += big * 2.5)
      for (let x = -2 + roll() * 8; x < long + 6; x += big * 2.7) {
        const [cx, cy] = [x + roll() * 5, y + roll() * 5]
        const r = big * (0.7 + roll() * 0.6)
        marks += `M${cx - r} ${cy}a${r} ${r * 0.8} 0 1 0 ${2 * r} 0a${r} ${r * 0.8} 0 1 0 ${-2 * r} 0z`
      }
    on.push(fill(marks, dark))
  }
  if (look.has('side'))
    on.push(line(`M4 ${-leg - 14}Q${long * 0.5} ${-leg - 24} ${long + 4} ${-leg - 18}`, dark, 9))
  const over = (colour: string, share: number) =>
    fill(
      curve([
        [-14, back - 12],
        [long + 14, back - 12],
        [long + 12, back + deep * share],
        [long * 0.5, back + deep * share * 0.86],
        [-12, back + deep * share],
      ]),
      colour,
    )
  if (look.has('saddle')) on.push(over(dark, 0.42))
  if (look.has('cape')) on.push(over(dark, 0.36))
  if (look.has('rump')) on.push(line(`M-6 ${back + 8}q-3 16 4 28`, dark, 6))

  // The tail
  const tail: Mark[] = []
  const wag = look.has('no-tail') ? 0 : look.size('tail', deer ? 0.2 : small ? 0.9 : 0.5)
  if (wag) {
    const fat = look.has('bushy') ? 24 : look.has('thick') ? 20 : low || cat ? 12 : small ? 4 : 6
    const reach = 74 * wag
    const from = back + 12 + drop
    const joints: Joint[] = [
      [4, from, look.has('thick') ? 24 : fat * 0.7],
      [-reach * 0.55, from + (low || cat || small ? 14 : 26), fat],
      [-reach, from + (low || cat || small ? 20 : 58) * Math.min(1, wag), fat * 0.6],
    ]
    const colour = small ? dark : coat
    tail.push(body(limb(joints), colour, shade(colour, -0.25), -1, -2))
    const [tx, ty] = joints[2] as Joint
    if (look.has('tip')) tail.push(dot(tx, ty, 7, dark, 6))
    if (look.has('rings'))
      for (const t of [0.35, 0.6, 0.85])
        tail.push(line(`M${-reach * t} ${from + 5}v18`, dark, reach * 0.09))
    if (!low && !cat && !small && !look.has('bushy')) tail.push(dot(tx, ty, 5, dark, 8))
    if (look.has('paddle')) tail.push(fill(limb(joints), dark))
  }

  // Neck and head. The head is drawn around where it joins the neck, then moved
  const [nx, ny] = [long + 4 + neck * 26, back + 10 - neck * 52]
  const heavy = look.has('blunt') && look.size('fat', 1) > 1.5
  const size = heavy ? 1.45 : small ? 0.92 : deer ? 0.72 : low ? 0.78 : cat ? 0.82 : 1
  const nose = look.size('snout', cat || look.has('blunt') ? 0.62 : small ? 0.7 : 1)
  const thick = Math.min(1.3, look.size('fat', 1))
  const throat: Joint[] = [
    [long - 14, back + deep * 0.42, deep * 0.86],
    [(long + nx) / 2 + 4, (back + deep * 0.3 + ny) / 2, deep * (deer ? 0.42 : 0.62)],
    [nx, ny + 4, (deer ? 20 : 34) * size * thick],
  ]
  const reach = 62 * nose
  const face = curve([
    [-18, -15],
    [2, -22],
    [22, -16],
    [18 + reach * 0.7, -2],
    [22 + reach, 6],
    [21 + reach, look.has('blunt') ? 26 : 17],
    [12 + reach * 0.6, 21],
    [4, 20],
    [-17, 13],
  ])
  const eye: Spot = [16, -6]
  const head: Mark[] = []
  const ear = (x: number, tall: number, wide: number, tilt = -8) =>
    body(
      curve([
        [x - wide, -14],
        [x + tilt - wide * 0.5, -16 - tall],
        [x + tilt + wide * 0.4, -14 - tall],
        [x + wide, -13],
      ]),
      coat,
      under,
      -1,
      -1,
      [
        fill(
          curve([
            [x - wide * 0.4, -14],
            [x + tilt, -10 - tall],
            [x + wide * 0.5, -14],
          ]),
          shade(pale, -0.12),
        ),
      ],
    )
  const ears = (behind: boolean): Mark[] => {
    if (look.has('no-ears')) return []
    const x = behind ? 4 : -5
    if (small) return [ear(x, 11, 9, -2)]
    if (look.has('big-ears')) return [ear(x, 46, 17, -8)]
    if (deer) return [ear(x, 28, 8, -20)]
    if (look.has('tufts')) return [ear(x, 26, 9, -3), line(`M${x - 3} -42l-3 -14`, dark, 3)]
    return [ear(x, low ? 10 : 20, 9, -3)]
  }
  head.push(...horns(look.kind('horns'), dark), ...ears(true))
  const marks: Mark[] = [
    fill(
      curve([
        [reach * 0.5, 12],
        [30 + reach, 2],
        [30 + reach, 30],
        [0, 30],
      ]),
      pale,
    ),
  ]
  if (look.has('mask'))
    marks.push(
      fill(
        limb([
          [12, -6, 9],
          [26, -2, 14],
          [42, 8, 6],
        ]),
        dark,
      ),
    )
  head.push(body(face, coat, under, -2, -4, marks))
  if (look.has('long-nose'))
    head.push(line(`M${reach + 14} 10q14 2 20 6`, coat, 6), dot(reach + 36, 16, 3, dark))
  else head.push(dot(20 + reach, 8, look.has('blunt') ? 3 : 4.4, dark))
  head.push(dot(eye[0], eye[1], small ? 5 : 4, INK), dot(eye[0] + 1.4, eye[1] - 1.6, 1.3, GLINT))
  head.push(line(`M${16 + reach} 18q-10 4 -${12 + reach * 0.2} 1`, dark, 1.8), ...ears(false))
  if (look.has('tusk')) head.push(line(`M${8 + reach} 14q9 -2 9 -14`, GLINT, 5))
  if (look.has('beard')) head.push(line(`M8 18q2 16 -4 26M14 18q3 12 0 22`, dark, 4))
  if (look.has('bib')) head.push(line('M-8 18Q-6 34 -18 44', pale, 12))
  if (look.has('collar')) head.push(line('M-14 14q6 10 14 6', pale, 7))
  if (look.has('spots') && cat) head.push(line('M20 -2q4 10 10 14', dark, 2.4))

  const all: Mark[] = [
    ...tail,
    ...legAt(24, false, under, 6),
    ...legAt(long - 22, true, under, -6),
    body(torso, coat, under, -3, -9, on),
  ]
  if (look.has('quills')) {
    let [quills, tips] = ['', '']
    for (let i = 0; i < 46; i++) {
      const x = -6 + roll() * long * 0.8
      const y = back + 4 + roll() * deep * 0.5
      const away = 44 + roll() * 30
      quills += `M${x} ${y}l${-away} ${-away * 0.6}`
      tips += `M${x - away * 0.7} ${y - away * 0.42}l${-away * 0.3} ${-away * 0.18}`
    }
    all.push(line(quills, dark, 3.4), line(tips, pale, 3.4))
  }
  all.push(
    ...legAt(8, false, coat, 2),
    ...legAt(long - 8, true, coat, 4),
    body(limb(throat), coat, under, -2, -5),
  )
  if (look.has('mane') || look.has('bristle')) {
    let hair = ''
    const tall = look.has('bristle') ? 9 : 15
    for (let t = 0; t <= 1; t += 0.05) {
      const x = nx - 10 - t * (nx - 10)
      const y = t < 0.35 ? ny - 14 + (t / 0.35) * (back - ny + 16) : back + 3 + drop * t
      hair += `M${x} ${y}l-7 -${tall}`
    }
    all.push(line(hair, dark, 5))
  }
  all.push({ move: [size, deer ? 0.12 : 0.06, deer ? -0.12 : -0.06, size, nx, ny], marks: head })
  return all
}

/** A rabbit, or a hare: taller, leaner and longer in the ear. It faces right with its feet at 0. */
export function rabbit(
  look: Look,
  [coat = '#998877', pale = '#e8dfcc', dark = '#3a2e28']: string[],
): Mark[] {
  const hare = look.has('hare')
  const under = shade(coat, -0.28)
  // A hare stands with its body off the ground, and a rabbit sits on it
  const up = hare ? 24 : 0
  const [hx, hy] = hare ? [140, -120] : [124, -80]
  const tall = (hare ? 72 : 50) * look.size('ears', 1)

  const ear = (x: number, tilt: number, colour: string, inside: string): Mark => {
    const [tx, ty] = [x - tall * tilt, -18 - tall]
    return body(
      curve([
        [x - 7, -16],
        [x - 11 - tall * tilt * 0.5, -18 - tall * 0.55],
        [tx, ty],
        [x + 9 - tall * tilt * 0.45, -16 - tall * 0.55],
        [x + 7, -18],
      ]),
      colour,
      shade(colour, -0.25),
      -1,
      -1,
      [
        fill(
          curve([
            [x - 1, -18],
            [x - 3 - tall * tilt * 0.5, -18 - tall * 0.5],
            [tx + 2, ty + 9],
            [x + 5 - tall * tilt * 0.45, -16 - tall * 0.5],
          ]),
          inside,
        ),
        ...(look.has('tips') ? [dot(tx, ty, 12, dark, 15)] : []),
      ],
    )
  }
  const foreleg = (x: number, colour: string): Mark =>
    body(
      limb([
        [x, -40 - up, hare ? 27 : 30],
        [x + 3, -18 - up * 0.5, hare ? 13 : 16],
        [x + 5, -6, 11],
        [x + 15, -5, 10],
      ]),
      colour,
      shade(colour, -0.22),
      -2,
      -1,
    )
  const hindFoot = (x: number, colour: string): Mark =>
    body(
      limb([
        [x - 8, -28 - up * 0.5, hare ? 20 : 24],
        [x - 15, -10 - up * 0.2, 14],
        [x + 4, -6, 12],
        [x + 36, -5, 10],
      ]),
      colour,
      shade(colour, -0.22),
      -1,
      -2,
    )

  return [
    // The scut: white below, and dark on top for most hares
    body(
      curve([
        [12, -38 - up],
        [-4, -34 - up],
        [-15, -46 - up],
        [-10, -60 - up],
        [8, -58 - up],
      ]),
      '#fbf6ea',
      '#d5cbb8',
      -1,
      -2,
      hare && !look.has('white-tail')
        ? [line(`M-16 ${-61 - up}Q0 ${-62 - up} 14 ${-54 - up}`, dark, 9)]
        : [],
    ),
    hindFoot(42, under),
    foreleg(hare ? 112 : 100, under),
    body(
      curve(
        hare
          ? [
              [0, -62],
              [8, -92],
              [36, -110],
              [72, -104],
              [102, -108],
              [126, -124],
              [146, -112],
              [140, -82],
              [122, -54],
              [84, -46],
              [34, -40],
            ]
          : [
              [-2, -32],
              [6, -62],
              [34, -84],
              [70, -84],
              [104, -84],
              [132, -72],
              [128, -42],
              [112, -18],
              [74, -8],
              [20, -8],
            ],
      ),
      coat,
      under,
      -3,
      -6,
      [
        fill(
          curve([
            [40, -18 - up * 1.25],
            [88, -20 - up * 1.3],
            [112, -28 - up * 1.1],
            [114, -10 - up],
            [90, 6 - up],
            [30, 4 - up],
          ]),
          pale,
        ),
      ],
    ),
    hindFoot(26, coat),
    // The haunch, which is most of what makes it look like one
    body(
      curve([
        [2, -36 - up * 0.9],
        [12, -62 - up * 0.95],
        [38, -68 - up],
        [60, -50 - up],
        [60, -28 - up],
        [42, -14 - up * 0.7],
        [14, -14 - up * 0.5],
      ]),
      coat,
      under,
      -3,
      -4,
    ),
    foreleg(hare ? 124 : 108, coat),
    {
      move: [1, 0, 0, 1, hx, hy],
      marks: [
        ear(3, 0.28, under, shade(pale, -0.25)),
        body(
          curve([
            [-22, -4],
            [-14, -22],
            [6, -27],
            [24, -17],
            [40, -3],
            [41, 8],
            [28, 16],
            [6, 19],
            [-14, 14],
          ]),
          coat,
          under,
          -2,
          -4,
          [
            fill(
              curve([
                [16, 10],
                [32, 4],
                [46, 6],
                [44, 24],
                [4, 24],
              ]),
              pale,
            ),
            // Round the eye
            dot(13, -7, 8.4, shade(coat, 0.35), 7.6),
          ],
        ),
        ear(-6, 0.42, coat, shade(pale, -0.1)),
        dot(13, -7, 5.8, INK),
        dot(15, -9.4, 1.9, GLINT),
        dot(40, 1, 3.6, dark, 3),
        line('M39 5q-1 5 -8 6', dark, 1.7),
        line('M31 8l17 5M30 11l14 9', shade(pale, -0.25), 1),
      ],
    },
  ]
}

/** A hippopotamus: a barrel on short legs, with a head like a suitcase */
export function hippo(
  _: Look,
  [coat = '#7a6468', pale = '#c4938c', dark = '#443333']: string[],
): Mark[] {
  const under = shade(coat, -0.28)
  const fold = shade(coat, -0.18)
  const leg = (x: number, wide: number, colour: string): Mark[] => [
    body(
      limb(
        [
          [x, -78, wide * 1.5],
          [x + 1, -36, wide],
          [x + 2, -12, wide * 0.88],
          [x + 4, 0, wide * 1.02],
        ],
        true,
      ),
      colour,
      shade(colour, -0.22),
      -4,
      0,
      [-0.3, 0.04, 0.38].map((at) => dot(x + 4 + wide * at, 0, wide * 0.15, shade(pale, -0.1), 6)),
    ),
  ]
  const ear = (x: number, y: number, colour: string): Mark =>
    body(
      curve([
        [x - 5, y + 8],
        [x - 11, y - 6],
        [x - 2, y - 15],
        [x + 8, y - 6],
        [x + 7, y + 8],
      ]),
      colour,
      under,
      -1,
      -1,
      [dot(x, y - 3, 4, pale, 7)],
    )
  return [
    body(
      limb([
        [8, -122, 12],
        [-9, -106, 9],
        [-12, -84, 10],
      ]),
      under,
      shade(under, -0.2),
      -1,
      -1,
    ),
    ...leg(90, 40, under),
    ...leg(160, 40, under),
    body(
      curve([
        [-4, -86],
        [10, -130],
        [56, -156],
        [116, -154],
        [176, -158],
        [226, -146],
        [250, -106],
        [236, -60],
        [188, -30],
        [116, -20],
        [44, -28],
        [6, -50],
      ]),
      coat,
      under,
      -4,
      -12,
      [
        fill(
          curve([
            [20, -34],
            [110, -38],
            [200, -46],
            [250, -70],
            [250, 0],
            [20, 0],
          ]),
          pale,
        ),
      ],
    ),
    ...leg(36, 46, coat),
    ...leg(206, 44, coat),
    line('M204 -140q-14 26 -4 56M190 -132q-10 20 -4 40', fold, 3),
    ear(228, -160, under),
    body(
      curve([
        [204, -120],
        [214, -150],
        [238, -164],
        [258, -160],
        [276, -142],
        [302, -136],
        [326, -142],
        [346, -130],
        [354, -104],
        [348, -76],
        [326, -60],
        [290, -58],
        [250, -62],
        [216, -82],
      ]),
      coat,
      under,
      -3,
      -7,
      [
        // Pink round the mouth and under the chin
        fill(
          curve([
            [236, -84],
            [272, -82],
            [304, -96],
            [336, -94],
            [364, -102],
            [364, -40],
            [230, -40],
          ]),
          pale,
        ),
      ],
    ),
    ear(216, -150, coat),
    line('M352 -94Q328 -82 304 -89T262 -86q-7 -2 -8 -9', dark, 3),
    // Its eyes and nostrils are on top, to see and breathe with the rest of it under water
    body(
      curve([
        [240, -146],
        [244, -163],
        [258, -167],
        [270, -156],
        [268, -142],
        [254, -138],
      ]),
      coat,
      under,
      -1,
      -2,
    ),
    dot(258, -152, 6.5, pale, 6),
    dot(259, -152, 4.4, INK),
    dot(260.6, -153.8, 1.5, GLINT),
    dot(334, -131, 5.5, dark, 3.6),
    ...[
      [316, -108],
      [327, -114],
      [337, -108],
      [325, -102],
    ].map(([x = 0, y = 0]) => dot(x, y, 1.5, dark)),
  ]
}

/** A rhinoceros: wide-mouthed and low-headed like a white one, or with the hooked lip of a black one */
export function rhino(
  look: Look,
  [coat = '#999088', pale = '#b5aca2', dark = '#5b514a']: string[],
): Mark[] {
  const hooked = look.has('hooked')
  const under = shade(coat, -0.28)
  const fold = shade(coat, -0.18)
  const long = look.size('horn', 1)
  const leg = (x: number, wide: number, colour: string): Mark =>
    body(
      limb(
        [
          [x, -104, wide * 1.6],
          [x + 2, -56, wide],
          [x, -18, wide * 0.82],
          [x + 4, 0, wide * 1.06],
        ],
        true,
      ),
      colour,
      shade(colour, -0.22),
      -4,
      0,
      [-0.32, 0.03, 0.38].map((at) => dot(x + 4 + wide * at, 0, wide * 0.16, pale, 7)),
    )
  const ear = (x: number, y: number, colour: string): Mark =>
    body(
      curve([
        [x - 6, y + 10],
        [x - 14, y - 8],
        [x - 8, y - 28],
        [x + 5, y - 14],
        [x + 7, y + 8],
      ]),
      colour,
      under,
      -1,
      -1,
      [dot(x - 4, y - 8, 4, dark, 11)],
    )
  const horn = (x: number, y: number, tall: number, wide: number): Mark =>
    body(
      limb([
        [x - 2, y + 8, wide],
        [x + tall * 0.14, y - tall * 0.42, wide * 0.6],
        [x + tall * 0.1, y - tall, 2],
      ]),
      '#b9ae9e',
      '#8f8577',
      -2,
      -1,
    )
  // The head is drawn for a white one, and a black one holds it higher
  const turn = hooked ? -0.2 : 0
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)]
  const [px, py] = [236, -130]
  return [
    body(
      limb([
        [8, -146, 11],
        [-9, -122, 7],
        [-10, -92, 6],
      ]),
      under,
      shade(under, -0.2),
      -1,
      -1,
    ),
    line('M-10 -94l-3 14M-10 -94l2 15', dark, 4),
    leg(84, 34, under),
    leg(170, 34, under),
    body(
      curve([
        [-4, -106],
        [6, -150],
        [46, -174],
        [104, -164],
        [154, -168],
        [204, hooked ? -176 : -190],
        [244, -168],
        [260, -128],
        [242, -84],
        [192, -56],
        [112, -46],
        [42, -56],
        [4, -78],
      ]),
      coat,
      under,
      -4,
      -12,
    ),
    leg(38, 40, coat),
    leg(206, 38, coat),
    line('M178 -160q-14 34 0 66M196 -160q-10 24 -4 40', fold, 3),
    line('M26 -48q12 6 26 2M194 -50q12 6 26 2', fold, 3),
    {
      move: [cos, sin, -sin, cos, px - px * cos + py * sin, py - px * sin - py * cos],
      marks: [
        ear(250, -160, under),
        horn(306, -130, 44 * long, 22),
        horn(334, -106, (hooked ? 78 : 92) * long, 26),
        body(
          curve([
            [214, -140],
            [232, -168],
            [258, -168],
            [284, -146],
            [312, -126],
            [340, -112],
            ...((hooked
              ? [
                  [356, -92],
                  [360, -68],
                  [350, -70],
                  [334, -64],
                ]
              : [
                  [356, -96],
                  [360, -66],
                  [352, -54],
                  [328, -54],
                ]) satisfies Spot[]),
            [300, -70],
            [262, -82],
            [226, -96],
          ]),
          coat,
          under,
          -3,
          -7,
          [
            fill(
              curve([
                [306, -72],
                [326, -82],
                [366, -84],
                [366, -40],
                [306, -46],
              ]),
              pale,
            ),
          ],
        ),
        ear(236, -156, coat),
        line(hooked ? 'M352 -71Q334 -72 318 -80' : 'M358 -68Q338 -66 318 -76', dark, 3),
        dot(346, -92, 4, dark, 5),
        dot(290, -120, 5, INK),
        dot(291.6, -122, 1.6, GLINT),
        line('M280 -126q9 -8 20 -1M278 -108q8 6 18 2', fold, 2.6),
      ],
    },
  ]
}

/** An aardvark: an arched back, a tail as thick as a leg, tall ears and a long snout */
export function aardvark(
  look: Look,
  [coat = '#b09a86', pale = '#dcc0ae', dark = '#665550']: string[],
): Mark[] {
  const under = shade(coat, -0.28)
  const tall = 54 * look.size('ears', 1)
  const ear = (x: number, colour: string, inside: string): Mark =>
    body(
      curve([
        [x - 7, -100],
        [x - 17, -104 - tall * 0.55],
        [x - 14, -104 - tall],
        [x + 2, -104 - tall * 0.6],
        [x + 7, -102],
      ]),
      colour,
      shade(colour, -0.25),
      -1,
      -1,
      [
        fill(
          curve([
            [x - 2, -102],
            [x - 11, -104 - tall * 0.5],
            [x - 12, -98 - tall],
            [x - 1, -104 - tall * 0.55],
          ]),
          inside,
        ),
      ],
    )
  const leg = (x: number, top: number, wide: number, back: number, colour: string): Mark[] => [
    body(
      limb([
        [x, top, wide],
        [x - back, -32, 23],
        [x + 2, -8, 18],
        [x + 10, -6, 14],
      ]),
      colour,
      shade(colour, -0.22),
      -2,
      -2,
    ),
    // It digs with these
    line(`M${x + 4} -4l6 2M${x + 11} -5l7 3M${x + 15} -8l8 4`, dark, 4),
  ]
  return [
    body(
      limb([
        [18, -74, 50],
        [-26, -48, 30],
        [-62, -22, 17],
        [-98, -8, 5],
      ]),
      coat,
      under,
      -2,
      -5,
    ),
    ...leg(48, -58, 40, 7, under),
    ...leg(118, -60, 32, 0, under),
    body(
      curve([
        [-6, -62],
        [8, -96],
        [44, -120],
        [88, -120],
        [128, -106],
        [162, -98],
        [172, -76],
        [152, -52],
        [122, -38],
        [70, -32],
        [16, -38],
      ]),
      coat,
      under,
      -3,
      -8,
      [
        fill(
          curve([
            [20, -42],
            [70, -44],
            [124, -50],
            [140, -36],
            [70, -20],
            [20, -28],
          ]),
          pale,
        ),
      ],
    ),
    ...leg(24, -66, 56, 7, coat),
    ...leg(136, -66, 36, 0, coat),
    ear(174, under, shade(pale, -0.25)),
    body(
      curve([
        [146, -84],
        [158, -108],
        [180, -113],
        [202, -101],
        [228, -80],
        [252, -64],
        [257, -52],
        [246, -44],
        [222, -52],
        [192, -64],
        [162, -66],
      ]),
      coat,
      under,
      -2,
      -5,
      [
        fill(
          curve([
            [216, -84],
            [236, -84],
            [268, -60],
            [256, -36],
            [226, -44],
            [214, -62],
          ]),
          pale,
        ),
      ],
    ),
    ear(163, coat, shade(pale, -0.05)),
    dot(192, -91, 4.6, INK),
    dot(193.6, -92.8, 1.5, GLINT),
    dot(252, -56, 3, dark, 4),
    line('M243 -48Q230 -52 219 -58', dark, 2),
  ]
}

export function horns(kind: string, dark: string): Mark[] {
  const horn = (joints: Joint[], colour = '#5a4c42') =>
    body(limb(joints), colour, shade(colour, -0.3), -1, -1)
  const pair = (joints: Joint[]) => [
    horn(
      joints.map(([x, y, w]): Joint => [x + 11, y + 2, w]),
      '#4a3e37',
    ),
    horn(joints),
  ]
  switch (kind) {
    case 'short':
      return pair([
        [-1, -16, 7],
        [-3, -32, 5],
        [-1, -46, 2],
      ])
    case 'back':
      return pair([
        [-2, -16, 11],
        [-14, -40, 9],
        [-38, -52, 3],
      ])
    case 'ring':
      return pair([
        [0, -16, 9],
        [-14, -44, 8],
        [-14, -72, 6],
        [-4, -92, 2],
      ])
    case 'lyre':
      return pair([
        [0, -16, 10],
        [-18, -40, 9],
        [-22, -72, 7],
        [-8, -98, 5],
        [-14, -118, 2],
      ])
    case 'single':
      return [horn(SINGLE, '#d8c08a')]
    case 'straight':
      return pair([
        [-2, -16, 9],
        [-22, -66, 7],
        [-44, -122, 2],
      ])
    case 'spiral':
      return pair([
        [0, -16, 11],
        [-22, -40, 10],
        [-6, -66, 9],
        [-26, -92, 7],
        [-12, -124, 3],
      ])
    case 'bull':
      return [
        horn(
          [
            [2, -18, 13],
            [-16, -14, 12],
            [-26, -30, 9],
            [-12, -46, 3],
          ],
          dark,
        ),
        horn(
          [
            [6, -18, 13],
            [26, -14, 11],
            [34, -32, 8],
            [24, -46, 3],
          ],
          shade(dark, 0.15),
        ),
      ]
    default:
      return []
  }
}

export function monkey(
  look: Look,
  [coat = '#765', pale = '#cba', face = '#222']: string[],
): Mark[] {
  const under = shade(coat, -0.28)
  const heavy = look.has('baboon')
  const big = look.has('big-eyes')
  const eyes: Mark[] = big
    ? [
        dot(100, -106, 9, face),
        dot(118, -106, 9, face),
        dot(100, -106, 5, INK),
        dot(118, -106, 5, INK),
      ]
    : [dot(108, -106, 3.2, big ? INK : '#c9812f'), dot(108, -106, 1.8, INK)]
  const ears = look.has('ears')
    ? [dot(84, -130, 13, under, 16), dot(116, -132, 13, coat, 16)]
    : [dot(84, -108, 9, face, 11)]
  return [
    body(
      limb(
        heavy
          ? [
              [16, -62, 11],
              [-16, -92, 9],
              [-38, -52, 8],
              [-34, -20, 5],
            ]
          : [
              [16, -40, 11],
              [-22, -44, 9],
              [-50, -84, 9],
              [-36, -118, 8],
            ],
      ),
      coat,
      under,
      -1,
      -2,
    ),
    fill(
      limb([
        [34, -48, 28],
        [50, -20, 14],
        [42, -3, 12],
      ]),
      under,
    ),
    fill(
      limb([
        [82, -60, 24],
        [94, -26, 13],
        [90, -3, 11],
      ]),
      under,
    ),
    body(
      curve([
        [6, -52],
        [18, -78],
        [52, -84],
        [86, -96],
        [102, -76],
        [92, -44],
        [54, -32],
        [18, -28],
      ]),
      coat,
      under,
      -3,
      -7,
      [
        fill(
          curve([
            [40, -38],
            [84, -50],
            [106, -64],
            [96, -26],
            [40, -20],
          ]),
          pale,
        ),
      ],
    ),
    body(
      limb([
        [22, -50, 36],
        [16, -24, 16],
        [26, -3, 13],
      ]),
      coat,
      under,
      -2,
      -2,
    ),
    body(
      limb([
        [88, -70, 26],
        [82, -32, 14],
        [80, -3, 12],
      ]),
      coat,
      under,
      -2,
      -2,
    ),
    line('M22 -3h16M76 -3h14', face, 8),
    ...ears,
    body(
      curve([
        [80, -92],
        [80, -120],
        [102, -132],
        [124, -120],
        [128, -98],
        [112, -82],
        [92, -82],
      ]),
      coat,
      under,
      -2,
      -4,
      [
        fill(
          curve([
            [96, -116],
            [120, -120],
            [136, -104],
            [122, -80],
            [100, -84],
          ]),
          pale,
        ),
        ...(big
          ? []
          : [
              fill(
                curve([
                  [100, -112],
                  [120, -114],
                  [134, -96],
                  [120, -84],
                  [102, -90],
                ]),
                face,
              ),
            ]),
      ],
    ),
    ...(heavy
      ? [
          body(
            limb([
              [112, -98, 24],
              [132, -90, 18],
              [148, -84, 14],
            ]),
            face,
            INK,
            -1,
            -2,
          ),
          dot(150, -86, 3, INK),
        ]
      : [dot(126, -96, 2.6, INK)]),
    ...eyes,
  ]
}

export function bat(look: Look, [coat = '#643', pale = '#864', dark = '#322']: string[]): Mark[] {
  const wing = (side: number): Mark =>
    body(
      curve([
        [side * 8, -70],
        [side * 46, -112, 'c'],
        [side * 104, -96, 'c'],
        [side * 92, -58, 'c'],
        [side * 68, -66],
        [side * 58, -42, 'c'],
        [side * 36, -54],
        [side * 12, -34, 'c'],
      ]),
      dark,
      shade(dark, -0.3),
      -2,
      -3,
      [line(`M${side * 46} -112L${side * 58} -42M${side * 46} -112L${side * 92} -58`, coat, 2)],
    )
  const tall = look.has('ears') ? 32 : 14
  return [
    wing(-1),
    wing(1),
    fill(
      curve(
        [
          [-10, -82],
          [-13, -86 - tall],
          [-1, -86],
          [13, -86 - tall],
          [10, -82],
        ],
        true,
        0.2,
      ),
      coat,
    ),
    body(
      curve([
        [0, -90],
        [13, -78],
        [13, -50],
        [0, -28],
        [-13, -50],
        [-13, -78],
      ]),
      coat,
      shade(coat, -0.3),
      -2,
      -2,
      [dot(2, -52, 8, pale, 14)],
    ),
    dot(-5, -78, 2.2, INK),
    dot(5, -78, 2.2, INK),
  ]
}

export function seal(look: Look, [coat = '#778', pale = '#aab', dark = '#334']: string[]): Mark[] {
  const spots: Mark[] = []
  if (!look.has('plain')) {
    const roll = dice(41)
    for (let i = 0; i < 30; i++)
      spots.push(dot(20 + roll() * 130, -40 + roll() * 34, 1.6 + roll() * 2.2, dark))
  }
  const under = shade(coat, -0.3)
  return [
    body(
      limb([
        [10, -14, 16],
        [-18, -10, 12],
        [-34, -20, 14],
      ]),
      coat,
      under,
      -1,
      -2,
    ),
    body(
      curve([
        [0, -10],
        [28, -40],
        [76, -48],
        [120, -52],
        [146, -76],
        [168, -84],
        [186, -72],
        [190, -58],
        [172, -46],
        [160, -22],
        [128, -2],
        [60, 0],
      ]),
      coat,
      under,
      -3,
      -9,
      [
        fill(
          curve([
            [30, -10],
            [100, -16],
            [160, -50],
            [176, -40],
            [140, 6],
            [30, 6],
          ]),
          pale,
        ),
        ...spots,
      ],
    ),
    body(
      limb([
        [112, -16, 22],
        [126, -2, 14],
        [142, -1, 8],
      ]),
      under,
      shade(under, -0.2),
      -1,
      -1,
    ),
    dot(172, -70, 4, INK),
    dot(189, -64, 3.4, INK),
    line('M178 -58l16 4M178 -56l13 8', GLINT, 1),
  ]
}

/** Dolphins and whales, coming up for air. The sea hides everything below 0. */
export function whale(look: Look, [coat = '#456', pale = '#ccd', dark = '#234']: string[]): Mark[] {
  const small = look.shape === 'dolphin'
  const under = shade(coat, -0.3)
  const on: Mark[] = [
    fill(
      curve([
        [20, 0],
        [90, -8],
        [170, -6],
        [214, -14],
        [210, 16],
        [20, 16],
      ]),
      pale,
    ),
  ]
  if (look.has('side'))
    on.push(
      fill(
        curve([
          [40, -22],
          [96, -26],
          [150, -20],
          [110, -8],
          [60, -8],
        ]),
        dark,
      ),
    )
  if (look.has('patch')) on.push(dot(170, -28, 11, pale, 6), dot(84, -10, 26, pale, 8))
  if (look.has('scars'))
    on.push(line('M50 -40l30 8M90 -50l26 18M120 -46l22 4M70 -24l34 -6', pale, 2))
  const top = small ? -56 : -44
  const back = curve([
    [-6, 4],
    [34, top * 0.6],
    [92, top],
    [150, top * 0.94],
    [190, top * 0.62],
    small && !look.has('blunt') && !look.has('short') ? [232, -14] : [212, -16],
    [208, 2],
    [120, 8],
  ])
  const fin: Joint[] = look.has('patch')
    ? [
        [96, top + 6, 26],
        [84, top - 34, 14],
        [70, top - 70, 3],
      ]
    : small
      ? [
          [96, top + 6, 26],
          [84, top - 14, 14],
          [66, top - 26, 3],
        ]
      : [
          [62, top + 10, 18],
          [54, top - 8, 9],
          [44, top - 14, 2],
        ]
  const marks: Mark[] = [
    fill(limb(fin), under),
    body(back, coat, under, -2, -8, on),
    dot(small ? 186 : 178, small ? -20 : -14, 3, INK),
  ]
  if (look.has('long-fin'))
    marks.push(
      body(
        limb([
          [146, -10, 22],
          [124, -46, 18],
          [92, -62, 6],
        ]),
        pale,
        coat,
        -1,
        -2,
      ),
    )
  if (!small)
    marks.push(
      line('M168 -48q-4 -34 -20 -48M172 -48q2 -34 18 -50M170 -48v-54', '#e9f3f5', 6),
      dot(170, -108, 24, '#e9f3f5', 12),
    )
  marks.push(line('M-22 5q12 -8 24 0t24 0t24 0t24 0t24 0t24 0t24 0t24 0t24 0t24 0', '#e9f3f5', 4))
  return marks
}
