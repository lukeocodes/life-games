/** The ground, walls and things that stand about, in town and in the Endless Scroll. */
import {
  BLUE,
  GREEN,
  GREY,
  INK,
  MINT,
  ORANGE,
  PAPER,
  PEACH,
  PURPLE,
  RED,
  SKY,
  WOOD,
} from './palette.ts'
import {
  ball,
  both,
  box,
  ellipse,
  Pix,
  type Point,
  polygon,
  type Ramp,
  type Shape,
  shade,
  slope,
  speck,
  stroke,
  trace,
} from './pix.ts'

export const TILE = 16
const c = (ramp: Ramp, i: number) => ramp[i] as string
const DARK = '#0a0a0a'

// ---- Town ----

export function grass(x: number, y: number): Pix {
  const p = new Pix(TILE, TILE)
  p.rect(0, 0, 16, 16, c(MINT, 2))
  const kind = speck(x, y, 1)
  const tuft = (tx: number, ty: number) =>
    p
      .set(tx, ty, c(MINT, 0))
      .set(tx + 1, ty + 1, c(MINT, 0))
      .set(tx + 2, ty, c(MINT, 0))
      .set(tx + 1, ty - 1, c(MINT, 4))
  if (kind < 0.45) tuft(3 + Math.floor(kind * 14), 5)
  if (kind > 0.3 && kind < 0.8) tuft(9, 11)
  if (kind > 0.9)
    for (const [fx, fy, hue] of [
      [4, 5, RED],
      [11, 10, ORANGE],
    ] as const)
      flower(p, fx, fy, hue)
  if (kind > 0.8 && kind < 0.86) flower(p, 7, 7, PURPLE)
  return p
}
function flower(p: Pix, x: number, y: number, hue: Ramp): void {
  p.set(x, y - 1, c(hue, 2))
    .set(x - 1, y, c(hue, 2))
    .set(x + 1, y, c(hue, 2))
    .set(x, y + 1, c(hue, 2))
    .set(x, y, PAPER)
  p.set(x, y + 2, c(GREEN, 2))
}

/** Which of the four sides meet something else. */
export type Edges = { n: boolean; e: boolean; s: boolean; w: boolean }

export function path(x: number, y: number, open: Edges): Pix {
  const p = grass(x, y)
  const left = open.w ? 2 : 0
  const right = open.e ? 14 : 16
  const top = open.n ? 2 : 0
  const bottom = open.s ? 14 : 16
  p.rect(left, top, right - left, bottom - top, c(PEACH, 2))
  for (let i = 0; i < 5; i++) {
    const px = Math.floor(speck(x, y, i + 9) * 12) + 2
    const py = Math.floor(speck(y, x, i + 21) * 12) + 2
    p.rect(px, py, 2, 1, c(PEACH, i % 2 ? 1 : 3))
  }
  if (open.n) p.rect(left, top, right - left, 1, c(PEACH, 1))
  if (open.w) p.rect(left, top, 1, bottom - top, c(PEACH, 1))
  if (open.e) p.rect(right - 1, top, 1, bottom - top, c(PEACH, 1))
  if (open.s) p.rect(left, bottom - 1, right - left, 1, c(PEACH, 0))
  return p
}

export function water(x: number, y: number, open: Edges, frame: number): Pix {
  const p = new Pix(TILE, TILE).rect(0, 0, 16, 16, c(SKY, 1))
  const shift = Math.floor(speck(x, y, 3) * 10) + (frame % 2) * 3
  p.rect((shift + 1) % 12, 5, 4, 1, c(SKY, 3)).rect((shift + 7) % 12, 11, 4, 1, c(SKY, 3))
  if (open.n) p.rect(0, 0, 16, 2, INK).rect(0, 2, 16, 2, c(BLUE, 2))
  if (open.s) p.rect(0, 15, 16, 1, INK)
  if (open.w) p.rect(0, 0, 1, 16, INK)
  if (open.e) p.rect(15, 0, 1, 16, INK)
  return p
}

/** The rocks the Endless Scroll runs under. */
export function cliff(x: number, y: number, face: boolean): Pix {
  const p = new Pix(TILE, TILE)
  if (!face) {
    p.rect(0, 0, 16, 16, c(SKY, 2))
    if (speck(x, y, 5) > 0.5) p.rect(4, 6, 5, 1, c(SKY, 1)).rect(9, 11, 3, 1, c(SKY, 3))
    return p
  }
  p.rect(0, 0, 16, 16, slope('y', -4, 22, [c(BLUE, 1), c(BLUE, 2), c(SKY, 0), c(SKY, 1)], 0.3))
  for (let i = 0; i < 3; i++) {
    const cx = Math.floor(speck(x, y, i) * 14)
    p.rect(cx, i * 5 + 1, 1, 5, c(BLUE, 1)).rect(cx + 1, i * 5 + 1, 1, 4, c(SKY, 1))
  }
  p.rect(0, 0, 16, 1, INK).rect(0, 1, 16, 1, PAPER)
  return p
}

/** A tree of speech bubbles: Life's seedling, grown up. 40 by 52. */
export function tree(kind: number): Pix {
  const p = new Pix(40, 52)
  const hue = kind % 5 === 4 ? ORANGE : GREEN
  const leaves: Ramp = [c(hue, 1), c(hue, 2), c(hue, 2), c(hue, 2), c(hue, 3)]
  p.rect(18, 28, 5, 22, INK)
  p.rect(16, 49, 9, 2, INK)
  const leaf = (x: number, y: number, r: number, tip: Point) => {
    const a = Math.atan2(y - tip[1], x - tip[0]) + Math.PI / 2
    const shape: Shape = (px, py) =>
      ellipse(x, y, r)(px, py) ||
      polygon([
        tip,
        [x + Math.cos(a) * r, y + Math.sin(a) * r],
        [x - Math.cos(a) * r, y - Math.sin(a) * r],
      ])(px, py)
    const ring = new Pix(40, 52).fill(shape, ball(x, y, r, r, leaves, 0.12)).outline(INK)
    p.draw(ring, 0, 0)
  }
  leaf(10, 24, 7.5, [19, 38])
  leaf(24, 15, 12.5, [21, 37])
  return p
}

export function bush(): Pix {
  const p = new Pix(18, 16)
  p.fill(ellipse(6, 10, 5), ball(6, 10, 5, 5, GREEN, 0.1)).fill(
    ellipse(12, 9, 5.5),
    ball(12, 9, 6, 6, GREEN, 0.1),
  )
  p.set(5, 9, c(RED, 2)).set(12, 6, c(RED, 2)).set(13, 11, c(RED, 2))
  return p.outline(INK)
}

/** The house from "New home": white walls, a line for a roof. 64 by 68. */
export function house(hue: Ramp, sign: 'none' | 'bed' = 'none'): Pix {
  const p = new Pix(64, 68)
  p.fill(
    polygon([
      [8, 66],
      [8, 32],
      [32, 13],
      [56, 32],
      [56, 66],
    ]),
    INK,
  )
  p.fill(
    polygon([
      [10, 65],
      [10, 33],
      [32, 15.5],
      [54, 33],
      [54, 65],
    ]),
    PAPER,
  )
  p.fill(
    both(
      polygon([
        [10, 65],
        [10, 33],
        [32, 15.5],
        [54, 33],
        [54, 65],
      ]),
      (x) => x > 47,
    ),
    c(GREY, 4),
  )
  p.fill(
    stroke(
      [
        [4, 34],
        [32, 10],
        [60, 34],
      ],
      5,
    ),
    INK,
  )
  p.fill(
    stroke(
      [
        [5, 32],
        [32, 9],
        [59, 32],
      ],
      1.6,
    ),
    c(hue, 2),
  )
  p.rect(43, 4, 7, 16, INK).rect(44, 5, 5, 11, c(hue, 2))
  p.rect(25, 44, 14, 22, INK)
    .rect(27, 46, 10, 20, c(ORANGE, 2))
    .rect(27, 46, 2, 20, c(ORANGE, 3))
    .rect(34, 55, 2, 2, INK)
  for (const x of [13, 42]) {
    p.rect(x, 40, 9, 11, INK).rect(x + 1, 41, 7, 9, c(BLUE, 2))
    p.rect(x + 1, 45, 7, 1, INK)
      .rect(x + 4, 41, 1, 9, INK)
      .set(x + 2, 42, PAPER)
      .set(x + 2, 43, PAPER)
  }
  p.fill(ellipse(32, 29, 5), INK).fill(ellipse(32, 29, 3.6), c(hue, 2))
  if (sign === 'bed') {
    p.rect(48, 53, 14, 9, INK)
      .rect(49, 54, 12, 7, PAPER)
      .rect(51, 57, 8, 3, c(BLUE, 2))
      .rect(51, 56, 2, 2, c(RED, 2))
  }
  return p
}

/** The square's statue: Life's L and full stop, solid. 40 by 52. */
export function statue(): Pix {
  const p = new Pix(40, 52)
  p.rect(2, 42, 36, 9, INK).rect(3, 43, 34, 3, c(GREY, 4)).rect(3, 46, 34, 4, c(GREY, 3))
  p.fill(
    polygon([
      [8, 9],
      [13, 5],
      [19, 5],
      [14, 9],
    ]),
    '#5c5c5c',
  )
  p.fill(
    polygon([
      [14, 9],
      [19, 5],
      [19, 32],
      [14, 36],
    ]),
    '#363636',
  )
  p.fill(
    polygon([
      [14, 36],
      [19, 32],
      [25, 32],
      [21, 36],
    ]),
    '#5c5c5c',
  )
  p.fill(
    polygon([
      [21, 36],
      [25, 32],
      [25, 38],
      [21, 42],
    ]),
    '#363636',
  )
  p.rect(8, 9, 6, 33, DARK).rect(8, 36, 13, 6, DARK)
  p.fill(
    ellipse(30, 37, 5),
    ball(30, 37, 5, 5, ['#b8170d', '#ff3c30', '#ff3c30', '#ff3c30', '#ff8a80'], 0.2),
  )
  return p
}

export function signpost(): Pix {
  const p = new Pix(16, 18)
  p.rect(7, 9, 2, 8, INK)
  p.rect(1, 1, 14, 9, INK).rect(2, 2, 12, 7, PAPER)
  p.rect(4, 4, 8, 1, INK).rect(4, 6, 5, 1, INK)
  return p
}

/** Where the Endless Scroll starts: a door in the rock with a page running out of it. 48 by 40. */
export function cave(): Pix {
  const p = new Pix(48, 40)
  p.fill(ellipse(24, 22, 21, 20), INK).rect(3, 22, 42, 18, INK)
  p.fill(ellipse(24, 24, 17, 17), '#171717').rect(7, 24, 34, 16, '#171717')
  p.fill(both(ellipse(24, 27, 12, 14), box(0, 0, 48, 40)), DARK).rect(12, 27, 24, 13, DARK)
  p.rect(16, 16, 16, 24, (_x, y) =>
    y % 6 === 0 ? c(GREY, 1) : y < 22 ? c(GREY, 2) : y < 30 ? c(GREY, 3) : PAPER,
  )
  p.rect(18, 26, 9, 1, c(BLUE, 2)).rect(18, 32, 11, 2, c(RED, 2)).rect(18, 37, 7, 1, c(GREEN, 2))
  return p
}

// ---- The Endless Scroll ----

/** Each part of the dungeon has the hue of a place on Life, gone dark. */
export type Depth = 0 | 1 | 2 | 3
const HUES: Ramp[] = [BLUE, GREEN, PURPLE, RED]
const NIGHT: Ramp[] = [
  ['#0d0f26', '#161a40', '#20265c', '#2c3580', '#3f4bb0'],
  ['#071c1a', '#0c2d28', '#114139', '#19594a', '#267d62'],
  ['#160b2b', '#231245', '#331b63', '#472686', '#6438b8'],
  ['#240a12', '#3a101a', '#541724', '#742030', '#a02c3a'],
]
export const hueOf = (depth: Depth): Ramp => HUES[depth] as Ramp
export const nightOf = (depth: Depth): Ramp => NIGHT[depth] as Ramp

/** The floor is old posts, read and scrolled past. */
export function floor(x: number, y: number, depth: Depth): Pix {
  const night = nightOf(depth)
  const p = new Pix(TILE, TILE).rect(0, 0, 16, 16, c(night, 2))
  p.rect(0, 15, 16, 1, c(night, 1)).rect(15, 0, 1, 16, c(night, 1))
  p.rect(0, 0, 15, 1, c(night, 3))
  const kind = speck(x, y, 7)
  if (kind < 0.22) {
    p.fill(ellipse(4, 5, 2), c(night, 3))
      .rect(8, 4, 5, 1, c(night, 3))
      .rect(3, 9, 9, 1, c(night, 3))
      .rect(3, 11, 6, 1, c(night, 3))
  } else if (kind < 0.32) p.rect(3, 4, 9, 7, c(night, 1)).rect(3, 4, 9, 1, c(night, 3))
  else if (kind < 0.5)
    p.rect(3 + Math.floor(kind * 12), 7, 2, 1, c(night, 3)).rect(10, 11, 1, 1, c(night, 1))
  return p
}

export function wallTop(x: number, y: number, open: Edges, depth: Depth): Pix {
  const night = nightOf(depth)
  const p = new Pix(TILE, TILE).rect(0, 0, 16, 16, c(night, 0))
  if (speck(x, y, 2) > 0.8) p.set(5, 6, c(night, 1)).set(11, 10, c(night, 1))
  if (open.n) p.rect(0, 0, 16, 1, c(night, 4))
  if (open.w) p.rect(0, 0, 1, 16, c(night, 3))
  if (open.e) p.rect(15, 0, 1, 16, c(night, 3))
  return p
}

/** Walls are made of screens. Some are still on. */
export function wallFace(x: number, y: number, depth: Depth): Pix {
  const night = nightOf(depth)
  const hue = hueOf(depth)
  const p = new Pix(TILE, TILE).rect(
    0,
    0,
    16,
    16,
    slope('y', -2, 20, [c(night, 1), c(night, 2), c(night, 3), c(night, 4)], 0.4),
  )
  p.rect(0, 0, 16, 1, c(hue, 2)).rect(0, 14, 16, 2, c(night, 0))
  p.rect(2, 3, 12, 9, c(night, 0))
  const kind = speck(x, y, 11)
  if (kind < 0.3) {
    p.rect(3, 4, 10, 7, c(hue, 1))
      .rect(3, 4, 10, 1, c(hue, 2))
      .rect(4, 6, 6, 1, c(hue, 3))
      .rect(4, 8, 8, 1, c(hue, 3))
  } else if (kind < 0.45) {
    p.rect(3, 4, 10, 7, c(hue, 0))
    p.fill(
      polygon([
        [7, 5],
        [7, 10],
        [11, 7.5],
      ]),
      c(hue, 3),
    )
  } else p.rect(3, 4, 10, 7, c(night, 1)).set(4, 5, c(night, 3)).set(5, 5, c(night, 3))
  return p
}

export function torch(depth: Depth, frame: number): Pix {
  const p = new Pix(12, 18)
  const hue = depth === 3 ? RED : ORANGE
  p.rect(5, 9, 2, 8, c(GREY, 3)).rect(3, 8, 6, 2, c(GREY, 4))
  const h = [7, 8, 6, 8][frame % 4] as number
  p.fill(ellipse(6, 8 - h / 2, 2.8, h / 2 + 0.6), c(hue, 2)).fill(
    ellipse(6, 9 - h / 2, 1.6, h / 3),
    c(ORANGE, 4),
  )
  return p
}

export function chest(open: boolean): Pix {
  const p = new Pix(18, 17)
  if (open) {
    p.rect(1, 1, 16, 6, c(WOOD, 1)).rect(2, 2, 14, 4, INK)
    p.rect(1, 8, 16, 8, slope('y', 7, 17, WOOD)).rect(2, 7, 14, 2, INK)
  } else {
    p.rect(1, 3, 16, 13, slope('y', 1, 17, WOOD)).rect(1, 8, 16, 1, INK)
    p.rect(7, 6, 4, 5, c(ORANGE, 3)).rect(8, 8, 2, 2, INK)
  }
  for (const x of [1, 15]) p.rect(x, open ? 8 : 3, 2, open ? 8 : 13, c(ORANGE, 2))
  return p.outline(DARK)
}

export function campfire(frame: number): Pix {
  const p = new Pix(24, 24)
  p.fill(
    stroke(
      [
        [4, 21],
        [20, 17],
      ],
      3,
    ),
    c(WOOD, 2),
  ).fill(
    stroke(
      [
        [4, 17],
        [20, 21],
      ],
      3,
    ),
    c(WOOD, 3),
  )
  const lean = [0, 1, 0, -1][frame % 4] as number
  p.fill(
    polygon([
      [5, 18],
      [8 + lean, 8],
      [11, 11],
      [13 + lean, 2],
      [16, 10],
      [18 + lean, 8],
      [19, 18],
    ]),
    c(RED, 2),
  )
  p.fill(
    polygon([
      [8, 18],
      [11 + lean, 9],
      [14 + lean, 12],
      [16, 18],
    ]),
    c(ORANGE, 2),
  )
  p.fill(ellipse(12, 16, 2.5, 3.5), c(ORANGE, 4))
  return p.outline(DARK)
}

/** The way on: a square of light in the hue of what's next. */
export function stairs(depth: Depth): Pix {
  const hue = hueOf(depth)
  const p = new Pix(TILE, TILE).rect(0, 0, 16, 16, DARK)
  for (let i = 0; i < 4; i++) p.rect(1 + i, 1 + i * 4, 14 - i * 2, 3, c(hue, 3 - i))
  return p
}

/** Behind a fight, 256 by 136: a hall of screens running back into the dark. */
export function hall(depth: Depth): Pix {
  const night = nightOf(depth)
  const hue = hueOf(depth)
  const p = new Pix(256, 144)
  p.rect(
    0,
    0,
    256,
    84,
    slope('y', 0, 96, [c(night, 2), c(night, 1), c(night, 1), c(night, 0), c(night, 0)]),
  )
  // Far wall of screens, dimmer towards the edges
  for (let row = 0; row < 3; row++)
    for (let col = 0; col < 9; col++) {
      const x = 6 + col * 28 + (row % 2) * 6
      const y = 10 + row * 22
      const on = speck(col, row, 31 + depth)
      p.rect(x, y, 23, 17, c(night, 0)).rect(x + 1, y + 1, 21, 15, c(night, on < 0.4 ? 2 : 1))
      if (on < 0.4) {
        p.rect(x + 1, y + 1, 21, 1, c(hue, 1))
        if (on < 0.14)
          p.fill(
            polygon([
              [x + 9, y + 5],
              [x + 9, y + 12],
              [x + 15, y + 8.5],
            ]),
            c(hue, 1),
          )
        else
          p.fill(ellipse(x + 6, y + 6, 2.5), c(hue, 1))
            .rect(x + 11, y + 5, 8, 1, c(night, 4))
            .rect(x + 4, y + 11, 13, 1, c(night, 4))
      }
    }
  // Pillars
  for (const x of [0, 76, 166, 242]) {
    p.rect(
      x,
      0,
      14,
      86,
      slope('x', x, x + 14, [c(night, 0), c(night, 1), c(night, 3), c(night, 4), c(night, 2)], 0.4),
    )
    p.rect(x - 2, 78, 18, 8, c(night, 3)).rect(x - 2, 78, 18, 1, c(hue, 2))
  }
  // The floor: a page in perspective
  p.fill(box(0, 84, 256, 60), (x, y) => {
    const depthOf = 60 / (y - 78)
    const across = (x - 128) * depthOf
    const line = Math.abs(((across / 34) % 1) + (across < 0 ? 1 : 0)) < 0.05 * depthOf + 0.02
    const back = Math.floor(depthOf * 5) % 2 === 0
    if (line) return c(night, 4)
    return shade([c(night, 1), c(night, 2), c(night, 3)], (y - 84) / 74 + (back ? 0.08 : 0), x, y)
  })
  p.rect(0, 84, 256, 1, c(hue, 2))
  return p
}

// ---- The title ----

/** Letters of the wordmark, from Life's own drawing (Karla, SIL Open Font License 1.1). */
const WORDMARK: [number, string][] = [
  [0, 'M421.9 -1298V-206.2H956V0H185.9V-1298Z'],
  [
    928,
    'M324.1 -1147.9Q255.2 -1147.9 216.7 -1184.6Q178.2 -1221.4 178.2 -1285.9Q178.2 -1348.9 216.7 -1386.4Q255.2 -1423.9 324.1 -1423.9Q391.5 -1423.9 430.8 -1386.5Q470.1 -1349.1 470.1 -1285.9Q470.1 -1221.4 430.8 -1184.6Q391.5 -1147.9 324.1 -1147.9ZM206.1 0V-974.1H442.1V0Z',
  ],
  [
    1524,
    'M241.8 0V-1087.9Q241.8 -1193.1 282.9 -1259.3Q324.1 -1325.4 391.7 -1356.6Q459.3 -1387.8 538.2 -1387.8Q586.5 -1387.8 638.5 -1381Q690.5 -1374.3 739.9 -1364.2L693.8 -1182.2Q668.6 -1190.8 642.1 -1196.3Q615.5 -1201.8 590 -1201.8Q561.9 -1201.8 536.7 -1191.3Q511.5 -1180.7 495.9 -1154.8Q480.2 -1128.9 480.2 -1084V0ZM98 -813.9V-970.1H658.2V-813.9Z',
  ],
  [
    2199,
    'M548.1 27.9Q424.1 27.9 321 -35.8Q217.9 -99.6 156.1 -215.5Q94.2 -331.4 94.2 -486.2Q94.2 -646.2 155.6 -760.9Q216.9 -875.6 320 -936.8Q423.1 -998 548.1 -998Q664.5 -998 748.8 -951.4Q833.1 -904.7 884.7 -825.3Q936.4 -745.9 954.4 -646Q972.4 -546.2 956.1 -439.8H282.1V-568H789.2L743.2 -538Q746.2 -585.3 738.6 -633.1Q731.1 -680.9 710 -721.1Q688.9 -761.3 650.4 -785.7Q611.9 -810.1 552.1 -810.1Q480.1 -810.1 430 -774.1Q380 -738 354.1 -676.2Q328.2 -614.3 328.2 -536V-441.8Q328.2 -359.9 352.6 -297Q377 -234 425.6 -198Q474.2 -162 548.1 -162Q617.2 -162 664.1 -193.9Q710.9 -225.7 723.9 -289.8H962Q947 -196.3 891.3 -124.6Q835.6 -52.9 748 -12.5Q660.4 27.9 548.1 27.9Z',
  ],
]

/** "Life" and its full stop, `cap` pixels tall. */
export function wordmark(cap: number, letters: string): Pix {
  const k = cap / 1298
  const p = new Pix(Math.ceil(3210 * k) + 2, Math.ceil(1452 * k) + 2)
  const base = 1424 * k + 1
  for (const [x, d] of WORDMARK)
    for (const [i, outline] of trace(d, k, (x - 186) * k + 1, base).entries()) {
      // The f's crossbar is a second piece that overlaps the first, so just draw both.
      p.fill(polygon(outline), i >= 0 ? letters : letters)
    }
  p.fill(ellipse(3037 * k + 1, base - 154 * k, 162 * k), c(RED, 2))
  return p
}

/** The title's landscape, 256 by 224: Life's pale grounds, the town, and the way down. */
export function dawn(): Pix {
  const p = new Pix(256, 224)
  p.rect(0, 0, 256, 224, slope('y', 150, 0, [c(SKY, 4), c(SKY, 3), c(SKY, 3), c(SKY, 2)], 1))
  p.fill(ellipse(204, 118, 25), c(ORANGE, 2))
  const cloud = (x: number, y: number, s: number) => {
    p.fill(ellipse(x, y, 13 * s, 5 * s), PAPER).fill(
      ellipse(x + 9 * s, y - 3 * s, 8 * s, 6 * s),
      PAPER,
    )
  }
  cloud(30, 108, 1)
  cloud(232, 92, 0.8)
  const hill = (cx: number, top: number, rx: number, ry: number, colour: string) =>
    p.fill(ellipse(cx, top + ry, rx, ry), colour)
  hill(60, 132, 120, 60, c(MINT, 0))
  hill(214, 138, 110, 60, c(MINT, 1))
  p.fill(box(0, 172, 256, 52), c(MINT, 2))
  hill(128, 160, 210, 40, c(MINT, 2))
  // The path up to the cave
  p.fill(
    polygon([
      [96, 224],
      [150, 224],
      [140, 180],
      [132, 176],
    ]),
    c(PEACH, 2),
  )
  return p
}
