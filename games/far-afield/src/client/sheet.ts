import { button, el } from './dom.ts'
import { type IconName, icon } from './icons.ts'
import { actionFor } from './settings.ts'
import { play } from './sound.ts'

type Child = Node | string | false | undefined
export type Tab = { name: string; open: () => void; chosen?: boolean }
type Options = {
  back?: (() => void) | undefined
  closed?: () => void
  icon?: IconName
  tabs?: Tab[]
  /** Room for two columns */
  wide?: boolean
  /** Room for a book lying open, which has its own pages and never scrolls */
  book?: boolean
  /** Something to go beside the tabs */
  tool?: HTMLElement
  /** What a key does before anything else looks at it. Says whether it did anything */
  onKey?: (event: KeyboardEvent) => boolean
}

/** One panel at a time, over whatever's behind it. Escape closes it, and focus stays inside. */
export class Sheet {
  private readonly dialog = el('dialog', { className: 'sheet' })
  private closed: (() => void) | undefined
  private onKey: Options['onKey']
  /** What a key does while a panel's open. Says whether it did anything */
  onAction: (action: string) => boolean = () => false

  constructor() {
    document.querySelector('#game')?.append(this.dialog)
    this.dialog.addEventListener('close', () => {
      this.dialog.replaceChildren()
      const { closed } = this
      this.closed = undefined
      closed?.()
    })
    this.dialog.addEventListener('keydown', (event) => {
      // Walking keys mean nothing while a panel's open, but the keys for other panels do
      event.stopPropagation()
      const typing = (event.target as HTMLElement).closest('input:not([type=radio]), select')
      if (!typing && this.onKey?.(event)) return event.preventDefault()
      const action = actionFor(event)
      if (!typing && action && action !== 'menu' && this.onAction(action)) event.preventDefault()
    })
    // A press outside it closes it
    this.dialog.addEventListener('pointerdown', (event) => {
      if (event.target === this.dialog) this.close()
    })
  }

  get isOpen() {
    return this.dialog.open
  }
  get title() {
    return this.isOpen ? this.dialog.getAttribute('aria-label') : null
  }

  /** Show a panel, replacing any that's open. */
  open(title: string, children: Child[], options: Options = {}) {
    const same = this.title === title
    const top = this.dialog.querySelector('.inside')?.scrollTop ?? 0
    if (options.closed) this.closed = options.closed
    this.onKey = options.onKey
    if (!this.isOpen) play('open')
    const heading = el('h2', { textContent: title, tabIndex: -1 })
    const close = el('button', { type: 'button', className: 'close', onclick: () => this.close() })
    close.append(icon('close'))
    close.setAttribute('aria-label', 'Close')
    const back = options.back && button('', options.back, 'back')
    back?.append(icon('back'))
    back?.setAttribute('aria-label', 'Back')
    const inside = el(
      'div',
      { className: 'inside' },
      ...children.filter((child): child is Node | string => Boolean(child)),
    )
    this.dialog.setAttribute('aria-label', title)
    this.dialog.classList.toggle('wide', options.wide === true)
    this.dialog.classList.toggle('open-book', options.book === true)
    this.dialog.replaceChildren(
      el('header', {}, back, options.icon && !back && icon(options.icon), heading, close),
      ...(options.tabs
        ? [
            el(
              'nav',
              { className: 'tabs' },
              ...options.tabs.map(({ name, open, chosen }) => {
                const tab = button(name, open)
                if (chosen) tab.setAttribute('aria-current', 'page')
                return tab
              }),
              options.tool,
            ),
          ]
        : []),
      inside,
    )
    if (!this.dialog.open) this.dialog.showModal()
    // Keep the place when a panel redraws itself, such as after buying something
    inside.scrollTop = same ? top : 0
    heading.focus({ preventScroll: true })
  }

  close() {
    if (this.dialog.open) this.dialog.close()
  }
}
