import type { KitSeed } from '../../seeds/types.ts'
import type { Context } from '../context.ts'
import { button, count, el } from '../dom.ts'
import { icon } from '../icons.ts'
import type { Sheet, Store } from '../sheet.ts'
import { play } from '../sound.ts'
import { front } from './views.ts'

/** What every shop is given: the game, and the panel it opens in */
export type Shop = {
  context: Context
  sheet: Sheet
  go: (to: string, by: string) => Promise<boolean>
}

export const coins = (n: number) => count(n, 'coin')
export const text = (words: string, className = '') => el('p', { textContent: words, className })
export const soft = (words: string) => text(words, 'soft')
export const heading = (words: string) => el('h3', { textContent: words })

/** An amount, with a coin beside it */
export function price(n: number, className = ''): HTMLElement {
  const words = n.toLocaleString('en-GB')
  return el('span', { className: `price ${className}`, ariaLabel: coins(n) }, icon('coin'), words)
}

export const yours = () => el('span', { className: 'yours', textContent: 'Yours' })

/** Mark something so that it still has the keyboard once its shop's been redrawn. */
export function keep<T extends HTMLElement>(element: T, name: string): T {
  element.dataset.keep = name
  return element
}

/** Open a shop, or redraw it. */
export function openStore(
  { context, sheet }: Shop,
  { id, name, line, till }: { id: string; name: string; line: string; till?: Store['till'] },
  children: Parameters<Sheet['open']>[1],
) {
  const purse = price(context.me.coins, 'purse')
  purse.setAttribute('aria-label', `You have ${coins(context.me.coins)}`)
  sheet.open(name, children, { store: { id, front: front(id), line, purse, till } })
}

/** A row of choices, with one of them chosen */
export function pills<T extends string>(
  label: string,
  names: Partial<Record<T, string>>,
  chosen: T,
  choose: (id: T) => void,
): HTMLElement {
  const all = Object.entries(names) as [T, string][]
  return el(
    'div',
    { className: 'pills', role: 'group', ariaLabel: label },
    ...all.map(([id, words]) => {
      const pill = keep(
        button(words, () => choose(id)),
        `pill-${id}`,
      )
      pill.setAttribute('aria-pressed', `${id === chosen}`)
      return pill
    }),
  )
}

/** What they can do with something for sale: buy it, take it back, or save up for it */
export function dealing({ context }: Shop, item: KitSeed, again: () => void) {
  const { me } = context
  const act = async (name: 'buy' | 'refund') => {
    if (await context.act(name, { id: item.id })) play('coins')
    again()
  }
  const buy = (words: string) => {
    const press = keep(
      button(words, () => void act('buy'), 'main'),
      `deal-${item.id}`,
    )
    press.setAttribute('aria-label', `Buy ${item.name} for ${coins(item.price)}`)
    return press
  }
  return {
    own: item.kind !== 'film' && me.kit.includes(item.id),
    /** How many more coins it takes */
    need: Math.max(0, item.price - me.coins),
    buy,
    back: me.receipt.includes(item.id)
      ? keep(
          button('Take it back', () => void act('refund')),
          `deal-${item.id}`,
        )
      : undefined,
  }
}
export const toGo = (n: number) => soft(`${n.toLocaleString('en-GB')} more to go`)

export const forSale = ({ context }: Shop, id: string) =>
  context.guide.world.kit.filter(({ shop, price }) => shop === id && price > 0)
