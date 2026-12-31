import { whereIs } from '../play/data.ts'
import type { Quest } from '../play/quests.ts'
import { waysFrom, wayWords } from '../play/ways.ts'
import type { Context } from './context.ts'
import { button, count, el } from './dom.ts'
import type { Sheet } from './sheet.ts'

const text = (words: string, className = '') => el('p', { textContent: words, className })

/** How to get to a quest's next step from here, or nothing if they're there */
export function wayTo({ guide, me }: Context, place: string): string {
  if (place === me.place) return ''
  const way = waysFrom(guide, me.place, me).get(place)
  return way ? wayWords(guide, way) : ''
}

/** What they're following, or what they could follow next, and what they've finished */
export function createQuests(context: Context, sheet: Sheet) {
  const { guide } = context
  const pays = ({ pay, tickets }: Quest) =>
    `Pays ${count(pay, 'coin')}${tickets.length ? '. Your journey’s paid for' : ''}`

  function open() {
    const { quest } = context.me
    const { now, offers, log } = quest
    const ask = async (body: object) => {
      await context.act('lead', body)
      open()
    }
    sheet.open(
      'Quests',
      [
        now &&
          el(
            'section',
            { className: 'card quest' },
            el('h3', { textContent: now.title }),
            text(now.story),
            el(
              'ol',
              { className: 'quest-steps' },
              ...now.steps.map(({ words, place }, i) => {
                const way = i === now.step ? wayTo(context, place) : ''
                const item = el(
                  'li',
                  {},
                  words,
                  way && el('span', { className: 'soft', textContent: way }),
                )
                if (i < now.step) item.className = 'done'
                if (i === now.step) item.setAttribute('aria-current', 'step')
                return item
              }),
            ),
            text(pays(now), 'soft'),
            now.theme !== 'opening' && button('Drop this one', () => void ask({})),
          ),
        !now && text('Where next? Pick one to follow. The others go to somebody else.'),
        ...offers.map((offer) =>
          el(
            'section',
            { className: 'card quest' },
            el('h3', { textContent: offer.title }),
            text(offer.story),
            text(
              [
                whereIs(guide, offer.steps[0]?.place ?? '')?.name,
                wayTo(context, offer.steps[0]?.place ?? ''),
              ]
                .filter(Boolean)
                .join('. '),
              'soft',
            ),
            text(pays(offer), 'soft'),
            button('Follow this one', () => void ask({ follow: offer.id }), 'main'),
          ),
        ),
        !now && offers.length > 0 && button('Ask for different ones', () => void ask({})),
        log.length > 0 && el('h3', { textContent: `Finished: ${quest.done}` }),
        log.length > 0 &&
          el(
            'ul',
            { className: 'shop' },
            ...log
              .toReversed()
              .map(({ title, place }) =>
                el(
                  'li',
                  {},
                  el('strong', { textContent: title }),
                  el('span', { className: 'soft', textContent: whereIs(guide, place)?.name ?? '' }),
                ),
              ),
          ),
      ],
      { icon: 'quests' },
    )
  }
  return open
}
