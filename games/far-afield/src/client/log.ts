import { el } from './dom.ts'

/** What a line's about, which gives it its colour */
export type LogKind = 'sense' | 'found' | 'risk' | 'photo' | 'good' | 'plain'

const MOST = 80

/** What's happened lately, newest at the bottom, like a chat. */
export class Log {
  readonly view = el('div', { className: 'log', tabIndex: 0, role: 'log', ariaLabel: 'Field log' })
  /** The time in the game */
  clock = () => ''

  add(text: string, kind: LogKind = 'plain') {
    const { view } = this
    // Stay at the bottom, unless they've scrolled up to read something
    const following = view.scrollHeight - view.scrollTop - view.clientHeight < 24
    view.append(
      el(
        'p',
        { className: `log-${kind}` },
        el('span', { className: 'when', textContent: this.clock() }),
        ` ${text}`,
      ),
    )
    while (view.children.length > MOST) view.firstElementChild?.remove()
    if (following) view.scrollTop = view.scrollHeight
  }
}
