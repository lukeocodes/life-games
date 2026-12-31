import type { Box } from '../../games/far-afield/src/art/box.ts'
import type { Mark } from '../../games/far-afield/src/art/pen.ts'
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

const ENTITIES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }
const escaped = (text: string) => text.replace(/[&<>"]/g, (letter) => ENTITIES[letter] ?? '')

const short = (n: number) => Math.round(n * 100) / 100
/** Two places are plenty. It only touches numbers with more, so no two run together. */
const tidy = (d: string) =>
  d.replace(/-?\d+(?:\.\d+)?e-\d+|-?\d*\.\d{3,}/g, (n) => String(short(Number(n))))

/** Some editors don't read `#rrggbbaa`, so how clear it is goes on its own. */
const paintOf = (what: 'fill' | 'stroke', colour: string) => {
  const clear = colour.length === 9 ? Number.parseInt(colour.slice(7), 16) / 255 : 1
  return `${what}="${colour.slice(0, 7)}"${clear < 1 ? ` ${what}-opacity="${short(clear)}"` : ''}`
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
  let clips = 0
  const clip = (d: string, inside: string) => {
    const name = `${escaped(id)}-${++clips}`
    return `<clipPath id="${name}"><path d="${d}"/></clipPath><g clip-path="url(#${name})">${inside}</g>`
  }
  const write = (list: Mark[]): string =>
    list
      .map((mark) => {
        if ('body' in mark) {
          const d = tidy(mark.body.join(''))
          const lit = `<path ${paintOf('fill', mark.fill)} d="${d}"/>`
          const move = `transform="translate(${short(mark.dx)} ${short(mark.dy)})"`
          return clip(
            d,
            `<path ${paintOf('fill', mark.shade)} d="${d}"/><g ${move}>${lit}${write(mark.inner ?? [])}</g>${write(mark.over ?? [])}`,
          )
        }
        if ('clip' in mark) return clip(tidy(mark.clip.join('')), write(mark.marks))
        if ('move' in mark)
          return `<g transform="matrix(${mark.move.map((n) => Math.round(n * 1e4) / 1e4).join(' ')})">${write(mark.marks)}</g>`
        if ('text' in mark)
          return `<text x="${short(mark.x)}" y="${short(mark.y)}" ${paintOf('fill', mark.fill)} font-family="ui-serif, Georgia, serif" font-size="${mark.size}" font-weight="800" text-anchor="middle">${escaped(mark.text)}</text>`
        const faint = mark.alpha === undefined ? '' : ` opacity="${short(mark.alpha)}"`
        return 'fill' in mark
          ? `<path ${paintOf('fill', mark.fill)}${faint} d="${tidy(mark.d)}"/>`
          : `<path fill="none" ${paintOf('stroke', mark.stroke)} stroke-width="${short(mark.width)}"${faint} d="${tidy(mark.d)}"/>`
      })
      .join('\n')
  const [left, top, right, bottom] = frameOf(box)
  const [wide, high] = [right - left, bottom - top]
  const label = title ? ` role="img" aria-label="${escaped(title)}"` : ''
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${left} ${top} ${wide} ${high}" width="${wide}" height="${high}" stroke-linecap="round" stroke-linejoin="round"${label}>
${title ? `<title>${escaped(title)}</title>\n` : ''}${about ? `<desc>${escaped(about)}</desc>\n` : ''}${background ? `<rect x="${left}" y="${top}" width="${wide}" height="${high}" ${paintOf('fill', background)}/>\n` : ''}${write(marks)}
</svg>
`
}
