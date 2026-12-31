import { button, el } from './dom.ts'

type Child = Node | string | false | undefined

/** One panel at a time, over whatever's behind it. Escape closes it, and focus stays inside. */
export class Sheet {
  private readonly dialog = el('dialog', { className: 'sheet' })
  private closed: (() => void) | undefined

  constructor() {
    document.querySelector('#game')?.append(this.dialog)
    this.dialog.addEventListener('close', () => {
      this.dialog.replaceChildren()
      const { closed } = this
      this.closed = undefined
      closed?.()
    })
    // The game's keys mean nothing while a panel's open
    this.dialog.addEventListener('keydown', (event) => event.stopPropagation())
  }

  get isOpen() {
    return this.dialog.open
  }

  /** Show a panel, replacing any that's open. */
  open(title: string, children: Child[], options: { back?: () => void; closed?: () => void } = {}) {
    const top = this.dialog.scrollTop
    const same = this.dialog.querySelector('h2')?.textContent === title
    if (options.closed) this.closed = options.closed
    const heading = el('h2', { textContent: title, tabIndex: -1 })
    this.dialog.setAttribute('aria-label', title)
    this.dialog.replaceChildren(
      el(
        'header',
        {},
        options.back && button('←', options.back, 'back'),
        heading,
        button('Close', () => this.close(), 'close'),
      ),
      el(
        'div',
        { className: 'inside' },
        ...children.filter((child): child is Node | string => Boolean(child)),
      ),
    )
    this.dialog.querySelector('.back')?.setAttribute('aria-label', 'Back')
    if (!this.dialog.open) this.dialog.showModal()
    // Keep the place when a panel redraws itself, such as after buying something
    this.dialog.scrollTop = same ? top : 0
    heading.focus({ preventScroll: true })
  }

  close() {
    if (this.dialog.open) this.dialog.close()
  }
}
