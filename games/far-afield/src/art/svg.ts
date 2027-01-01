import type { Mark } from './pen.ts'

const ENTITIES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }
export const escaped = (text: string) => text.replace(/[&<>"]/g, (letter) => ENTITIES[letter] ?? '')

const short = (n: number) => Math.round(n * 100) / 100
/** Two places are plenty. It only touches numbers with more, so no two run together. */
const tidy = (d: string) =>
  d.replace(/-?\d+(?:\.\d+)?e-\d+|-?\d*\.\d{3,}/g, (n) => String(short(Number(n))))

/** Some editors don't read `#rrggbbaa`, so how clear it is goes on its own. */
export const paintOf = (what: 'fill' | 'stroke', colour: string) => {
  const clear = colour.length === 9 ? Number.parseInt(colour.slice(7), 16) / 255 : 1
  return `${what}="${colour.slice(0, 7)}"${clear < 1 ? ` ${what}-opacity="${short(clear)}"` : ''}`
}

/**
 * What goes inside an SVG file to show a drawing whose colours are written out. It only uses paths,
 * groups and clips, so anything can open it. Every id starts with `id`, so that several can share a file.
 */
export function writeMarks(marks: Mark[], id: string): string {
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
  return write(marks)
}

/** The same drawing, with each colour changed by this */
export const recoloured = (marks: Mark[], colour: (name: string) => string): Mark[] =>
  marks.map((mark) => ({
    ...mark,
    ...('fill' in mark ? { fill: colour(mark.fill) } : {}),
    ...('stroke' in mark ? { stroke: colour(mark.stroke) } : {}),
    ...('shade' in mark ? { shade: colour(mark.shade) } : {}),
    ...('marks' in mark ? { marks: recoloured(mark.marks, colour) } : {}),
    ...('inner' in mark && mark.inner ? { inner: recoloured(mark.inner, colour) } : {}),
    ...('over' in mark && mark.over ? { over: recoloured(mark.over, colour) } : {}),
  }))
