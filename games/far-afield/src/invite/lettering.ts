import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { create, type Font } from 'fontkit'

/**
 * National Park as shapes, because what turns an invite's picture into a PNG can't read the font's
 * weights. The build makes it, and the server only needs the result.
 */
export type Lettering = {
  /** How far along each letter goes, and its outline, in a font that's 1,000 high */
  letters: Record<string, [wide: number, outline: string]>
  /** How much nearer or further apart two letters are than their widths say */
  pairs: Record<string, number>
}
export type Weight = 650 | 800
export type Letterings = Record<Weight, Lettering>

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789 -’'

function letteringOf(font: Font): Lettering {
  const k = 1000 / font.unitsPerEm
  const wide = (text: string) => font.layout(text).advanceWidth * k
  const letters: Lettering['letters'] = {}
  const pairs: Lettering['pairs'] = {}
  for (const letter of LETTERS) {
    const [glyph] = font.layout(letter).glyphs
    if (!glyph) throw new Error(`The font has no ${letter}`)
    letters[letter] = [wide(letter), glyph.path.scale(k, -k).toSVG()]
  }
  for (const a of LETTERS)
    for (const b of LETTERS) {
      const nearer = Math.round(wide(a + b) - wide(a) - wide(b))
      if (nearer) pairs[a + b] = nearer
    }
  return { letters, pairs }
}

export function readLetterings(): Letterings {
  const file = createRequire(import.meta.url).resolve(
    '@fontsource-variable/national-park/files/national-park-latin-wght-normal.woff2',
  )
  const font = create(readFileSync(file)) as Font
  const at = (wght: Weight) => letteringOf(font.getVariation({ wght }))
  return { 650: at(650), 800: at(800) }
}
