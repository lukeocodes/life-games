/** Who lives in the Endless Scroll. Each faces left, towards Dot. */
import { BLUE, BONE, GREEN, GREY, INK, ORANGE, PAPER, PURPLE, RED, WOOD } from './palette.ts'
import {
  ball,
  both,
  box,
  ellipse,
  Pix,
  type Point,
  polygon,
  type Ramp,
  shade,
  slope,
  speck,
  stroke,
  without,
} from './pix.ts'

const LINE = '#150c26'
const c = (ramp: Ramp, i: number) => ramp[i] as string

export function spambot(): Pix {
  const p = new Pix(80, 80)
  // Arms with claws
  p.fill(
    stroke(
      [
        [22, 42],
        [10, 46],
        [8, 56],
      ],
      4,
    ),
    c(GREY, 2),
  )
  p.fill(
    stroke(
      [
        [60, 42],
        [71, 36],
        [72, 26],
      ],
      4,
    ),
    c(GREY, 1),
  )
  p.fill(without(ellipse(8, 60, 6), ellipse(7, 63, 3.4)), c(GREY, 3))
  p.fill(without(ellipse(72, 21, 6), ellipse(72, 17, 3.4)), c(GREY, 2))
  // Legs
  for (const x of [30, 46]) {
    p.rect(x, 64, 5, 9, slope('x', x, x + 5, GREY))
    p.fill(ellipse(x + 2, 74, 7, 4), ball(x + 2, 74, 7, 4, GREY))
  }
  // The tin
  const metal: Ramp = [c(GREY, 0), c(GREY, 1), c(GREY, 2), c(GREY, 3), c(GREY, 4), c(GREY, 3)]
  p.fill(ellipse(41, 64, 21, 5), c(GREY, 1))
  p.rect(20, 22, 42, 42, (x, y) => shade(metal, 0.95 - (x - 20) / 48, x, y))
  // The label
  p.rect(20, 40, 42, 18, (x, y) => shade(BLUE, 0.85 - (x - 20) / 58, x, y))
  p.rect(20, 40, 42, 1, c(ORANGE, 3)).rect(20, 57, 42, 1, c(ORANGE, 3))
  p.rows(
    24,
    45,
    [
      'XXX.XX..XXX.XXX...X',
      'X...X.X.X...X.....X',
      'XX..XX..XX..XX....X',
      'X...X.X.X...X......',
      'X...X.X.XXX.XXX...X',
    ],
    { X: PAPER },
  )
  // Rim and lid, bent open
  p.fill(ellipse(41, 22, 21, 6), c(GREY, 4))
  p.fill(ellipse(41, 22, 18, 4), '#241a33')
  p.fill(
    polygon([
      [56, 20],
      [74, 6],
      [76, 10],
      [62, 23],
    ]),
    slope('y', 4, 24, GREY),
  )
  p.fill(ellipse(66, 9, 3, 2), c(GREY, 4))
  // Eyes peer out over the rim
  p.fill(ellipse(32, 17, 7, 8), ball(32, 17, 7, 8, BONE))
  p.fill(ellipse(47, 16, 7, 8), ball(47, 16, 7, 8, BONE))
  p.fill(ellipse(29, 18, 2.6, 3.4), c(RED, 2))
  p.fill(ellipse(44, 17, 2.6, 3.4), c(RED, 2))
  p.set(28, 17, PAPER).set(43, 16, PAPER)
  // Mouth: a slot with a letter coming out
  p.rect(28, 31, 22, 5, INK)
  p.fill(
    polygon([
      [25, 33],
      [40, 33],
      [38, 42],
      [22, 40],
    ]),
    PAPER,
  )
  p.fill(
    stroke(
      [
        [25, 33],
        [31, 38],
        [40, 33],
      ],
      1,
    ),
    c(GREY, 2),
  )
  // Rivets
  for (const x of [24, 57]) p.rect(x, 28, 2, 2, c(GREY, 1)).rect(x, 60, 2, 2, c(GREY, 1))
  return p.outline(LINE)
}

export function clickbait(): Pix {
  const p = new Pix(88, 80)
  // Tail and fins
  p.fill(
    polygon([
      [66, 44],
      [86, 24],
      [82, 44],
      [87, 62],
    ]),
    slope('x', 60, 88, PURPLE),
  )
  p.fill(
    polygon([
      [36, 26],
      [48, 8],
      [60, 12],
      [66, 32],
    ]),
    slope('y', 6, 34, PURPLE),
  )
  for (const x of [46, 52, 58])
    p.fill(
      stroke(
        [
          [x, 28],
          [x + 2, 13],
        ],
        1,
      ),
      c(PURPLE, 0),
    )
  p.fill(ellipse(42, 45, 31, 25), ball(42, 45, 31, 25, PURPLE))
  p.fill(
    both(ellipse(42, 45, 31, 25), ellipse(36, 66, 28, 18)),
    ball(36, 60, 28, 20, [c(PURPLE, 1), c(PURPLE, 2), c(PURPLE, 3), c(PURPLE, 4)]),
  )
  // Scales
  for (let y = 26; y < 56; y += 6)
    for (let x = 48 + ((y / 6) % 2) * 3; x < 70; x += 6)
      if (ellipse(42, 45, 28, 22)(x, y))
        p.fill(without(ellipse(x, y, 3), ellipse(x + 1, y - 1, 3)), c(PURPLE, 1))
  // A mouth with too many teeth
  p.fill(both(ellipse(26, 52, 21, 13), ellipse(42, 45, 30, 24)), '#2b0a1e')
  p.fill(both(ellipse(28, 60, 12, 5), ellipse(26, 52, 20, 12)), c(RED, 1))
  for (let i = 0; i < 6; i++) {
    const x = 11 + i * 6
    const top = 42 + Math.abs(i - 2) * 1.3
    p.fill(
      polygon([
        [x, top - 2],
        [x + 6, top - 2],
        [x + 3, top + 8],
      ]),
      c(BONE, 4),
    )
    if (i > 0)
      p.fill(
        polygon([
          [x - 1, 65 - Math.abs(i - 3)],
          [x + 5, 65 - Math.abs(i - 3)],
          [x + 2, 56],
        ]),
        c(BONE, 3),
      )
  }
  // Eye
  p.fill(ellipse(36, 30, 8), ball(36, 30, 8, 8, BONE))
  p.fill(ellipse(33, 31, 3.6), INK)
  p.rect(32, 29, 2, 2, PAPER)
  p.fill(
    stroke(
      [
        [27, 23],
        [42, 20],
      ],
      3,
    ),
    c(PURPLE, 0),
  )
  p.fill(
    polygon([
      [54, 50],
      [68, 56],
      [56, 64],
    ]),
    slope('y', 48, 66, PURPLE),
  )
  // The lure: a play button that promises everything
  p.fill(
    stroke(
      [
        [46, 20],
        [38, 5],
        [22, 3],
        [14, 10],
      ],
      2,
    ),
    c(PURPLE, 3),
  )
  p.rect(3, 9, 22, 15, slope('y', 9, 24, ORANGE)).rect(3, 9, 22, 1, c(ORANGE, 4))
  p.fill(
    polygon([
      [11, 12],
      [11, 21],
      [19, 16.5],
    ]),
    PAPER,
  )
  return p.outline(LINE)
}

export function troll(): Pix {
  const p = new Pix(88, 88)
  const skin = GREEN
  // Club, held behind
  p.fill(
    polygon([
      [66, 46],
      [72, 48],
      [86, 12],
      [74, 6],
    ]),
    slope('x', 62, 90, WOOD),
  )
  for (const [x, y] of [
    [74, 14],
    [82, 18],
    [76, 24],
  ] as const)
    p.fill(ellipse(x, y, 2.2), c(BONE, 3))
  // Legs and feet
  p.fill(ellipse(30, 76, 10, 9), ball(30, 74, 10, 10, skin))
  p.fill(ellipse(55, 76, 10, 9), ball(55, 74, 10, 10, skin))
  p.fill(ellipse(26, 83, 12, 4), c(skin, 2))
  p.fill(ellipse(52, 83, 12, 4), c(skin, 2))
  // Body
  p.fill(ellipse(43, 56, 25, 24), ball(43, 56, 25, 24, skin))
  p.fill(ellipse(38, 60, 15, 16), ball(38, 60, 15, 16, [c(skin, 2), c(skin, 3), c(skin, 4)]))
  p.fill(both(ellipse(43, 56, 25, 24), box(0, 68, 88, 20)), (x, y) =>
    (x + y) % 7 < 2 ? c(WOOD, 0) : c(WOOD, 2),
  )
  // Arms
  p.fill(
    stroke(
      [
        [62, 46],
        [72, 54],
        [70, 46],
      ],
      9,
    ),
    ball(66, 48, 12, 12, skin),
  )
  p.fill(
    stroke(
      [
        [22, 48],
        [11, 58],
        [14, 70],
      ],
      9,
    ),
    ball(14, 58, 12, 16, skin),
  )
  p.fill(ellipse(14, 72, 6), ball(14, 72, 6, 6, skin))
  // Head with a nose to match
  p.fill(
    polygon([
      [54, 22],
      [70, 14],
      [58, 34],
    ]),
    c(skin, 2),
  )
  p.fill(ellipse(38, 27, 21, 17), ball(38, 27, 21, 17, skin))
  p.fill(ellipse(33, 37, 17, 8), ball(33, 36, 17, 9, skin))
  p.fill(
    stroke(
      [
        [18, 38],
        [30, 42],
        [46, 37],
      ],
      3,
    ),
    '#1c1524',
  )
  p.fill(
    polygon([
      [20, 40],
      [25, 41],
      [22, 31],
    ]),
    c(BONE, 4),
  )
  p.fill(
    polygon([
      [39, 41],
      [44, 39],
      [42, 31],
    ]),
    c(BONE, 4),
  )
  p.fill(
    ellipse(24, 29, 9, 6),
    ball(24, 29, 9, 6, [c(skin, 1), c(skin, 2), c(skin, 3), c(skin, 4)]),
  )
  p.fill(ellipse(26, 20, 4, 3.5), '#ffe95c')
  p.fill(ellipse(39, 20, 4, 3.5), '#ffe95c')
  p.rect(24, 19, 2, 3, INK).rect(37, 19, 2, 3, INK)
  p.fill(
    stroke(
      [
        [20, 14],
        [31, 18],
      ],
      3,
    ),
    c(skin, 0),
  )
  p.fill(
    stroke(
      [
        [34, 18],
        [46, 13],
      ],
      3,
    ),
    c(skin, 0),
  )
  // Hair that has seen things
  for (let i = 0; i < 9; i++) {
    const x = 27 + i * 3
    p.fill(
      polygon([
        [x - 2, 13],
        [x + 3, 12],
        [x + (i % 3) * 3 - 3, 2 + (i % 2) * 3],
      ]),
      c(ORANGE, 1 + (i % 2)),
    )
  }
  return p.outline(LINE)
}

export function sockpuppet(): Pix {
  const p = new Pix(80, 84)
  // The arm of whoever is really talking
  const tube: Point[] = [
    [52, 84],
    [52, 58],
    [46, 40],
  ]
  p.fill(stroke(tube, 26), (x, y) => {
    const stripe = Math.floor((y + (x - 40) * 0.12) / 6) % 2 === 0
    return shade(stripe ? BONE : RED, 0.95 - (x - 34) / 38, x, y)
  })
  p.rect(36, 78, 32, 6, (x, y) =>
    x % 4 === 0 ? c(BONE, 1) : shade(BONE, 0.95 - (x - 34) / 42, x, y),
  )
  // Head: heel up top, toe as the snout, mouth folded in
  p.fill(ellipse(42, 27, 24, 20), ball(42, 27, 24, 20, BONE))
  p.fill(both(ellipse(42, 27, 24, 20), ellipse(62, 16, 18, 16)), ball(56, 18, 20, 18, RED))
  p.fill(ellipse(20, 26, 15, 10), ball(20, 26, 15, 10, RED))
  p.fill(ellipse(22, 43, 15, 7), ball(22, 43, 15, 8, RED))
  p.fill(
    polygon([
      [6, 33],
      [40, 28],
      [44, 38],
      [8, 40],
    ]),
    '#3a0d1c',
  )
  p.fill(ellipse(26, 38, 9, 3), c(RED, 3))
  // Button eyes that don't match
  p.fill(ellipse(34, 13, 7), ball(34, 13, 7, 7, BLUE))
  p.fill(ellipse(50, 16, 6), ball(50, 16, 6, 6, GREEN))
  for (const [x, y] of [
    [32, 11],
    [35, 11],
    [32, 14],
    [35, 14],
    [48, 14],
    [51, 14],
    [48, 17],
    [51, 17],
  ] as const)
    p.rect(x, y, 1, 1, INK)
  p.fill(
    stroke(
      [
        [26, 5],
        [38, 7],
      ],
      2.4,
    ),
    INK,
  )
  // Wool hair and a darn
  for (let i = 0; i < 6; i++)
    p.fill(
      stroke(
        [
          [50 + i * 3, 9 + i],
          [53 + i * 4, 1 + i * 3],
        ],
        2.4,
      ),
      c(ORANGE, 1 + (i % 3)),
    )
  p.fill(
    stroke(
      [
        [56, 34],
        [64, 40],
      ],
      1,
    ),
    INK,
  )
  for (const k of [0, 3, 6])
    p.fill(
      stroke(
        [
          [56 + k + 1, 38 + k * 0.6 - 4],
          [55 + k, 38 + k * 0.6],
        ],
        1,
      ),
      INK,
    )
  return p.outline(LINE)
}

export function popup(): Pix {
  const p = new Pix(88, 80)
  const pane = (x: number, y: number, w: number, h: number, bar: Ramp, page: string) => {
    p.rect(x, y, w, h, LINE)
    p.rect(x + 1, y + 1, w - 2, h - 2, page)
    p.rect(x + 1, y + 1, w - 2, 9, slope('x', x, x + w, bar))
    p.rect(x + 1, y + 1, w - 2, 1, c(bar, 4))
  }
  pane(30, 2, 54, 44, GREEN, '#dff5e6')
  pane(20, 9, 56, 48, ORANGE, '#fff0d2')
  pane(4, 16, 66, 54, BLUE, '#f4f5ff')
  p.rect(66, 27, 3, 42, '#c9cfee').rect(5, 66, 61, 3, '#c9cfee')
  // Three buttons, and the cross nobody can hit
  p.rect(8, 19, 3, 4, c(RED, 3)).rect(13, 19, 3, 4, c(ORANGE, 3)).rect(18, 19, 3, 4, c(GREEN, 3))
  p.set(66, 19, PAPER).set(67, 20, PAPER).set(66, 21, PAPER).set(68, 19, PAPER).set(68, 21, PAPER)
  // Angry face
  p.fill(ellipse(23, 40, 8, 9), INK)
  p.fill(ellipse(46, 40, 8, 9), INK)
  p.fill(ellipse(21, 42, 3, 4), c(RED, 2))
  p.fill(ellipse(44, 42, 3, 4), c(RED, 2))
  p.rect(20, 40, 2, 2, PAPER).rect(43, 40, 2, 2, PAPER)
  p.fill(
    polygon([
      [10, 27],
      [34, 34],
      [34, 38],
      [10, 32],
    ]),
    '#f4f5ff',
  )
  p.fill(
    polygon([
      [60, 27],
      [36, 34],
      [36, 38],
      [60, 32],
    ]),
    '#f4f5ff',
  )
  p.fill(
    stroke(
      [
        [12, 31],
        [31, 37],
      ],
      2.4,
    ),
    INK,
  )
  p.fill(
    stroke(
      [
        [58, 31],
        [39, 37],
      ],
      2.4,
    ),
    INK,
  )
  // The mouth is a button
  p.rect(14, 53, 42, 11, INK).rect(15, 54, 40, 9, slope('y', 54, 63, RED))
  p.rows(
    21,
    56,
    ['X.X.XXX..XX...X', 'X.X.X...X.....X', '.X..XX...X....X', '.X..X.....X....', '.X..XXX.XX....X'],
    { X: PAPER },
  )
  for (let x = 40; x < 53; x += 4)
    p.fill(
      polygon([
        [x, 54],
        [x + 4, 54],
        [x + 2, 58],
      ]),
      PAPER,
    )
  // Hands holding on
  for (const [x, y] of [
    [4, 48],
    [70, 44],
  ] as const) {
    p.fill(ellipse(x, y, 5, 4), ball(x, y, 5, 4, BONE))
    p.fill(ellipse(x, y + 6, 5, 3), ball(x, y + 6, 5, 3, BONE))
  }
  p.fill(ellipse(38, 77, 24, 2.4), (x, y) => ((x + y) % 2 ? LINE : undefined))
  return p
}

export function flamewar(): Pix {
  const p = new Pix(88, 92)
  const flame = (cx: number, base: number, w: number, h: number, ramp: Ramp, lean: number) =>
    p.fill(
      (x, y) => {
        const up = (base - y) / h
        if (up < 0 || up > 1) return false
        const wide = w * Math.sqrt(Math.max(0, 1 - up)) * (0.72 + 0.28 * Math.sin(up * 9 + cx))
        return Math.abs(x - cx - lean * up * up * 16 - Math.sin(up * 6 + cx) * 4 * up) < wide
      },
      (x, y) =>
        shade(ramp, 0.25 + (base - y) / h / 1.6 + (speck(x >> 1, y >> 1, 4) - 0.5) * 0.12, x, y),
    )
  const outer: Ramp = [c(RED, 2), c(RED, 2), c(RED, 1), c(RED, 1), c(RED, 0)]
  const mid: Ramp = [c(ORANGE, 2), c(ORANGE, 2), c(RED, 3), c(RED, 2)]
  const core: Ramp = [c(ORANGE, 4), c(ORANGE, 4), c(ORANGE, 3), c(ORANGE, 2)]
  flame(24, 86, 19, 62, outer, -0.7)
  flame(64, 86, 19, 66, outer, 0.8)
  flame(44, 88, 30, 86, outer, 0)
  flame(26, 87, 13, 46, mid, -0.5)
  flame(62, 87, 13, 48, mid, 0.6)
  flame(44, 88, 23, 66, mid, 0.1)
  flame(42, 88, 16, 46, core, 0)
  // Two faces, one argument
  const face = (x: number, y: number, s: number, way: number) => {
    p.fill(
      polygon([
        [x - 9 * s, y - 5 * s],
        [x - 1 * s, y],
        [x - 8 * s, y + 3 * s],
      ]),
      INK,
    )
    p.fill(
      polygon([
        [x + 9 * s, y - 5 * s],
        [x + 1 * s, y],
        [x + 8 * s, y + 3 * s],
      ]),
      INK,
    )
    p.rect(Math.round(x - 6 * s), Math.round(y - 1), 2, 2, PAPER)
    p.rect(Math.round(x + 5 * s), Math.round(y - 1), 2, 2, PAPER)
    p.fill(ellipse(x + way, y + 11 * s, 7 * s, 5 * s), '#4a0a18')
    for (let k = -1; k <= 1; k++)
      p.fill(
        polygon([
          [x + way + k * 4 * s - 2, y + 6 * s],
          [x + way + k * 4 * s + 2, y + 6 * s],
          [x + way + k * 4 * s, y + 10 * s],
        ]),
        PAPER,
      )
  }
  face(38, 54, 1.15, -2)
  face(65, 68, 0.6, 2)
  // What they are shouting
  for (const [x, y] of [
    [8, 22],
    [78, 14],
    [14, 8],
  ] as const)
    p.rect(x, y, 3, 8, c(ORANGE, 3)).rect(x, y + 10, 3, 3, c(ORANGE, 3))
  return p.outline('#4a0a18')
}

/** The Algorithm: 128 by 116. `angry` is how it looks past halfway. `look` moves its eye. */
export function algorithm(angry: boolean, look = 0): Pix {
  const p = new Pix(136, 120)
  const shell = angry ? RED : PURPLE
  const metal: Ramp = ['#1a1430', '#2d2450', '#463a78', '#6a5ca6', '#9d90d4']
  // The scroll itself, looping out of both sides
  const paper = (points: Point[], w: number) =>
    p.fill(stroke(points, w), (x, y) =>
      ((y + x) >> 2) % 4 === 0 ? c(BONE, 1) : shade(BONE, 0.9 - y / 170, x, y),
    )
  paper(
    [
      [30, 74],
      [10, 84],
      [6, 100],
      [20, 112],
      [44, 113],
    ],
    12,
  )
  paper(
    [
      [104, 74],
      [126, 82],
      [130, 100],
      [116, 112],
      [92, 113],
    ],
    12,
  )
  p.fill(without(ellipse(44, 113, 6), ellipse(44, 113, 3)), c(BONE, 2))
  p.fill(without(ellipse(92, 113, 6), ellipse(92, 113, 3)), c(BONE, 2))
  // Cables up into the dark
  for (const x of [44, 58, 78, 92])
    p.fill(
      stroke(
        [
          [x, 26],
          [x + (x < 68 ? -8 : 8), 0],
        ],
        5,
      ),
      slope('x', x - 8, x + 10, metal),
    )
  // The tower of screens
  p.fill(
    polygon([
      [36, 20],
      [100, 20],
      [116, 60],
      [106, 110],
      [30, 110],
      [20, 60],
    ]),
    slope('y', 10, 120, metal),
  )
  const screen = (x: number, y: number, w: number, h: number, ramp: Ramp, kind: number) => {
    p.rect(x - 1, y - 1, w + 2, h + 2, LINE)
    p.rect(x, y, w, h, slope('y', y - 4, y + h + 6, [c(ramp, 0), c(ramp, 1), c(ramp, 2)]))
    p.rect(x, y, w, 1, c(ramp, 3))
    if (kind === 0)
      p.fill(
        polygon([
          [x + w / 2 - 3, y + 3],
          [x + w / 2 - 3, y + h - 3],
          [x + w / 2 + 4, y + h / 2],
        ]),
        PAPER,
      )
    if (kind === 1)
      p.rows(
        x + w / 2 - 3.5 + 0.5,
        Math.floor(y + h / 2 - 3),
        ['.XX.XX.', 'XXXXXXX', 'XXXXXXX', '.XXXXX.', '..XXX..', '...X...'],
        { X: PAPER },
      )
    if (kind === 2)
      for (let k = 0; k < 3; k++) p.rect(x + 3, y + 3 + k * 3, w - 6 - k * 3, 1, PAPER)
    if (kind === 3)
      for (let k = 0; k < 4; k++)
        p.rect(x + 3 + k * 4, y + h - 3 - (k * 2 + 2), 2, k * 2 + 2, PAPER)
  }
  screen(26, 50, 18, 14, BLUE, 0)
  screen(92, 50, 18, 14, GREEN, 1)
  screen(28, 72, 18, 14, ORANGE, 3)
  screen(90, 72, 18, 14, BLUE, 2)
  screen(36, 93, 20, 13, RED, 1)
  screen(80, 93, 20, 13, PURPLE, 0)
  screen(60, 97, 16, 10, GREEN, 2)
  // Crown of antennae
  for (const [x, h] of [
    [42, 12],
    [55, 17],
    [68, 20],
    [81, 17],
    [94, 12],
  ] as const) {
    p.rect(x - 1, 22 - h + 4, 2, h, c(metal, 4))
    p.fill(ellipse(x, 24 - h, 3), ball(x, 24 - h, 3, 3, shell))
  }
  // The eye
  p.fill(ellipse(68, 56, 31, 29), ball(68, 56, 31, 29, metal))
  p.fill(ellipse(68, 56, 27, 24), ball(68, 56, 27, 24, shell))
  p.fill(ellipse(68, 56, 23, angry ? 15 : 18), ball(66, 52, 26, 24, BONE))
  p.fill(ellipse(62 + look, 57, 12, 12), ball(62 + look, 57, 12, 12, angry ? ORANGE : BLUE))
  // Its pupil is a refresh arrow
  p.fill(ellipse(62 + look, 57, 7), INK)
  p.fill(
    both(
      without(ellipse(62 + look, 57, 5), ellipse(62 + look, 57, 3)),
      (x, y) => !(x > 62 + look && y < 57),
    ),
    PAPER,
  )
  p.fill(
    polygon([
      [61 + look, 50.5],
      [66 + look, 53.5],
      [61 + look, 56],
    ]),
    PAPER,
  )
  p.fill(ellipse(56 + look, 51, 2.4), PAPER)
  if (angry) {
    p.fill(
      polygon([
        [36, 34],
        [70, 45],
        [70, 49],
        [40, 46],
      ]),
      c(metal, 1),
    )
    p.fill(
      polygon([
        [100, 34],
        [66, 45],
        [66, 49],
        [96, 46],
      ]),
      c(metal, 1),
    )
    for (const [x, y] of [
      [84, 60],
      [82, 52],
      [50, 64],
    ] as const)
      p.fill(
        stroke(
          [
            [x, y],
            [x + 5, y + 2],
          ],
          1,
        ),
        c(RED, 2),
      )
  }
  return p.outline(LINE)
}

/** A Dot that is nearly right: grey, out of line, and smiling a little too much. */
export function deepfake(real: Pix): Pix {
  const p = new Pix(real.w, real.h)
  const grey: Record<string, number> = {}
  for (let y = 0; y < real.h; y++) {
    const slip = [0, 0, 0, 4, 4, 0, 0, -3, 0, 0, 6, 0, 0, 0, -2, 0][(y >> 2) % 16] as number
    for (let x = 0; x < real.w; x++) {
      const value = real.data[y * real.w + (real.w - 1 - x)] as number
      if (!value) continue
      const [r, g, b] = [value & 255, (value >> 8) & 255, (value >> 16) & 255]
      const light = (r * 0.5 + g * 0.35 + b * 0.15) / 255
      const key = `${value}`
      grey[key] ??= Math.min(4, Math.floor(light * 5.4))
      const tone = grey[key]
      const dark = light < 0.08
      const ramp = slip === 0 ? GREY : slip > 0 ? BLUE : RED
      p.set(x + slip, y, dark ? INK : c(ramp, tone))
    }
  }
  return p
}
