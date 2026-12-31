import type { KitSeed } from '../../seeds/types.ts'
import { el } from '../dom.ts'
import {
  coins,
  dealing,
  forSale,
  heading,
  keep,
  openStore,
  price,
  type Shop,
  soft,
  text,
  yours,
} from './pieces.ts'
import { goods } from './views.ts'

const SHELVES: [string, string[]][] = [
  ['Get closer', ['quiet-boots', 'camouflage', 'hide']],
  ['Look and get about', ['binoculars', 'red-torch', 'bicycle']],
  ['Go fishing', ['first-rod', 'strong-rod', 'lures']],
]

export function openOutdoor(shop: Shop, chosen?: string) {
  const { kit } = shop.context.me
  const items = forSale(shop, 'outdoor')
  const item = items.find(({ id }) => id === chosen) ?? items.find(({ id }) => !kit.includes(id))
  const shown = item ?? items[0]
  const known = new Set(SHELVES.flatMap(([, ids]) => ids))
  const shelves: [string, KitSeed[]][] = [
    ...SHELVES.map(([name, ids]): [string, KitSeed[]] => [
      name,
      items.filter(({ id }) => ids.includes(id)),
    ]),
    ['And the rest', items.filter(({ id }) => !known.has(id))],
  ]
  openStore(
    shop,
    {
      id: 'outdoor',
      name: 'Outdoor shop',
      line: 'For getting close, getting about and going fishing.',
      till: shown && till(shop, shown),
    },
    shelves
      .filter(([, on]) => on.length)
      .map(([name, on]) =>
        el(
          'section',
          {},
          heading(name),
          el('ul', { className: 'shelf' }, ...on.map((each) => place(each))),
        ),
      ),
  )

  function place(each: KitSeed) {
    const pick = el(
      'button',
      { type: 'button', onclick: () => openOutdoor(shop, each.id) },
      el('span', { className: 'stood' }, goods(each.id)),
      el('span', { className: 'plank' }),
      el(
        'span',
        { className: 'label' },
        el('strong', { textContent: each.name }),
        kit.includes(each.id) ? yours() : price(each.price, 'ticket'),
      ),
    )
    pick.setAttribute('aria-pressed', `${each === shown}`)
    return el('li', {}, keep(pick, `pick-${each.id}`))
  }
}

/** The one they've picked, and the way to buy it */
function till(shop: Shop, item: KitSeed): HTMLElement {
  const { me } = shop.context
  const { own, need, buy, back } = dealing(shop, item, () => openOutdoor(shop, item.id))
  const wait = el('button', {
    type: 'button',
    disabled: true,
    textContent: `${need.toLocaleString('en-GB')} more coins to go`,
  })
  return el(
    'section',
    { className: 'till beside', ariaLabel: item.name },
    el('div', { className: 'shown-off' }, goods(item.id)),
    el(
      'div',
      { className: 'words' },
      heading(item.name),
      text(`${item.about}.`),
      item.kind === 'wear' && soft('Put it on in your kit, and it won’t take up a slot.'),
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
    ),
  )
}
