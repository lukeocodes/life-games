import { hasAll, piecesIn, piecesOf } from '../../play/clothes.ts'
import type { KitSeed } from '../../seeds/types.ts'
import { button, el } from '../dom.ts'
import { play } from '../sound.ts'
import { coins, dealing, heading, keep, price, type Shop, soft, text, yours } from './pieces.ts'
import { goods, tried, ware } from './views.ts'

/** Shops with everything out on shelves, and whatever they've picked at the till */

const isTheirs = ({ context: { me, guide } }: Shop, item: KitSeed) =>
  me.kit.includes(item.id) || (item.kind === 'wear' && hasAll(piecesOf(me, guide.kit), item))

export function shelf(
  shop: Shop,
  name: string,
  items: KitSeed[],
  shown: KitSeed | undefined,
  pick: (id: string) => void,
): HTMLElement {
  const place = (each: KitSeed) => {
    const choose = el(
      'button',
      { type: 'button', onclick: () => pick(each.id) },
      el('span', { className: 'stood' }, ware(shop.context, each)),
      el('span', { className: 'plank' }),
      el(
        'span',
        { className: 'label' },
        el('strong', { textContent: each.name }),
        isTheirs(shop, each) ? yours() : price(each.price, 'ticket'),
      ),
    )
    choose.setAttribute('aria-pressed', `${each === shown}`)
    return el('li', {}, keep(choose, `pick-${each.id}`))
  }
  return el(
    'section',
    {},
    heading(name),
    el('ul', { className: 'shelf' }, ...items.map((each) => place(each))),
  )
}

/** The one they've picked, and the way to buy it */
export function till(shop: Shop, item: KitSeed, again: () => void): HTMLElement {
  const { context } = shop
  const { me } = context
  const { need, buy, back } = dealing(shop, item, again)
  const own = isTheirs(shop, item)
  const clothes = item.kind === 'wear'
  const wait = el('button', {
    type: 'button',
    disabled: true,
    textContent: `${need.toLocaleString('en-GB')} more coins to go`,
  })
  const isOn = Object.entries(item.wear).every(([part, id]) => me.looks[part] === id)
  const wear = keep(
    button(
      'Wear it',
      async () => {
        if (await context.act('looks', { looks: item.wear })) play('put')
        again()
      },
      'main',
    ),
    `wear-${item.id}`,
  )
  return el(
    'section',
    { className: 'till beside', ariaLabel: item.name },
    el('div', { className: 'shown-off' }, clothes ? tried(context, item) : goods(item.id)),
    el(
      'div',
      { className: 'words' },
      heading(item.name),
      text(`${item.about}.`),
      clothes &&
        soft(
          piecesIn(item.wear).length > 1
            ? `${piecesIn(item.wear).length} pieces, and each goes with anything else you have.`
            : 'It doesn’t take up a slot. Change whenever you like, in your kit.',
        ),
    ),
    el(
      'div',
      { className: 'pay' },
      own
        ? el('div', { className: 'row' }, yours(), back)
        : el(
            'dl',
            {},
            el('dt', { textContent: 'You have' }),
            el('dd', {}, price(me.coins)),
            el('dt', { textContent: need ? 'It costs' : 'Afterwards' }),
            el('dd', {}, price(need ? item.price : me.coins - item.price)),
          ),
      !own && (need ? wait : buy(`Buy for ${coins(item.price)}`)),
      !own && !need && soft('You can take it back before you leave.'),
      own && clothes && (isOn ? soft('You’re wearing it.') : wear),
    ),
  )
}
