import { dice } from '../art/pen.ts'
import { hashOf } from '../world/random.ts'
import { el } from './dom.ts'

const TEARS = 6

/** A strip of tape, torn at both ends. */
function tape(roll: () => number, at: string, turn: number): HTMLElement {
  const strip = el('span', { className: `tape ${at}`, ariaHidden: 'true' })
  const edge = (from: number) =>
    Array.from({ length: TEARS + 1 }, (_, i) => [from + roll() * 6, (i / TEARS) * 100] as const)
  const torn = [...edge(0), ...edge(94).reverse()]
  strip.style.clipPath = `polygon(${torn.map(([x, y]) => `${x.toFixed(1)}% ${y.toFixed(0)}%`)})`
  strip.style.width = `${(4.6 + roll() * 2).toFixed(2)}rem`
  strip.style.rotate = `${(turn + roll() * 16 - 8).toFixed(1)}deg`
  strip.style.opacity = (0.72 + roll() * 0.18).toFixed(2)
  return strip
}

/** The ways someone might stick a photo in */
const WAYS: [at: string, turn: number][][] = [
  [['top', 0]],
  [
    ['top-left', -42],
    ['top-right', 42],
  ],
  [
    ['top-left', -44],
    ['side', 80],
  ],
  [
    ['top-right', 40],
    ['bottom-left', 44],
  ],
]

/** An animal's photo in real life, tucked behind the player's own. Pressing it swaps them over. */
export function tuckedIn(name: string, picture: HTMLElement, swap: () => boolean): HTMLElement {
  const photo = el(
    'button',
    { type: 'button', className: 'polaroid real', ariaLabel: `${name} in real life, in front` },
    picture,
    el('span', { className: 'caption', textContent: 'In real life' }),
  )
  photo.ariaPressed = 'false'
  photo.onclick = () => {
    photo.ariaPressed = `${swap()}`
  }
  return photo
}

/** A photo stuck in with tape. Each is stuck in its own way, which is always the same for it. */
export function stuckIn(
  id: string,
  picture: HTMLElement,
  caption: string,
  stars: string,
  open: () => void,
): HTMLElement {
  const roll = dice(hashOf(id))
  const way = WAYS[Math.floor(roll() * WAYS.length)] ?? []
  const photo = el(
    'button',
    { type: 'button', className: 'polaroid', onclick: open },
    picture,
    el(
      'span',
      { className: 'caption' },
      el('span', { textContent: caption }),
      el('span', { className: 'stars', textContent: stars }),
    ),
  )
  const stuck = el(
    'div',
    { className: 'stuck' },
    photo,
    ...way.map(([at, turn]) => tape(roll, at, turn)),
  )
  stuck.style.rotate = `${(roll() * 9 - 4.5).toFixed(1)}deg`
  return stuck
}
