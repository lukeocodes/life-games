import { button, el } from './dom.ts'
import { type IconName, icon } from './icons.ts'
import { findSame, keyed, label, labelsButton, meant, pickFirst, reach, sameAs } from './reach.ts'
import { keyFor } from './settings.ts'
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
  /** Anything it has its own use for a key for, such as turning a page. Says whether it did anything */
  onAction?: (action: string) => boolean
  /** What left and right do when there's nothing more that way, such as turning a page */
  past?: (action: string) => boolean
}

/** The key that goes to the tab before or after */
const cap = (action: string) =>
  el('kbd', { className: 'cap', textContent: keyFor(action), ariaHidden: 'true' })

/** One panel at a time, over whatever's behind it. Escape closes it, and focus stays inside. */
function tabOf({ name, open, chosen }: Tab) {
  const tab = button(name, open)
  if (chosen) tab.setAttribute('aria-current', 'page')
  return tab
}

/** Any more tabs than this would fill a phone, so they're a list to pick from instead */
const MOST_TABS = 5
function listOf(tabs: Tab[]) {
  const list = el(
    'select',
    { onchange: () => tabs[list.selectedIndex]?.open() },
    ...tabs.map(({ name }) => el('option', { textContent: name })),
  )
  list.selectedIndex = tabs.findIndex(({ chosen }) => chosen)
  list.ariaLabel = 'Show'
  return list
}

export class Sheet {
  private readonly dialog = el('dialog', { className: 'sheet', tabIndex: -1 })
  private closed: (() => void) | undefined
  private first: Options['onAction']
  private past: Options['past']
  /** What a key does while a panel's open. Says whether it did anything */
  onAction: (action: string) => boolean = () => false

  constructor() {
    document.querySelector('#game')?.append(this.dialog)
    this.dialog.addEventListener('close', () => {
      label(undefined)
      this.dialog.replaceChildren()
      indoors(false)
      const { closed } = this
      this.closed = undefined
      closed?.()
    })
    this.dialog.addEventListener('keydown', (event) => {
      event.stopPropagation()
      // Something else had a use for it, such as another tool they move about with
      if (event.defaultPrevented) return
      // The browser closes a panel with Escape, and they may have given that to something else
      if (event.code === 'Escape') event.preventDefault()
      const action = meant(event)
      if (!action) return
      const { dialog, first, past } = this
      if (action === 'menu') event.repeat || this.close()
      else if (!reach(dialog, event, { first, past }) && (event.repeat || !this.onAction(action)))
        return
      event.preventDefault()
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
    const on = same ? sameAs(this.dialog) : undefined
    this.first = options.onAction
    this.past = options.past
    if (!this.isOpen) play('open')
    const heading = el('h2', { textContent: title, tabIndex: -1 })
    const close = el('button', { type: 'button', className: 'close', onclick: () => this.close() })
    close.append(icon('close'))
    close.setAttribute('aria-label', 'Close')
    keyed(close, 'menu')
    const keys = labelsButton(() => this.dialog)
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
          keys,
          close,
        ),
        el('div', { className: 'room' }, inside, till),
      )
    } else this.show(options, heading, [keys, close], inside)
    if (!this.dialog.open) this.dialog.showModal()
    // Keep the place when a panel redraws itself, such as after buying something
    inside.scrollTop = same ? top : 0
    const again = held
      ? this.dialog.querySelector<HTMLElement>(`[data-keep="${held}"]`)
      : on && findSame(this.dialog, on)
    if (again || same || options.past || !pickFirst(this.dialog))
      (again || heading).focus({ preventScroll: true })
    label(this.dialog)
  }

  private show(options: Options, heading: Node, tools: Node[], inside: Node) {
    const back = options.back && button('', options.back, 'back')
    back?.append(icon('back'))
    back?.setAttribute('aria-label', 'Back')
    if (back) keyed(back, 'back')
    this.dialog.replaceChildren(
      el('header', {}, back, options.icon && !back && icon(options.icon), heading, ...tools),
      ...(options.tabs
        ? [
            el(
              'nav',
              { className: 'tabs' },
              options.tabs.length > 1 && cap('before'),
              ...(options.tabs.length > MOST_TABS
                ? [listOf(options.tabs)]
                : options.tabs.map(tabOf)),
              options.tabs.length > 1 && cap('after'),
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
