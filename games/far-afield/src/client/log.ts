import { button, el } from './dom.ts'

/** What a line's about, which gives it its colour */
export type LogKind = 'sense' | 'found' | 'risk' | 'photo' | 'good' | 'plain'

const MOST = 40
/** How long a line stays, and how long it takes to go, in milliseconds */
const STAYS = 16_000
const GOES = 900

/** What's happened lately, newest at the bottom, like a chat. Touches go through it, except on a line that
 * leads somewhere. */
export class Log {
  readonly view = el('div', { className: 'log', role: 'log', ariaLabel: 'Field log' })
  /** The time in the game */
  clock = () => ''

  add(text: string, kind: LogKind = 'plain', act?: () => void) {
    const { view } = this
    const line = el(
      'p',
      { className: `log-${kind}` },
      el('span', { className: 'when', textContent: this.clock() }),
      ' ',
      act ? button(text, act, 'words') : text,
    )
    view.append(line)
    while (view.children.length > MOST) view.firstElementChild?.remove()
    setTimeout(() => line.classList.add('going'), STAYS)
    setTimeout(() => line.classList.add('gone'), STAYS + GOES)
  }
}
