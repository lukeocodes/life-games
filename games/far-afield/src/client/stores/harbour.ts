import type { KitSeed, SeaSeed } from '../../seeds/types.ts'
import { button, el } from '../dom.ts'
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
  toGo,
  yours,
} from './pieces.ts'
import { routeMap } from './route-map.ts'
import { afloat, viewOf } from './views.ts'

const NEEDS = ['', 'A small boat will do', 'Needs a harbour boat', 'Needs an ocean boat']

export function openHarbour(shop: Shop) {
  const { context, sheet, go } = shop
  const { guide, me } = context
  const from = guide.towns.get(me.place)
  if (!from) return
  const boats = forSale(shop, 'harbour')
  const own = Math.max(
    0,
    ...boats.filter(({ id }) => me.kit.includes(id)).map(({ strength }) => strength),
  )
  const seas = guide.seasFrom(me.place)

  const trip = (sea: SeaSeed) => {
    const paid = me.quest.tickets.includes(`${me.place}>${sea.id}`)
    const mine = own >= sea.boat
    const hire = mine || paid ? 0 : (guide.world.prices[`hire-${sea.boat}`] ?? 0)
    const need = Math.max(0, hire - me.coins)
    const press = keep(
      button(
        hire ? 'Hire for' : 'Set sail',
        () => void go(sea.id, 'boat').then((went) => went && sheet.close()),
        'main',
      ),
      `sail-${sea.id}`,
    )
    if (hire) press.append(price(hire))
    press.setAttribute(
      'aria-label',
      hire ? `Hire a boat to ${sea.name} for ${coins(hire)}` : `Set sail for ${sea.name}`,
    )
    press.disabled = need > 0
    return el(
      'li',
      {},
      el('div', { className: 'scenery' }, viewOf(context, sea.id)),
      el(
        'div',
        { className: 'about' },
        el('h4', { textContent: sea.name }),
        need
          ? toGo(need)
          : soft(
              mine ? 'Your boat’s ready' : paid ? 'This trip’s paid for' : (NEEDS[sea.boat] ?? ''),
            ),
      ),
      press,
    )
  }

  const berth = (item: KitSeed) => {
    const deal = dealing(shop, item, () => openHarbour(shop))
    return el(
      'li',
      {},
      el('div', { className: 'afloat' }, afloat(item.strength)),
      el(
        'div',
        { className: 'sign' },
        el('div', {}, el('h4', { textContent: item.name }), soft(item.about)),
        el(
          'div',
          { className: 'deal' },
          deal.own ? yours() : price(item.price),
          deal.back,
          !deal.own && (deal.need ? toGo(deal.need) : deal.buy('Buy')),
        ),
      ),
    )
  }

  openStore(
    shop,
    {
      id: 'harbour',
      name: 'Harbour',
      line: 'Whales, dolphins and the biggest fish there are.',
    },
    [
      el(
        'section',
        { className: 'trips' },
        el(
          'div',
          { className: 'row' },
          heading('Hire a boat for one trip'),
          soft('Bring a rod to fish, or just your camera.'),
        ),
        el(
          'ul',
          {},
          el(
            'li',
            { className: 'trip-map' },
            routeMap(context, {
              from,
              to: seas.map((sea) => ({ ...sea, chosen: true })),
              by: 's',
              words: `A map of the trips out to sea from ${from.name}`,
            }),
          ),
          ...seas.map(trip),
        ),
      ),
      el(
        'section',
        { className: 'quay' },
        el(
          'div',
          { className: 'row' },
          heading('Or keep one of your own'),
          text('It’s waiting at every harbour, and you stop paying to hire.'),
        ),
        el('ul', {}, ...boats.map(berth)),
      ),
    ],
  )
}
