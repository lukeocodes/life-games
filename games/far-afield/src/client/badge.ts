import { el } from './dom.ts'

const pictures = import.meta.glob<string>('./badges/*.webp', {
  eager: true,
  query: '?url',
  import: 'default',
})

// A release of the seeds can add an achievement before there's a picture of it
const SPARE = './badges/earned.webp'

/** An achievement's badge, or the one they all share until it's earned. */
export function badge(id: string, earned: boolean) {
  const src = pictures[`./badges/${earned ? id : 'locked'}.webp`] ?? pictures[SPARE] ?? ''
  return el('img', { className: 'badge', src, alt: '', width: 64, height: 64 })
}
