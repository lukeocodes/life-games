import type { Acted } from '../device/saves.ts'
import { startersIn } from '../play/clothes.ts'
import type { Looks } from '../play/save.ts'
import { problemOf } from './api.ts'
import type { Context } from './context.ts'
import { button, el } from './dom.ts'
import { maker, startIn } from './maker.ts'
import { portrait } from './portrait.ts'
import { profileForm } from './profile.ts'
import { moveTo } from './providers/direct.ts'
import type { Sheet } from './sheet.ts'

/** The first few minutes: what the game is, who they are, and where they start. */
export function begin(
  context: Omit<Context, 'me'>,
  sheet: Sheet,
  /** They have other games, so they might change their mind about a new one */
  hasOthers: boolean,
): Promise<Acted> {
  const { api, home, guide, who } = context
  const looks: Looks = startIn(startersIn(guide.world.kit)[0])
  return new Promise((resolve) => {
    let started = false
    const closed = () => {
      // There's no game behind this yet, so it comes straight back
      if (!started) queueMicrotask(welcome)
    }
    const open = (title: string, children: Parameters<Sheet['open']>[1], back?: () => void) =>
      sheet.open(title, children, { back, closed, wide: true })

    function welcome() {
      open('Welcome to Far Afield', [
        el('div', { className: 'mirror' }, portrait(looks)),
        el('p', {
          textContent: `${who.own ? '' : `Hello, ${who.name}. `}You’re a wildlife photographer with a simple camera, a hundred coins and a lot of ground to cover. Find animals in the UK and Kenya, photograph them, and sell your pictures to pay for better kit and longer journeys.`,
        }),
        el('p', {
          textContent: 'It’s free, there’s nothing to buy with real money, and it saves as you go.',
        }),
        who.own
          ? button('Make your profile', naming, 'main')
          : button('Make your character', character, 'main'),
        // Nothing's been kept yet, so the title comes back with the games they had
        hasOthers && button('Back to your games', () => location.reload()),
      ])
    }

    /** Only for someone playing on their own. Anyone who signed in brought a name with them. */
    function naming() {
      open(
        'Make your profile',
        [
          el('p', { textContent: 'What should we call you?' }),
          profileForm(who, 'Make your character', character),
          el('p', {
            className: 'soft',
            textContent:
              'Other players see it on the leaderboard, so a nickname is best. There’s no account, email or password, and you can change your name later in the settings.',
          }),
          button('I already have a game', returning),
        ],
        welcome,
      )
    }

    /** Get back a game from another device, or from before this browser forgot it. */
    function returning() {
      const field = el('input', { type: 'text', autocomplete: 'off', spellcheck: false })
      const problem = el('p', { className: 'problem' })
      problem.setAttribute('role', 'status')
      const form = el(
        'form',
        { className: 'profile', noValidate: true },
        el('label', {}, 'Your save key', field),
        problem,
        button('Get my game', () => form.requestSubmit(), 'main'),
      )
      form.onsubmit = (event) => {
        event.preventDefault()
        problem.textContent = 'Looking for your game…'
        moveTo(api, field.value).catch((error) => {
          problem.textContent = problemOf(error)
        })
      }
      open(
        'Get your game back',
        [
          el('p', {
            textContent:
              'On the device you played on before, open the menu, then Backup and restore. Your save key is there.',
          }),
          form,
        ],
        naming,
      )
    }

    function character() {
      open(
        'Make your character',
        [maker(context, looks, [button('Choose where to start', town, 'main')])],
        who.own ? naming : welcome,
      )
    }

    function town() {
      const problem = el('p', { className: 'problem' })
      const choose = async (id: string) => {
        for (const each of document.querySelectorAll<HTMLButtonElement>('.sheet .routes button'))
          each.disabled = true
        try {
          const answer = await home.begin({ town: id, looks })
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
                      el('p', {
                        className: 'soft',
                        textContent: guide.world.views.find((view) => view.id === id)?.about ?? '',
                      }),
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
