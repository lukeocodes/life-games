/** A small pixel typeface: capitals 7 pixels tall, small letters 5, tails 2 below the line. */

const GLYPHS: Record<string, string> = {
  A: '.##./#..#/#..#/####/#..#/#..#/#..#',
  B: '###./#..#/#..#/###./#..#/#..#/###.',
  C: '.###/#.../#.../#.../#.../#.../.###',
  D: '###./#..#/#..#/#..#/#..#/#..#/###.',
  E: '####/#.../#.../###./#.../#.../####',
  F: '####/#.../#.../###./#.../#.../#...',
  G: '.###./#..../#..../#.##./#...#/#...#/.###.',
  H: '#..#/#..#/#..#/####/#..#/#..#/#..#',
  I: '#/#/#/#/#/#/#',
  J: '..#/..#/..#/..#/..#/#.#/.#.',
  K: '#..#/#..#/#.#./##../#.#./#..#/#..#',
  L: '#.../#.../#.../#.../#.../#.../####',
  M: '#...#/##.##/#.#.#/#.#.#/#...#/#...#/#...#',
  N: '#...#/##..#/##..#/#.#.#/#..##/#..##/#...#',
  O: '.###./#...#/#...#/#...#/#...#/#...#/.###.',
  P: '###./#..#/#..#/###./#.../#.../#...',
  Q: '.###./#...#/#...#/#...#/#.#.#/#..#./.##.#',
  R: '###./#..#/#..#/###./#.#./#..#/#..#',
  S: '.###/#.../#.../.##./...#/...#/###.',
  T: '#####/..#../..#../..#../..#../..#../..#..',
  U: '#..#/#..#/#..#/#..#/#..#/#..#/.##.',
  V: '#...#/#...#/#...#/#...#/.#.#./.#.#./..#..',
  W: '#...#/#...#/#...#/#.#.#/#.#.#/#.#.#/.#.#.',
  X: '#...#/#...#/.#.#./..#../.#.#./#...#/#...#',
  Y: '#...#/#...#/.#.#./..#../..#../..#../..#..',
  Z: '####/...#/..#./.#../#.../#.../####',
  a: '//.##./...#/.###/#..#/.###',
  b: '#.../#.../###./#..#/#..#/#..#/###.',
  c: '//.##/#../#../#../.##',
  d: '...#/...#/.###/#..#/#..#/#..#/.###',
  e: '//.##./#..#/####/#.../.###',
  f: '.##/#../###/#../#../#../#..',
  g: '//.###/#..#/#..#/#..#/.###/...#/.##.',
  h: '#.../#.../###./#..#/#..#/#..#/#..#',
  i: '#//#/#/#/#/#',
  j: '.#//.#/.#/.#/.#/.#/.#/#.',
  k: '#../#../#.#/#.#/##./#.#/#.#',
  l: '#./#./#./#./#./#./.#',
  m: '//####./#.#.#/#.#.#/#.#.#/#.#.#',
  n: '//###./#..#/#..#/#..#/#..#',
  o: '//.##./#..#/#..#/#..#/.##.',
  p: '//###./#..#/#..#/#..#/###./#.../#...',
  q: '//.###/#..#/#..#/#..#/.###/...#/...#',
  r: '//#.#/##./#../#../#..',
  s: '//.##/#../.#./..#/##.',
  t: '.#./.#./###/.#./.#./.#./..#',
  u: '//#..#/#..#/#..#/#..#/.###',
  v: '//#...#/#...#/.#.#./.#.#./..#..',
  w: '//#...#/#.#.#/#.#.#/#.#.#/.#.#.',
  x: '//#..#/#..#/.##./#..#/#..#',
  y: '//#..#/#..#/#..#/#..#/.###/...#/.##.',
  z: '//####/...#/.##./#.../####',
  0: '.##./#..#/#.##/#..#/##.#/#..#/.##.',
  1: '.#/##/.#/.#/.#/.#/.#',
  2: '.##./#..#/...#/..#./.#../#.../####',
  3: '###./...#/...#/.##./...#/...#/###.',
  4: '..#./.##./#.#./#.#./####/..#./..#.',
  5: '####/#.../###./...#/...#/#..#/.##.',
  6: '.##./#.../#.../###./#..#/#..#/.##.',
  7: '####/...#/...#/..#./..#./.#../.#..',
  8: '.##./#..#/#..#/.##./#..#/#..#/.##.',
  9: '.##./#..#/#..#/.###/...#/...#/.##.',
  '.': '//////#',
  ',': '//////.#/#.',
  ':': '///#///#',
  ';': '//.#////.#/#.',
  '!': '#/#/#/#/#//#',
  '?': '.##./#..#/...#/..#./.#..//.#..',
  "'": '#/#',
  '"': '#.#/#.#',
  '-': '///###',
  '+': '//..#../..#../#####/..#../..#..',
  '/': '...#/...#/..#./..#./.#../#.../#...',
  '(': '.#/#./#./#./#./#./.#',
  ')': '#./.#/.#/.#/.#/.#/#.',
  '%': '##..#/##.#./...#./..#../.#.../.#.##/#..##',
  '&': '.##../#..#./#.#../.#.../#.#.#/#..#./.##.#',
  '@': '.####./#....#/#.##.#/#.##.#/#.###./#...../.####.',
  _: '///////####',
  '=': '///####//####',
  '*': '/#.#/.#./#.#',
  // Arrows and marks used in menus
  '>': '/#../##./###/##./#..',
  '^': '//..#../.###./#####',
  '|': '//#####/.###./..#..',
  '~': '/..#.../.##.../######/.##.../..#...',
}
const UNKNOWN = '####/#..#/#..#/#..#/#..#/#..#/####'

type Glyph = { width: number; dots: [number, number][] }
const drawn = new Map<string, Glyph>()

function glyph(letter: string): Glyph {
  let found = drawn.get(letter)
  if (!found) {
    // Names come from Life in any alphabet: drop the accent, then fall back to a box.
    const plain = letter.normalize('NFD')[0] ?? letter
    const rows = (GLYPHS[letter] ?? GLYPHS[plain] ?? UNKNOWN).split('/')
    const dots: [number, number][] = []
    rows.forEach((row, y) => {
      ;[...row].forEach((dot, x) => {
        if (dot === '#') dots.push([x, y])
      })
    })
    found = { width: Math.max(...rows.map((row) => row.length)), dots }
    drawn.set(letter, found)
  }
  return found
}

const SPACE = 3
const tidy = (text: string) =>
  text
    .replaceAll('\u2019', "'")
    .replaceAll('\u2018', "'")
    .replaceAll(/[\u201c\u201d]/g, '"')
    .replaceAll('\u2026', '...')

export const LINE_HEIGHT = 12

export function measure(text: string, bold = false): number {
  let width = 0
  for (const letter of tidy(text))
    width += (letter === ' ' ? SPACE : glyph(letter).width + (bold ? 1 : 0)) + 1
  return Math.max(0, width - 1)
}

export type TextStyle = { colour: string; size?: number; bold?: boolean }

export function drawText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  { colour, size = 1, bold = false }: TextStyle,
): void {
  ctx.fillStyle = colour
  let at = Math.round(x)
  for (const letter of tidy(text)) {
    if (letter === ' ') {
      at += (SPACE + 1) * size
      continue
    }
    const { width, dots } = glyph(letter)
    for (const [dx, dy] of dots)
      ctx.fillRect(at + dx * size, Math.round(y) + dy * size, size + (bold ? size : 0), size)
    at += (width + 1 + (bold ? 1 : 0)) * size
  }
}

/** Break text into lines no wider than `width`. */
export function wrap(text: string, width: number, bold = false): string[] {
  const lines: string[] = []
  for (const paragraph of text.split('\n')) {
    let line = ''
    for (const word of paragraph.split(' ')) {
      const longer = line ? `${line} ${word}` : word
      if (line && measure(longer, bold) > width) {
        lines.push(line)
        line = word
      } else line = longer
    }
    lines.push(line)
  }
  return lines
}

/** Whether these letters are all in the font. Names on Life can be in any alphabet. */
export const canWrite = (text: string) =>
  [...tidy(text)].every(
    (letter) => letter === ' ' || GLYPHS[letter] || GLYPHS[letter.normalize('NFD')[0] ?? letter],
  )

/** Cut text to fit, for names. */
export function clip(text: string, width: number, bold = false): string {
  if (measure(text, bold) <= width) return text
  let short = [...text]
  while (short.length > 1 && measure(`${short.join('')}...`, bold) > width)
    short = short.slice(0, -1)
  return `${short.join('')}...`
}
