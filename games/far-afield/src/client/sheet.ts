import { button, el } from './dom.ts'
import { type IconName, icon } from './icons.ts'
import { actionFor } from './settings.ts'
import { indoors, play } from './sound.ts'

type Child = Node | string | false | undefined
export type Tab = { name: string; open: () => void; chosen?: boolean }
export type Store = {
  /** Whose colours it has */
  id: string
  front: HTMLElement
  line: string
  purse: HTMLElement
  /** What's always in reach, such as a till. It's beside everything else, or on a phone below it */
  till?: HTMLElement | undefined
}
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
  /** A shop, with its own front over the door instead of a plain heading */
  store?: Store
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
      indoors(false)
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
    const { store } = options
    const main = store ? 'floor' : 'inside'
    const top = this.dialog.querySelector(`.${main}`)?.scrollTop ?? 0
    const held = same ? (document.activeElement as HTMLElement | null)?.dataset.keep : undefined
    if (options.closed) this.closed = options.closed
    this.onKey = options.onKey
    if (!this.isOpen) play('open')
    const heading = el('h2', { textContent: title, tabIndex: -1 })
    const close = el('button', { type: 'button', className: 'close', onclick: () => this.close() })
    close.append(icon('close'))
    close.setAttribute('aria-label', 'Close')
    const inside = el(
      'div',
      { className: main },
      ...children.filter((child): child is Node | string => Boolean(child)),
    )
    this.dialog.setAttribute('aria-label', title)
    this.dialog.classList.toggle('wide', options.wide === true)
    this.dialog.classList.toggle('open-book', options.book === true)
    this.dialog.classList.toggle('store', Boolean(store))
    this.dialog.dataset.store = store?.id ?? ''
    if (store) {
      const { front, line, purse, till } = store
      this.dialog.replaceChildren(
        el(
          'header',
          {},
          front,
          el('div', { className: 'over-door' }, heading, el('p', { textContent: line })),
          purse,
          close,
        ),
        el('div', { className: 'room' }, inside, till),
      )
    } else this.show(options, heading, close, inside)
    if (!this.dialog.open) this.dialog.showModal()
    // Keep the place when a panel redraws itself, such as after buying something
    inside.scrollTop = same ? top : 0
    const again = held && this.dialog.querySelector<HTMLElement>(`[data-keep="${held}"]`)
    ;(again || heading).focus({ preventScroll: true })
  }

  private show(options: Options, heading: Node, close: Node, inside: Node) {
    const back = options.back && button('', options.back, 'back')
    back?.append(icon('back'))
    back?.setAttribute('aria-label', 'Back')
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
  }

  close() {
    if (this.dialog.open) this.dialog.close()
  }
}
