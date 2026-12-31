import { GROUP_TIMES, SPECIES_TIMES, timesFor, wantsAt } from '../../play/desk.ts'
import { jobsOn, type Photo, progressOfJob, worthOf } from '../../play/save.ts'
import type { AnimalSeed } from '../../seeds/types.ts'
import { button, count, el } from '../dom.ts'
import { play } from '../sound.ts'
import { coins, heading, keep, openStore, pills, price, type Shop, soft, text } from './pieces.ts'
import { animal, photo as printOf } from './views.ts'

const SORTS = { best: 'Best price', newest: 'Newest' }
/** As many as there's room to look through */
const SHOWN = 24
const names = new Intl.ListFormat('en-GB')

/** Photos that have been fetched, by their number. A save only knows what's in each. */
const fetched = new Map<number, Photo>()
/** At most this many pages, for anyone who has kept a few photos for a very long time */
const PAGES = 4

/** Get the photos with these numbers. They come in pages, from the newest back. */
async function fetchPhotos({ api }: Shop['context'], numbers: number[]) {
  const lacking = () => numbers.filter((n) => !fetched.has(n))
  let before = Math.max(...lacking()) + 1
  for (let page = 0; page < PAGES && lacking().length; page++) {
    const { photos } = await api.call<{ photos: Photo[] }>('photos', { before })
    for (const each of photos) fetched.set(each.n, each)
    const next = Math.max(...lacking().filter((n) => n < before)) + 1
    before = Math.min(next, before - 1)
    if (before < 2 || !photos.length) return
  }
}

type Desk = Shop & {
  /** Show them what came out of the developing tank */
  developed: (photos: Photo[], back: () => void) => void
}

export function openDesk(shop: Desk, sort: keyof typeof SORTS = 'best') {
  const { context } = shop
  const { guide, me, drawings } = context
  const again = () => openDesk(shop, sort)
  const place = guide.placeOf(me.place)
  const here = guide.animalsIn(place)
  const wants = wantsAt(context.now(), guide.world.minutesPerGameDay, place, here)
  const times = (id: string) => timesFor(wants, guide.animals.get(id))
  const sell = async (n?: number) => {
    const sold = await context.act('sell', { n, list: wants.list })
    if (sold) {
      const words = `Sold ${count(sold.photos, 'photo')} for ${coins(sold.total)}`
      context.tell(words)
      context.log.add(words, 'good')
      play('coins')
    }
    again()
  }

  const pinned = (name: string, by: number, picture: Node | undefined) =>
    el(
      'li',
      {},
      el('div', {}, picture),
      el('strong', { textContent: name }),
      el('span', { className: 'times', textContent: `pays ×${by}` }),
    )
  const left = Math.max(1, Math.ceil((wants.until - context.now()) / 60_000))
  const one = here.find(({ group }) => group === wants.group)
  const wanted = el(
    'section',
    { className: 'wanted' },
    el('div', { className: 'row' }, heading('Wanted today'), text(`New list in ${left} min`)),
    el(
      'ul',
      {},
      ...wants.species
        .map((id) => guide.animals.get(id))
        .filter((each): each is AnimalSeed => Boolean(each))
        .map((each) => pinned(each.name, SPECIES_TIMES, animal(each, drawings))),
      pinned(
        `Any ${wants.group.toLowerCase()}`,
        GROUP_TIMES,
        one && animal(one, drawings, '#8d3a28'),
      ),
    ),
  )

  const jobs = el(
    'section',
    { className: 'jobs-note' },
    heading('Today’s jobs'),
    el(
      'ul',
      {},
      ...jobsOn(me.today.day, guide.world.jobs, me.kit).map((job) => {
        const [done, all] = progressOfJob(job, me.today)
        const bar = el(
          'div',
          { className: 'steps', role: 'img', ariaLabel: `${done} of ${all} done` },
          ...Array.from({ length: all }, (_, i) =>
            el('span', { className: i < done ? 'done' : '' }),
          ),
        )
        return el('li', {}, el('span', { textContent: job.text }), price(job.pay), bar)
      }),
    ),
  )

  // Each is priced as if it's the only one they sell
  const photos = me.unsold.map((photo) => ({
    photo,
    paid: worthOf({ unsold: [photo], today: me.today }, times).prices[0],
  }))
  if (sort === 'best') photos.sort((a, b) => (b.paid?.coins ?? 0) - (a.paid?.coins ?? 0))
  else photos.sort((a, b) => b.photo.n - a.photo.n)
  const later: [n: number, show: () => boolean][] = []
  const card = ({ photo, paid }: (typeof photos)[number]) => {
    const name = names.format(photo.seen.map(([id]) => guide.animals.get(id)?.name ?? id))
    const by = Math.max(...photo.seen.map(([id]) => times(id)))
    const { first = 0, base = 0, coins: worth = 0 } = paid ?? {}
    const why = [
      by > 1 && `Usually ${(base + first).toLocaleString('en-GB')}`,
      first > 0 && `${first} extra for a first`,
    ].filter(Boolean)
    const press = keep(
      button('Sell', () => void sell(photo.n)),
      `sell-${photo.n}`,
    )
    press.append(price(worth))
    press.setAttribute('aria-label', `Sell ${name} for ${coins(worth)}`)
    const frame = el(
      'div',
      { className: 'shot' },
      by > 1 && el('span', { textContent: `Wanted ×${by}` }),
    )
    const show = () => {
      const whole = fetched.get(photo.n)
      if (whole) frame.prepend(printOf(context, whole, name))
      return Boolean(whole)
    }
    if (!show()) later.push([photo.n, show])
    return el(
      'li',
      {},
      frame,
      el('strong', { textContent: name }),
      soft(why.join(', ') || 'The usual price'),
      photos.length > 1 && press,
    )
  }

  const { shots } = me.film
  const develop = async () => {
    const done = await context.act('develop')
    if (done) shop.developed(done.developed, again)
    else again()
  }
  const film =
    shots > 0 &&
    el(
      'section',
      { className: 'film' },
      el(
        'div',
        {},
        heading(`${count(shots, 'photo')} on film`),
        text('Developing is free, and it finishes the roll.'),
      ),
      button('Develop them', () => void develop(), 'main'),
    )

  const all = photos.length
  const each = all === 1 ? 'it' : all === 2 ? 'both' : `all ${all}`
  const till =
    all > 0
      ? el(
          'footer',
          { className: 'till' },
          soft(
            'Every photo stays in your album. Hold on to one if you think it’ll be wanted another day.',
          ),
          keep(
            button(
              `Sell ${each} for ${coins(worthOf(me, times).total)}`,
              () => void sell(),
              'main',
            ),
            'sell-all',
          ),
        )
      : undefined

  openStore(
    shop,
    {
      id: 'picture',
      name: 'Picture desk',
      line: 'We buy photos. Some are worth more today.',
      till,
    },
    [
      wanted,
      el(
        'section',
        { className: 'to-sell' },
        film,
        el(
          'div',
          { className: 'row' },
          heading(all ? `${count(all, 'photo')} to sell` : 'Nothing to sell yet'),
          all > 1 && pills('Order', SORTS, sort, (id) => openDesk(shop, id)),
        ),
        all > 0
          ? el('ul', {}, ...photos.slice(0, SHOWN).map(card))
          : text(
              'Take a good photo of anything wild and it’ll be here, ready to sell. The first one of each species pays a bonus.',
            ),
        all > SHOWN && soft(`And ${count(all - SHOWN, 'more photo')}.`),
        all > 0 &&
          soft(
            'After the first of a species, each new animal and each new group pays a little, and the very same ones pay nothing twice.',
          ),
      ),
      jobs,
    ],
  )
  // They can sell without the pictures, so nothing waits for them
  if (later.length)
    void fetchPhotos(
      context,
      later.map(([n]) => n),
    )
      .catch(() => {})
      .then(() => {
        for (const [, show] of later) show()
      })
}
