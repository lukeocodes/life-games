import type { Looks } from '../play/save.ts'
import type { Acted } from '../server/app.ts'
import { problemOf } from './api.ts'
import type { Context } from './context.ts'
import { button, el } from './dom.ts'
import { portrait, wardrobe } from './panels.ts'
import type { Sheet } from './sheet.ts'

/** A line about starting in each town */
const TOWNS: Record<string, string> = {
  'GB-ENG-T1': 'Hedgehogs, foxes and woodland birds on the edge of the Weald.',
  'GB-NIR-T1': 'Mountains, coast and loughs on the doorstep.',
  'GB-SCT-T1': 'Red deer in the hills, and seabirds along the Forth.',
  'GB-SCT-T2': 'Puffins, otters and orcas, on islands with no road off.',
  'GB-WLS-T1': 'Red kites and river valleys below Bannau Brycheiniog.',
  'KE-T1': 'Forest monkeys nearby, and the savanna a bus ride away.',
  'KE-T2': 'Coral reefs, coast forest and the Indian Ocean.',
}

/** The first few minutes: what the game is, who they are, and where they start. */
export function begin(context: Omit<Context, 'me'>, sheet: Sheet): Promise<Acted> {
  const { api, guide } = context
  const looks: Looks = {}
  return new Promise((resolve) => {
    let started = false
    const closed = () => {
      // There's no game behind this yet, so it comes straight back
      if (!started) queueMicrotask(welcome)
    }
    const open = (title: string, children: Parameters<Sheet['open']>[1], back?: () => void) =>
      sheet.open(title, children, back ? { back, closed } : { closed })

    function welcome() {
      open('Welcome to Far Afield', [
        el('div', { className: 'mirror' }, portrait(looks)),
        el('p', {
          textContent:
            'You’re a wildlife photographer with a simple camera, a hundred coins and a lot of ground to cover. Find animals in the UK and Kenya, photograph them, and sell your pictures to pay for better kit and longer journeys.',
        }),
        el('p', {
          textContent: 'It’s free, there’s nothing to buy with real money, and it saves as you go.',
        }),
        button('Make your character', character, 'main'),
      ])
    }

    function character() {
      let picture = portrait(looks)
      open(
        'Make your character',
        [
          el(
            'div',
            { className: 'mirror' },
            picture,
            button('Choose where to start', town, 'main'),
          ),
          el('p', {
            className: 'soft',
            textContent: 'You can change any of this at home, whenever you like.',
          }),
          wardrobe(looks, () => {
            const next = portrait(looks)
            picture.replaceWith(next)
            picture = next
          }),
        ],
        welcome,
      )
    }

    function town() {
      const problem = el('p', { className: 'problem' })
      const choose = async (id: string) => {
        for (const each of document.querySelectorAll<HTMLButtonElement>('.sheet .routes button'))
          each.disabled = true
        try {
          const answer = await api.call<Acted>('start', { town: id, looks })
          started = true
          sheet.close()
          resolve(answer)
        } catch (error) {
          for (const each of document.querySelectorAll<HTMLButtonElement>('.sheet .routes button'))
            each.disabled = false
          problem.textContent = problemOf(error)
        }
      }
      const countries = guide.world.places.filter(({ open }) => open).reverse()
      open(
        'Where do you want to start?',
        [
          el('p', { className: 'soft', textContent: 'You can travel to all of them later.' }),
          problem,
          ...countries.flatMap((place) => [
            el('h3', { textContent: place.name }),
            el(
              'ul',
              { className: 'routes' },
              ...guide.world.towns
                .filter(({ id }) => guide.placeOf(id) === place.id)
                .map(({ id, name }) =>
                  el(
                    'li',
                    {},
                    el(
                      'div',
                      {},
                      el('strong', { textContent: name }),
                      el('p', { className: 'soft', textContent: TOWNS[id] ?? '' }),
                    ),
                    button(`Start in ${name}`, () => void choose(id), 'main'),
                  ),
                ),
            ),
          ]),
        ],
        character,
      )
    }

    welcome()
  })
}
