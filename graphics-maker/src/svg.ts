import type { Box } from '../../games/far-afield/src/art/box.ts'
import { escaped, paintOf, writeMarks } from '../../games/far-afield/src/art/svg.ts'
import type { Drawn } from './recipe.ts'

export type SvgOptions = {
  /** Read out by screen readers, and shown when you point at it */
  title?: string
  /** Anything else worth keeping in the file */
  about?: string
  /** Starts every id, so that two drawings can go in one page */
  id?: string
  /** A colour behind it. It's see-through otherwise */
  background?: string
}

/** The box to show, with a little room round it */
export function frameOf([left, top, right, bottom]: Box): Box {
  const room = Math.max(right - left, bottom - top) * 0.04
  return [
    Math.floor(left - room),
    Math.floor(top - room),
    Math.ceil(right + room),
    Math.ceil(bottom + room),
  ]
}

/** A drawing as an SVG file. It only uses paths, groups and clips, so any editor can open it. */
export function toSvg(
  { marks, box }: Drawn,
  { title, about, id = 'art', background }: SvgOptions = {},
): string {
  const [left, top, right, bottom] = frameOf(box)
  const [wide, high] = [right - left, bottom - top]
  const label = title ? ` role="img" aria-label="${escaped(title)}"` : ''
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${left} ${top} ${wide} ${high}" width="${wide}" height="${high}" stroke-linecap="round" stroke-linejoin="round"${label}>
${title ? `<title>${escaped(title)}</title>\n` : ''}${about ? `<desc>${escaped(about)}</desc>\n` : ''}${background ? `<rect x="${left}" y="${top}" width="${wide}" height="${high}" ${paintOf('fill', background)}/>\n` : ''}${writeMarks(marks, id)}
</svg>
`
}
