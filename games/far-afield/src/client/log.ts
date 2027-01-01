import { button, el } from './dom.ts'

/**
 * What kind of line it is, which gives it its colour. `state` is for what's happening to them, such as
 * getting wet or waiting for a bite.
 */
export type LogKind = 'sense' | 'found' | 'risk' | 'photo' | 'good' | 'state' | 'plain'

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

  /** The last line about each thing that changes */
  private readonly latest = new Map<string, HTMLElement>()

  /**
   * Write a line. One that says what it's `about` takes the place of the last about the same thing, so
   * that something that keeps changing, such as how wet they are, has one line and not ten. `act` makes
   * it something to press.
   */
  add(
    text: string,
    kind: LogKind = 'plain',
    { about, act }: { about?: string; act?: (() => void) | undefined } = {},
  ) {
    const { view, latest } = this
    const line = el(
      'p',
      { className: `log-${kind}` },
      el('span', { className: 'when', textContent: this.clock() }),
      ' ',
      act ? button(text, act, 'words') : text,
    )
    if (about) {
      latest.get(about)?.remove()
      latest.set(about, line)
    }
    view.append(line)
    while (view.children.length > MOST) view.firstElementChild?.remove()
    setTimeout(() => line.classList.add('going'), STAYS)
    setTimeout(() => line.classList.add('gone'), STAYS + GOES)
  }
}
