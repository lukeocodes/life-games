import { fill, line, type Mark } from './pen.ts'

/** The pieces that buildings are put together from. Everything stands on 0. */

export const INK = '#2c211c'
export const GLASS = '#5d8f9b'
export const CREAM = '#fbf0d4'

export const box = (
  x: number,
  y: number,
  w: number,
  h: number,
  colour: string,
  round = 0,
  alpha?: number,
): Mark => {
  const r = Math.min(round, w / 2, h / 2)
  const d = r
    ? `M${x + r} ${y}h${w - 2 * r}q${r} 0 ${r} ${r}v${h - 2 * r}q0 ${r} ${-r} ${r}h${2 * r - w}q${-r} 0 ${-r} ${-r}v${2 * r - h}q0 ${-r} ${r} ${-r}z`
    : `M${x} ${y}h${w}v${h}h${-w}z`
  return { fill: colour, d, ...(alpha === undefined ? {} : { alpha }) }
}
export const oval = (x: number, y: number, rx: number, ry: number, colour: string) =>
  fill(`M${x - rx} ${y}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0z`, colour)
export const put = (marks: Mark[], x: number, y: number, k = 1): Mark => ({
  move: [k, 0, 0, k, x, y],
  marks,
})
export const text = (words: string, x: number, y: number, size: number, colour = CREAM): Mark => ({
  text: words,
  x,
  y,
  size,
  fill: colour,
})

/** A striped awning with a scalloped edge */
export function awning(
  x: number,
  y: number,
  w: number,
  deep: number,
  a: string,
  b: string,
): Mark[] {
  const n = Math.round(w / 26)
  const s = w / n
  return [
    box(x, y + deep + 4, w, 12, '#000000', 0, 0.16),
    ...Array.from({ length: n }, (_, i) =>
      fill(
        `M${x + i * s + 6 - (i / n) * 12} ${y}H${x + i * s + s + 6 - ((i + 1) / n) * 12}L${x + i * s + s} ${y + deep}a${s / 2} 9 0 0 1 ${-s} 0Z`,
        i % 2 ? b : a,
      ),
    ),
  ]
}
export const shine = (x: number, y: number, w: number, h: number): Mark[] =>
  [
    [0.12, 0.16],
    [0.36, 0.05],
  ].map(([from = 0, wide = 0]) => ({
    fill: '#ffffff',
    alpha: 0.2,
    d: `M${x + w * from} ${y}h${w * wide}l${-w * 0.12} ${h}h${-w * wide}z`,
  }))
export const pane = (
  x: number,
  y: number,
  w: number,
  h: number,
  frame: string,
  goods: Mark[] = [],
) => [
  box(x - 6, y - 6, w + 12, h + 12, frame, 3),
  box(x, y, w, h, GLASS),
  ...goods,
  ...shine(x, y, w, h),
]
export const door = (x: number, h: number, w: number, colour: string, open = false): Mark[] => [
  box(x - 7, -h - 7, w + 14, h + 7, colour, 3),
  ...(open
    ? [
        box(x, -h, w, h, '#6b4229'),
        fill(`M${x + w} 0V${-h}l-16 8V-6z`, colour),
        oval(x + w / 2 - 6, -h + 26, 9, 9, '#f3c66b'),
      ]
    : [
        box(x, -h, w, h, colour),
        box(x + 8, -h + 10, w - 16, h * 0.42, GLASS, 2),
        oval(x + w - 10, -h * 0.42, 4, 4, '#f3c66b'),
      ]),
  box(x - 10, -5, w + 20, 9, '#b9a58c', 2),
]
export const small = (x: number, y: number, frame: string): Mark[] => [
  box(x - 5, y - 5, 54, 58, frame, 2),
  box(x, y, 44, 48, GLASS),
  box(x + 20, y, 4, 48, frame),
  box(x - 9, y + 50, 62, 8, frame, 2),
]

/** What a town's buildings have in common, whatever they're for */
export type Local = {
  /** What its roofs are made of, lit and in shadow */
  roof: [string, string]
  /** The walls of the player's own home, lit and in shadow */
  home?: [string, string]
  /** What's seen on its walls */
  wall?: (w: number, h: number, seed: number) => Mark[]
  /** What stands on its roofs: chimneys, a water tank or battlements */
  top?: (w: number, h: number, deep: number) => Mark[]
}

export type Built = {
  /** How things are built in this town */
  local?: Local | undefined
  w: number
  h: number
  wall: string
  shade: string
  roof?: 'flat'
  rc?: string
  rs?: string
  rd?: number
  sign?: { words: string; w: number; y: number; back: string; ink?: string }
  front: Mark[]
}

/** A roof seen from above, a front wall, and whatever goes on it */
export function building({
  local,
  w,
  h,
  wall,
  shade,
  roof,
  rc: ownRoof = '#b9b3a8',
  rs: ownSeams = '#9c958b',
  rd = 74,
  sign,
  front,
}: Built): Mark[] {
  const [rc, rs] = (roof !== 'flat' && local?.roof) || [ownRoof, ownSeams]
  const top: Mark[] =
    roof === 'flat'
      ? [
          fill(`M-6 ${-h}H${w + 6}V${-h - rd}H-6Z`, shade),
          fill(`M8 ${-h - 4}H${w - 8}V${-h - rd + 10}H8Z`, rc),
          box(-8, -h - 4, w + 16, 16, wall, 2),
          box(-8, -h + 10, w + 16, 5, shade),
        ]
      : [
          fill(`M-12 ${-h + 8}H${w + 12}L${w - 2} ${-h - rd}H2Z`, rc),
          ...Array.from({ length: Math.floor(w / 22) - 1 }, (_, i) => {
            const along = (i + 1) / (w / 22)
            return line(
              `M${-12 + along * (w + 24)} ${-h + 6}L${2 + along * (w - 4)} ${-h - rd + 3}`,
              rs,
              3,
            )
          }),
          fill(`M-12 ${-h + 8}H${w + 12}v9H-12z`, rs),
        ]
  const board: Mark[] = sign
    ? [
        box((w - sign.w) / 2, -sign.y - 6, sign.w, 46, '#000000', 4, 0.18),
        box((w - sign.w) / 2, -sign.y - 12, sign.w, 46, sign.back, 4),
        text(sign.words, w / 2, -sign.y + 21, 28, sign.ink),
      ]
    : []
  return [
    fill(`M0 0V${-h}H${w}V0Z`, wall),
    ...(local?.wall?.(w, h, w) ?? []),
    fill(`M${w} 0V${-h}h${-w * 0.09}V0Z`, shade),
    box(0, -16, w, 16, shade),
    box(0, -h + 14, w, 12, '#000000', 0, 0.13),
    ...top,
    ...(local?.top?.(w, h, rd) ?? []),
    ...board,
    ...front,
  ]
}
