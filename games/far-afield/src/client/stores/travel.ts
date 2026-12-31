import { button, el } from '../dom.ts'
import { icon } from '../icons.ts'
import { kmBetween } from '../projection.ts'
import {
  coins,
  heading,
  keep,
  openStore,
  pills,
  price,
  type Shop,
  soft,
  text,
  toGo,
} from './pieces.ts'
import { routeMap } from './route-map.ts'
import { viewOf } from './views.ts'

/** Everywhere they can go from here one way, what it costs, and what's stopping them */
function journeys({ context, sheet, go }: Shop, kind: 'flight' | 'train') {
  const { guide, me } = context
  const from = guide.towns.get(me.place)
  if (!from) return
  const ways = guide
    .routesFrom(me.place)
    .filter((route) => route.kind === kind)
    .map(({ to, price: full }) => {
      const paid = me.quest.tickets.includes(`${me.place}>${to.id}`)
      const cost = paid ? 0 : full
      const abroad = guide.placeOf(to.id) !== guide.placeOf(me.place)
      const country = guide.world.places.find(({ id }) => id === guide.placeOf(to.id))?.name ?? ''
      return {
        ...to,
        paid,
        cost,
        abroad,
        /** Where it is, as closely as we name it */
        in: to.nation || country,
        about: guide.world.views.find(({ id }) => id === to.id)?.about ?? '',
        km: `${Math.round(kmBetween(from.at, to.at)).toLocaleString('en-GB')} km`,
        passport: abroad && !me.kit.includes('passport'),
        need: Math.max(0, cost - me.coins),
        leave: () => void go(to.id, kind).then((went) => went && sheet.close()),
      }
    })
  return { from, ways }
}

type Journey = NonNullable<ReturnType<typeof journeys>>['ways'][number]

/** The button that sets off, or says what they need first */
function setOff(way: Journey, words: string): HTMLButtonElement {
  const press = button(way.passport ? 'You need a passport' : words, way.leave, 'main')
  press.disabled = way.passport || way.need > 0
  return keep(press, `go-${way.id}`)
}

const TABS = { all: 'All', home: '', abroad: 'Abroad' }

export function openAirport(shop: Shop, tab: keyof typeof TABS = 'all', chosen?: string) {
  const { context } = shop
  const { guide, me } = context
  const found = journeys(shop, 'flight')
  if (!found) return
  const { from, ways } = found
  const abroad = ways.filter((way) => way.abroad)
  const shown = tab === 'all' ? ways : ways.filter((way) => way.abroad === (tab === 'abroad'))
  // The longest way first, because it's the one to look forward to
  shown.sort((a, b) => Number(b.abroad) - Number(a.abroad))
  const pick = shown.find(({ id }) => id === chosen) ?? shown[0]
  const country = guide.world.places.find(({ id }) => id === guide.placeOf(me.place))?.name ?? ''

  const poster = (way: Journey) => {
    const look = keep(
      el(
        'button',
        { type: 'button', className: 'look', onclick: () => openAirport(shop, tab, way.id) },
        viewOf(context, way.id),
        el('span', { textContent: way.in }),
      ),
      `look-${way.id}`,
    )
    look.setAttribute('aria-label', `See the way to ${way.name}, ${way.in}`)
    look.setAttribute('aria-pressed', `${way === pick}`)
    return el(
      'li',
      { className: way === pick ? 'chosen' : '' },
      look,
      el(
        'div',
        { className: 'about' },
        el('h4', { textContent: way.name }),
        text(way.about),
        el(
          'div',
          { className: 'row' },
          way.paid ? text('Your ticket’s paid for') : price(way.cost),
          el('span', { className: 'km', textContent: way.km }),
        ),
        setOff(way, way.paid ? 'Use your ticket' : `Fly to ${way.name}`),
        way.need > 0 && !way.passport && toGo(way.need),
      ),
    )
  }

  openStore(
    shop,
    { id: 'airport', name: 'Airport', line: 'Pick somewhere to see the way there.' },
    [
      el(
        'div',
        { className: 'row' },
        heading(`Where to from ${from.name}?`),
        abroad.length > 0 &&
          abroad.length < ways.length &&
          pills('Show', { ...TABS, home: country }, tab, (id) => openAirport(shop, id, pick?.id)),
      ),
      el(
        'div',
        { className: 'departures' },
        routeMap(context, {
          from,
          to: ways.map((way) => ({ ...way, chosen: way.id === pick?.id })),
          by: 'a',
          words: pick
            ? `A map of the flight from ${from.name} to ${pick.name}, ${pick.km}`
            : 'A map of the flights from here',
        }),
        el('ul', { className: 'posters' }, ...shown.map(poster)),
      ),
      soft('Buses are free, from any bus stop.'),
    ],
  )
}

/** Words on a board of letters that turn over, padded with blank ones */
function flaps(words: string, long: number): HTMLElement {
  return el(
    'span',
    { className: 'flaps', ariaHidden: 'true' },
    ...[...words.toUpperCase().padEnd(long)].map((letter) =>
      el('span', { textContent: letter === ' ' ? '\u00a0' : letter }),
    ),
  )
}

export function openStation(shop: Shop, chosen?: string) {
  const { context } = shop
  const { guide, me } = context
  const found = journeys(shop, 'train')
  if (!found) return
  const { from, ways } = found
  const pick = ways.find(({ id }) => id === chosen) ?? ways[0]
  const longest = (all: string[]) => Math.max(...all.map((words) => words.length))
  const [names, places] = [
    longest(ways.map(({ name }) => name)),
    longest(ways.map((way) => way.in)),
  ]

  const train = (way: Journey) => {
    const press = keep(
      el(
        'button',
        { type: 'button', onclick: () => openStation(shop, way.id) },
        flaps(way.name, names),
        flaps(way.in, places),
        flaps(`${way.cost || 'Paid'}`, 3),
        el('span', { className: 'choose', textContent: way === pick ? 'Chosen' : 'Choose' }),
      ),
      `train-${way.id}`,
    )
    press.setAttribute(
      'aria-label',
      `${way.name}, ${way.in}, ${way.paid ? 'already paid for' : coins(way.cost)}`,
    )
    press.setAttribute('aria-pressed', `${way === pick}`)
    return el('li', {}, press)
  }

  const bus = pick && guide.overland(pick.map, from.map)
  const ticket =
    pick &&
    el(
      'section',
      { className: 'till ticket', ariaLabel: 'Your ticket' },
      el('div', { className: 'scenery' }, viewOf(context, pick.id)),
      el(
        'div',
        { className: 'words' },
        el('p', { className: 'single', textContent: 'Single' }),
        el('h3', { ariaLabel: `${from.name} to ${pick.name}` }, from.name, icon('to'), pick.name),
        text(`${pick.km}. ${pick.about}`),
        bus && soft('The bus goes there too. It’s free, from any stop.'),
      ),
      el(
        'div',
        { className: 'stub' },
        pick.paid ? text('Paid for') : price(pick.cost),
        setOff(pick, 'Take the train'),
        pick.need
          ? toGo(pick.need)
          : soft(`That leaves you ${(me.coins - pick.cost).toLocaleString('en-GB')}`),
      ),
    )

  openStore(
    shop,
    {
      id: 'station',
      name: 'Station',
      line: `Any train, anywhere on the line, for ${coins(guide.world.prices.train ?? 0)}.`,
      till: ticket,
    },
    [
      el(
        'section',
        { className: 'board', ariaLabel: 'Departures' },
        el(
          'div',
          { className: 'heads', ariaHidden: 'true' },
          el('span', { textContent: `Trains from ${from.name}` }),
          el('span', { textContent: 'In' }),
          el('span', { textContent: 'Coins' }),
        ),
        el('ul', {}, ...ways.map(train)),
      ),
      routeMap(context, {
        from,
        to: ways.map((way) => ({ ...way, chosen: way === pick })),
        by: 'l',
        all: true,
        words: `A map of the railway from ${from.name}${pick ? ` to ${pick.name}, ${pick.km}` : ''}`,
      }),
    ],
  )
}
