import type { Mark } from './pen.ts'

/** Left, top, right and bottom */
export type Box = [number, number, number, number]

/** How many numbers each step of a path takes */
const TAKES: Record<string, number> = { m: 2, l: 2, t: 2, h: 1, v: 1, c: 6, q: 4, a: 7, z: 0 }

/** The box round a drawing. It's worked out from the numbers, so the server gets the same answer. */
export function boxOf(marks: Mark[]): Box {
  const box: Box = [Infinity, Infinity, -Infinity, -Infinity]
  const add = (x: number, y: number, edge: number) => {
    box[0] = Math.min(box[0], x - edge)
    box[1] = Math.min(box[1], y - edge)
    box[2] = Math.max(box[2], x + edge)
    box[3] = Math.max(box[3], y + edge)
  }
  for (const mark of marks) {
    if ('move' in mark) {
      const [a, b, c, d, e, f] = mark.move
      const [left, top, right, bottom] = boxOf(mark.marks)
      for (const x of [left, right])
        for (const y of [top, bottom]) add(a * x + c * y + e, b * x + d * y + f, 0)
    } else if ('clip' in mark) for (const d of mark.clip) trace(d, (x, y) => add(x, y, 0))
    else if ('body' in mark) for (const d of mark.body) trace(d, (x, y) => add(x, y, 0))
    else if ('d' in mark) trace(mark.d, (x, y) => add(x, y, 'stroke' in mark ? mark.width / 2 : 0))
  }
  return box
}

function trace(d: string, add: (x: number, y: number) => void) {
  let [x, y] = [0, 0]
  let start = [0, 0]
  for (const [, letter = '', text = ''] of d.matchAll(/([a-z])([^a-z]*)/gi)) {
    const kind = letter.toLowerCase()
    const near = kind === letter
    const all = (text.match(/-?(?:\d*\.\d+|\d+)(?:e-?\d+)?/g) ?? []).map(Number)
    const takes = TAKES[kind] ?? 0
    if (!takes) {
      ;[x, y] = start as [number, number]
      continue
    }
    for (let i = 0; i + takes <= all.length; i += takes) {
      const step = all.slice(i, i + takes)
      const from = [x, y] as const
      const last = step.slice(-2) as [number, number]
      if (kind === 'h') x = near ? x + last[0] : last[0]
      else if (kind === 'v') y = near ? y + last[0] : last[0]
      else [x, y] = near ? [x + last[0], y + last[1]] : last
      if (kind === 'm' && i === 0) start = [x, y]
      add(x, y)
      if (kind === 'a') {
        // Only circles and ovals are drawn with arcs, half at a time
        const [middle, ry] = [(from[0] + x) / 2, step[1] ?? 0]
        add(middle, y - ry)
        add(middle, y + ry)
      }
      if (kind === 'c' || kind === 'q')
        for (let j = 0; j < takes - 2; j += 2) {
          // Halfway to a handle is about as far as a curve goes
          const hx = (near ? from[0] : 0) + (step[j] ?? 0)
          const hy = (near ? from[1] : 0) + (step[j + 1] ?? 0)
          add((hx + (from[0] + x) / 2) / 2, (hy + (from[1] + y) / 2) / 2)
        }
    }
  }
}
