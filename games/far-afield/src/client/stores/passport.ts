import { count, el } from '../dom.ts'
import {
  coins,
  dealing,
  heading,
  openStore,
  price,
  type Shop,
  soft,
  text,
  yours,
} from './pieces.ts'
import { face, goods, viewOf } from './views.ts'

export function openPassport(shop: Shop) {
  const { context } = shop
  const { guide, me } = context
  const { world } = guide
  const item = guide.kit.get('passport')
  if (!item) return
  const { own, need, buy, back } = dealing(shop, item, () => openPassport(shop))
  const nameOf = (id: string) => world.places.find((place) => place.id === id)?.name ?? id
  const began = guide.towns.get(me.home)?.name
  const line = (name: string, value: string) => [
    el('dt', { textContent: name }),
    el('dd', { textContent: value }),
  ]
  const stamp = (name: string, words: string, been: boolean) =>
    el(
      'li',
      { className: been ? 'been' : '' },
      el('strong', { textContent: name }),
      el('span', { textContent: words }),
    )
  const others = world.places.filter(({ id, open }) => open && !me.stamps.includes(id))

  const book = el(
    'div',
    { className: 'booklet' },
    el(
      'section',
      {},
      heading('Your passport'),
      el('div', { className: 'face' }, face(context)),
      el(
        'dl',
        {},
        ...line('Job', 'Wildlife photographer'),
        ...(began ? line('Started in', began) : []),
        ...line('Runs out', 'Never'),
      ),
      soft(
        'This is how you look now. Change your clothes in your kit and the picture changes too.',
      ),
    ),
    el(
      'section',
      {},
      heading('Stamps'),
      el(
        'ul',
        {},
        ...me.stamps.map((id, i) => stamp(nameOf(id), i ? 'Been there' : 'You started here', true)),
        ...others.map(({ name }) => stamp(name, 'Not been yet', false)),
      ),
      soft('You get a stamp the first time you arrive somewhere new.'),
    ),
  )

  const home = guide.placeOf(me.place)
  const there = world.places.find(({ id, open }) => open && id !== home)
  // The nearest flight there: from this airport, or else from whichever has one
  const flights = world.towns
    .filter(({ id }) => guide.placeOf(id) === home)
    .flatMap(({ id, name }) =>
      guide
        .routesFrom(id)
        .filter(({ kind, to }) => kind === 'flight' && guide.placeOf(to.id) === there?.id)
        .map((route) => ({ ...route, id, name })),
    )
  const flight = flights.find(({ id }) => id === me.place) ?? flights[0]
  const opens = () =>
    there &&
    flight &&
    el(
      'section',
      { className: 'opens' },
      el('div', {}, viewOf(context, flight.to.id)),
      heading(`It opens up ${there.name === 'United Kingdom' ? 'the ' : ''}${there.name}`),
      soft(
        `${count(guide.animalsIn(there.id).length, 'kind')} of animal live there. Fly from ${flight.id === me.place ? 'the airport' : flight.name} for ${coins(flight.price)}.`,
      ),
    )

  const wait = el('button', {
    type: 'button',
    disabled: true,
    textContent: `${need.toLocaleString('en-GB')} more coins to go`,
  })
  openStore(
    shop,
    {
      id: 'passport',
      name: 'Passport office',
      line: 'One little book, and the rest of the world.',
      till: el(
        'section',
        { className: 'till beside', ariaLabel: 'Passport' },
        el(
          'div',
          { className: 'words' },
          el('div', { className: 'shown-off' }, goods('passport')),
          el('div', {}, heading('Passport'), own ? yours() : price(item.price)),
          text(
            own
              ? 'You can fly anywhere there’s a flight. It never runs out.'
              : 'You need one to fly to another country. You only ever buy it once.',
          ),
        ),
        opens(),
        el(
          'div',
          { className: 'pay' },
          own ? back : need ? wait : buy(`Buy for ${coins(item.price)}`),
          !own && !need && soft(`That leaves you ${coins(me.coins - item.price)}.`),
        ),
      ),
    },
    [book, opens()],
  )
}
