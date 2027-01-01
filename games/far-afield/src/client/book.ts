import { button, el } from './dom.ts'
import { icon } from './icons.ts'
import { keyed } from './reach.ts'

/** Two facing pages. A phone shows them one after the other */
export type Spread = {
  /** `animal/red-fox`, or whatever else tells it from every other */
  id: string
  title: string
  pages: () => [left: HTMLElement, right: HTMLElement | undefined]
}

const TURN = 520
/** Only room for one page at a time, as on a phone */
export const oneAtATime = matchMedia('(max-width: 44rem)')

/** A book lying open. Its pages turn at the corners, with the keys for left and right, or with a swipe. */
export class Book {
  readonly view = el('div', { className: 'book', tabIndex: -1 })
  private spreads: Spread[] = []
  private at = 0
  private side = 0
  private pages: [HTMLElement, HTMLElement | undefined] = [el('div'), undefined]
  private readonly left = el('div', { className: 'leaf left' })
  private readonly right = el('div', { className: 'leaf right' })
  private readonly before = button('', () => this.turn(-1), 'corner before')
  private readonly after = button('', () => this.turn(1), 'corner after')
  private readonly number = el('span', { className: 'number' })
  private readonly narrow = oneAtATime
  private readonly calm = matchMedia('(prefers-reduced-motion: reduce)')
  private turning: Animation | undefined
  private finish: (() => void) | undefined
  private readonly turned: (spread: Spread) => void

  constructor(turned: (spread: Spread) => void) {
    this.turned = turned
    this.before.ariaLabel = 'Previous page'
    this.after.ariaLabel = 'Next page'
    // At the corners there's only room for the arrow. A phone has the words as well
    this.before.append(icon('back'), el('span', { textContent: 'Back' }))
    this.after.append(el('span', { textContent: 'Next' }), icon('back'))
    keyed(this.before, 'pageup')
    keyed(this.after, 'pagedown')
    this.view.append(this.left, this.right, this.before, this.number, this.after)
    this.narrow.addEventListener('change', () => {
      this.finish?.()
      this.side = 0
      // Some pages are different when there's only one of them
      this.load()
      this.lay()
    })
    let from: { x: number; y: number } | undefined
    this.view.addEventListener('pointerdown', ({ pointerType, clientX: x, clientY: y }) => {
      from = pointerType === 'mouse' ? undefined : { x, y }
    })
    this.view.addEventListener('pointercancel', () => {
      from = undefined
    })
    this.view.addEventListener('pointerup', ({ clientX, clientY }) => {
      if (!from) return
      const [dx, dy] = [clientX - from.x, clientY - from.y]
      from = undefined
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) this.turn(dx < 0 ? 1 : -1)
    })
  }

  /** The spread it's open at */
  get open(): Spread | undefined {
    return this.spreads[this.at]
  }

  /** Once the page has stopped moving, so that slow work doesn't make it stick */
  async still() {
    await this.turning?.finished.catch(() => {})
  }

  onAction = (action: string): boolean => action.startsWith('page') && this.past(action)

  /** Left and right turn the page too, once there's nothing more on it that way */
  past = (action: string): boolean => {
    const by = { left: -1, right: 1, pageup: -1, pagedown: 1 }[action]
    if (by) this.turn(by)
    return Boolean(by)
  }

  /** Bind it with these pages, and open it at one of them without turning anything. */
  bind(spreads: Spread[], id: string) {
    this.finish?.()
    this.spreads = spreads
    this.at = Math.max(
      0,
      spreads.findIndex((each) => each.id === id),
    )
    this.side = 0
    this.load()
    this.lay()
  }

  /** Turn to some pages. On a phone, `side` says which of the two */
  goTo(id: string, side = 0) {
    const to = this.spreads.findIndex((each) => each.id === id)
    if (to >= 0 && (to !== this.at || this.side !== side)) this.flip(to, side, to >= this.at)
  }

  private turn(by: number) {
    // Finish the last page first, so that quick flicks all count
    this.finish?.()
    const side = this.side + by
    if (this.narrow.matches && (side === 0 || (side === 1 && this.pages[1])))
      return this.flip(this.at, side, by > 0)
    const to = this.at + by
    if (to >= 0 && to < this.spreads.length) this.flip(to, by < 0 ? 1 : 0, by > 0)
  }

  private load() {
    const spread = this.open
    if (!spread) return
    this.pages = spread.pages()
    this.turned(spread)
  }

  /** What's face up on each side. With one page showing, it's on the right of the fold */
  private get facing(): [HTMLElement | undefined, HTMLElement | undefined] {
    return this.narrow.matches ? [undefined, this.pages[this.side] ?? this.pages[0]] : this.pages
  }

  private lay() {
    const [left, right] = this.facing
    const held = this.view.contains(document.activeElement)
    this.left.replaceChildren(...(left ? [left] : []))
    this.right.replaceChildren(...(right ? [right] : []))
    this.number.textContent = `Page ${this.at * 2 + this.side + 1}`
    this.before.hidden = this.at === 0 && !(this.narrow.matches && this.side)
    this.after.hidden =
      this.at === this.spreads.length - 1 &&
      !(this.narrow.matches && !this.side && Boolean(this.pages[1]))
    // Whatever had the keys may have gone with the page it was on
    if (held && !this.view.contains(document.activeElement)) this.view.focus()
  }

  private flip(to: number, side: number, forward: boolean) {
    this.finish?.()
    const [wasLeft, wasRight] = this.facing
    const held = this.view.contains(document.activeElement)
    if (to !== this.at) {
      this.at = to
      this.load()
    }
    this.side = this.narrow.matches && this.pages[side] ? side : 0
    const [left, right] = this.facing
    if (this.calm.matches || !this.view.isConnected) return this.lay()
    // The page in the air has the old one on its near side and the new one on its back, or the
    // other way round when going back
    const front = el('div', { className: 'leaf front' })
    const back = el('div', { className: 'leaf back' })
    const air = el('div', { className: 'air' }, front, back)
    air.inert = true
    const put = (slot: HTMLElement, page: HTMLElement | undefined) =>
      slot.replaceChildren(...(page ? [page] : []))
    if (forward) {
      put(front, wasRight)
      put(back, left)
      put(this.right, right)
    } else {
      put(front, right)
      put(back, wasLeft)
      put(this.left, left)
    }
    this.view.append(air)
    if (held && (air.contains(document.activeElement) || document.activeElement === document.body))
      this.view.focus()
    const flat = 'rotateY(0deg)'
    const over = 'rotateY(-180deg)'
    this.turning = air.animate(
      { transform: forward ? [flat, over] : [over, flat] },
      { duration: TURN, easing: 'cubic-bezier(.45,.05,.4,1)', fill: 'both' },
    )
    const finish = () => {
      if (this.finish !== finish) return
      this.finish = undefined
      this.turning?.finish()
      this.lay()
      air.remove()
    }
    this.finish = finish
    void this.turning.finished.then(finish, () => {})
  }
}
