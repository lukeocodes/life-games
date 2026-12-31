import type { KitSeed } from '../../seeds/types.ts'
import { count, el } from '../dom.ts'
import {
  dealing,
  forSale,
  heading,
  openStore,
  pills,
  price,
  type Shop,
  soft,
  text,
  toGo,
  yours,
} from './pieces.ts'
import { goods, zoomed } from './views.ts'

const KINDS = { all: 'All', camera: 'Cameras', lens: 'Lenses', film: 'Film' }
const SEEN = [
  ['First camera', 28, 'A deer, tiny among the trees'],
  ['Everyday camera', 70, 'The same deer, a bit bigger'],
  ['Long lens', 250, 'The same deer, filling the picture'],
] as const

export function openCamera(shop: Shop, kind: keyof typeof KINDS = 'all') {
  const { context } = shop
  const again = () => openCamera(shop, kind)
  const items = forSale(shop, 'camera')

  const card = (item: KitSeed) => {
    const { own, need, buy, back } = dealing(shop, item, again)
    const film = item.kind === 'film'
    return el(
      'li',
      {},
      el('div', { className: 'shown-off' }, goods(item.id)),
      el(
        'div',
        { className: 'about' },
        el('h4', { textContent: item.name }),
        soft(item.about),
        film ? soft(`You have ${count(context.me.film.rolls, 'roll')}`) : reach(item.mm),
        el(
          'div',
          { className: 'deal' },
          own ? yours() : price(item.price),
          back,
          !own && (need ? toGo(need) : buy('Buy')),
        ),
      ),
    )
  }

  openStore(
    shop,
    { id: 'camera', name: 'Camera shop', line: 'Get closer without taking another step.' },
    [
      el(
        'section',
        { className: 'compare' },
        heading('The same deer, from the same spot'),
        ...SEEN.map(([name, mm, words]) =>
          el(
            'figure',
            {},
            el('div', {}, zoomed(context, mm, words)),
            el(
              'figcaption',
              {},
              el('strong', { textContent: name }),
              el('span', { className: 'soft', textContent: `${mm} mm` }),
            ),
          ),
        ),
      ),
      el(
        'div',
        { className: 'counter' },
        el(
          'div',
          { className: 'row' },
          pills('Show', KINDS, kind, (id) => openCamera(shop, id)),
          text('You can take anything back before you leave.', 'soft'),
        ),
        el(
          'ul',
          { className: 'products' },
          ...items.filter((item) => kind === 'all' || item.kind === kind).map(card),
        ),
      ),
    ],
  )
}

/** Where a zoom starts and ends, out of the widest and the longest there are */
function reach([from, to]: [number, number]): HTMLElement {
  const along = (mm: number) => (100 * Math.log(mm / 24)) / Math.log(250 / 24)
  const bar = el('span')
  bar.style.left = `${along(from)}%`
  bar.style.width = `${along(to) - along(from)}%`
  return el(
    'div',
    { className: 'reach' },
    el('div', {}, bar),
    el('span', { className: 'soft', textContent: `${from} to ${to} mm zoom` }),
  )
}
