import { SPECIES_TIMES } from '../play/desk.ts'
import type { SignedIn } from '../server/app.ts'
import { ApiError, problemOf } from './api.ts'
import { type Context, linkTo } from './context.ts'
import { button, el } from './dom.ts'
import { profile, profileForm } from './profile.ts'
import { guestKey } from './providers/direct.ts'
import { chooseForMe, level, levelOf, MOST } from './quality.ts'
import {
  ACTIONS,
  change,
  FIXED,
  keyFor,
  keyName,
  rebind,
  resetKeys,
  type Settings,
  settings,
} from './settings.ts'
import type { Sheet } from './sheet.ts'
import { sample } from './sound.ts'

const text = (words: string, className = '') => el('p', { textContent: words, className })
const heading = (words: string) => el('h3', { textContent: words })

/** Help, settings and credits */
export function createOptions(context: Context, sheet: Sheet) {
  const { provider } = context
  /** With no account, so the key to their game is theirs to look after */
  const alone = provider.id === 'direct'
  type Switch = 'run' | 'arrow'
  const toggle = (name: Switch, words: string) => {
    const input = el('input', { type: 'checkbox', checked: settings[name] })
    input.onchange = () => change({ [name]: input.checked })
    return el('label', { className: 'check' }, input, ` ${words}`)
  }
  function choice<Name extends 'motion' | 'text'>(
    name: Name,
    words: string,
    options: [Settings[Name], string][],
  ) {
    const select = el(
      'select',
      { onchange: () => change({ [name]: select.value }) },
      ...options.map(([value, label]) => el('option', { value, textContent: label })),
    )
    select.value = settings[name]
    return el('label', { className: 'check' }, `${words} `, select)
  }

  function openSettings(back?: () => void) {
    const again = () => openSettings(back)
    const slider = (name: 'volume' | 'music' | 'ambience' | 'effects', words: string) => {
      const shown = () => (settings[name] ? `${settings[name]}%` : 'Off')
      const input = el('input', { type: 'range', min: '0', max: '100', step: '5' })
      input.value = String(settings[name])
      const value = el('output', { textContent: shown() })
      const tell = () => {
        value.textContent = shown()
        input.setAttribute('aria-valuetext', shown())
      }
      tell()
      input.oninput = () => {
        change({ [name]: Number(input.value) })
        tell()
      }
      // Let go of it to hear what it does
      input.onchange = () => sample(name === 'volume' ? 'effects' : name)
      return el('label', { className: 'volume' }, el('span', { textContent: words }), input, value)
    }

    const graphics = () => {
      const input = el('input', { type: 'range', min: '1', max: String(MOST), step: '1' })
      const value = el('output')
      const words = text('', 'soft')
      const who = text('', 'soft')
      const choose = button('Choose for me', () => {
        chooseForMe()
        tell()
        input.focus()
      })
      const tell = () => {
        const { name, words: about } = levelOf(level())
        input.value = String(level())
        input.setAttribute('aria-valuetext', name)
        value.textContent = name
        words.textContent = about
        who.textContent = settings.quality
          ? 'You chose this. Photos always come out the same.'
          : 'Chosen for your device. It goes down a step if the game can’t keep up. Photos always come out the same.'
        choose.hidden = !settings.quality
      }
      tell()
      input.oninput = () => {
        change({ quality: Number(input.value) })
        tell()
      }
      const label = el('span', { textContent: 'Graphics quality' })
      return [el('label', { className: 'volume quality' }, label, input, value), words, who, choose]
    }

    const keyRow = (id: string, name: string) => {
      const set = el('button', { type: 'button', className: 'key-button', textContent: keyFor(id) })
      set.setAttribute('aria-label', `${name}: ${keyFor(id)}. Change it`)
      set.onclick = () => {
        set.textContent = 'Press a key'
        const hands = new AbortController()
        const { signal } = hands
        const cancel = () => {
          hands.abort()
          set.textContent = keyFor(id)
        }
        set.addEventListener(
          'keydown',
          (event) => {
            event.preventDefault()
            event.stopPropagation()
            if (event.code === 'Escape' || event.code === 'Tab') return cancel()
            const code = event.code === 'ShiftRight' ? 'ShiftLeft' : event.code
            if (FIXED.includes(code) || !code) {
              set.textContent = `${keyName(code)} is taken`
              return
            }
            hands.abort()
            change({ keys: rebind(settings.keys, id, code) })
            again()
          },
          { signal },
        )
        set.addEventListener('blur', cancel, { signal })
      }
      return el('li', {}, el('span', { textContent: name }), set)
    }

    sheet.open(
      'Settings',
      [
        ...(context.who.own ? naming() : []),
        heading('Sound'),
        slider('volume', 'Everything'),
        slider('music', 'Music'),
        slider('ambience', 'Nature and weather'),
        slider('effects', 'Footsteps, coins and kit'),
        text('Birds you can find sing louder as you get closer, so nature helps you look.', 'soft'),
        heading('Playing'),
        toggle('run', `Always run, and hold ${keyFor('run')} to walk`),
        toggle('arrow', 'Point an arrow at the nearest thing to find'),
        heading('Screen'),
        ...graphics(),
        choice('text', 'Text size', [
          ['normal', 'Normal'],
          ['large', 'Large'],
          ['largest', 'Largest'],
        ]),
        choice('motion', 'Movement', [
          ['system', 'The same as your device'],
          ['less', 'Less'],
          ['full', 'All of it'],
        ]),
        heading('Keys'),
        text(
          'Arrow keys always walk, and Escape opens this menu. If a key’s in use, the two swap.',
          'soft',
        ),
        ...[...new Set(ACTIONS.map(({ group }) => group))].map((group) =>
          el(
            'section',
            { className: 'keys' },
            el('h4', { textContent: group }),
            el(
              'ul',
              {},
              ...ACTIONS.filter((each) => each.group === group).map(({ id, name }) =>
                keyRow(id, name),
              ),
            ),
          ),
        ),
        button('Put the keys back as they were', () => {
          resetKeys()
          again()
        }),
        heading('Your game'),
        ...(alone ? saveKey() : []),
        ...deleting(),
      ],
      { back, icon: 'cog' },
    )
  }

  function naming(): HTMLElement[] {
    const note = text('', 'soft')
    note.setAttribute('role', 'status')
    const form = profileForm(context.who, 'Save', () => {
      note.textContent = 'Saved.'
    })
    form.oninput = () => {
      note.textContent = ''
    }
    return [heading('Your profile'), form, note]
  }

  /** Someone playing without Life can take their game to another browser with this. */
  function saveKey(): HTMLElement[] {
    const note = text('', 'soft')
    note.setAttribute('role', 'status')
    const copy = button('Copy my save key', async () => {
      try {
        await navigator.clipboard.writeText(guestKey.get() ?? '')
        note.textContent = 'Copied. Anyone with it can play your game, so keep it to yourself.'
      } catch {
        note.textContent = 'Your browser didn’t allow that.'
      }
    })
    const field = el('input', {
      type: 'text',
      placeholder: 'Paste a save key',
      autocomplete: 'off',
    })
    field.setAttribute('aria-label', 'Save key')
    const use = button('Use it', async () => {
      try {
        const { me, key = '' } = await context.api.call<SignedIn>('session', {
          provider: 'direct',
          key: field.value.trim(),
        })
        if (!me) throw new ApiError('no_save')
        guestKey.set(key)
        location.reload()
      } catch (error) {
        note.textContent =
          error instanceof ApiError && error.code === 'no_save'
            ? 'There’s no game for that key.'
            : problemOf(error)
      }
    })
    return [
      text(
        'Your game is saved for this browser. If you clear its data you’ll lose the way back, so copy your save key somewhere safe. It opens your game in any other browser too.',
      ),
      el('div', { className: 'links' }, copy, field, use),
      note,
    ]
  }

  function deleting(): HTMLElement[] {
    const sure = button(
      'Yes, delete my game',
      async () => {
        try {
          await context.api.call('delete', { sure: true })
          if (alone) guestKey.forget()
          if (context.who.own) profile.forget()
          location.reload()
        } catch (error) {
          context.tell(problemOf(error))
        }
      },
      'danger',
    )
    sure.hidden = true
    const ask = button('Delete my game', () => {
      sure.hidden = false
      ask.hidden = true
      sure.focus()
    })
    return [
      text(
        `We keep your game and its photos so that you can carry on. Deleting takes everything, and it can’t be undone.${provider.scores ? ` Scores you’ve sent stay on ${provider.scores.at}.` : ''}`,
      ),
      el('div', { className: 'links' }, ask, sure),
    ]
  }

  function openHelp(back?: () => void) {
    const part = (title: string, ...words: string[]) => [
      heading(title),
      ...words.map((each) => text(each)),
    ]
    sheet.open(
      'How to play',
      [
        ...part(
          'Getting about',
          'On a phone, put your thumb anywhere on the map and drag. The further you push, the faster you go, and right out to the edge you run. You can hold and drag with a mouse too.',
          'Press an animal, a sign or the water when you’re near it to use it.',
        ),
        ...part(
          'Finding animals',
          'A map looks empty when you arrive. Look for yellow marks over long grass, tracks and trees, then walk up slowly. Orange marks are for your quest. An arrow at the edge of the screen points to the nearest.',
          'Running scares animals, and so does getting too close. A ? means one is nervous, and a ! means it’s about to go. Stand still and it takes much longer to go. Back away and it calms down.',
        ),
        ...part(
          'The wind',
          'The wind vane by the little map points to where the wind’s coming from, and your scent goes the other way. Keep an animal on the side it points to, and it notices you later.',
        ),
        ...part(
          'The weather',
          'It’s the same for everyone in a place, and it’s written under the time. A strong wind carries your scent further but hides your footsteps. Rain, snow and fog all make it easier to get close.',
        ),
        ...part(
          'Taking photos',
          'Raise your camera, put the animal in the middle and fill the frame. Bigger, clearer and rarer photos are all worth more, but you’ll only find out how much at a picture desk.',
          `Getting closer makes an animal bigger in your photo, and so does zooming in. ${keyFor('turn')} turns the camera on its side. If a tree or a building’s in the way, get under it or behind it too, and you’ll see past it.`,
          'Your first photo of a species pays a bonus. Later ones pay less, but every new animal counts, and so does every new group in one photo. The very same animals again don’t. Taking each one alone and then together pays the most, if they’ll stay for it.',
        ),
        ...part(
          'Selling photos',
          `Every picture desk has a list of what it wants, which pays up to ${SPECIES_TIMES} times as much. There’s a new one every game day, and each country has its own, so it can pay to wait or to travel.`,
        ),
        ...part(
          'Birds and fish',
          'Bigger birds are easy to see on the ground. Small ones sing from the treetops and the water’s edge, where you’ll see a note over them. Go nearer, raise your binoculars and hold the bird in the ring. Then switch to your camera without moving.',
          'With a rod, you can fish wherever there are rings on the water. Cast, and in a few seconds a fish comes up. Then take a photo of yourself holding it: get you both in, or go close on the fish. A stronger rod finds bigger fish.',
        ),
        ...part(
          'Towns',
          'To go into a shop, walk up to its door, then push up again.',
          'Boots and jackets only work while you’re wearing them. Put them on in your kit.',
        ),
        ...part(
          'Time',
          'A day lasts 24 minutes. Animals move on every six hours of it, and some only come out at night. You can wait whenever you like, from the menu.',
        ),
        ...part(
          'Keys',
          `${['up', 'left', 'down', 'right'].map(keyFor).join(', ')} or the arrow keys walk, and ${keyFor('run')} runs. 1 to 8 use what’s in your slots. ${keyFor('camera')} raises your camera, ${keyFor('shutter')} takes the photo and ${keyFor('use')} uses whatever’s in reach. ${keyFor('kit')} opens your kit, ${keyFor('quests')} your quests, ${keyFor('guide')} your guidebook, ${keyFor('album')} your album, ${keyFor('awards')} your achievements, ${keyFor('map')} a bigger map of where you are and Escape the menu, which has the world map. You can change them in the settings.`,
        ),
      ],
      { back, icon: 'help' },
    )
  }

  function openCredits(back?: () => void) {
    const link = (name: string, url: string) => linkTo(provider, name, url)
    sheet.open(
      'Credits',
      [
        text(
          'Far Afield is free and open source. Outlines come from Natural Earth. Landscapes come from Ecoregions2017 under CC BY 4.0, and we changed them to make our maps. We checked every species against GBIF. Facts to read come from Wikipedia under CC BY-SA 4.0, shortened, and conservation statuses come from the IUCN Red List through GBIF. Your browser asks them when you press Learn more, so they see your IP address. Headings are in National Park, under the SIL Open Font License.',
        ),
        el(
          'div',
          { className: 'links' },
          link('Source code', 'https://github.com/lukeocodes/life-games'),
          link('Natural Earth', 'https://www.naturalearthdata.com'),
          link('Ecoregions2017', 'https://ecoregions.appspot.com'),
          link('CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/'),
          link('GBIF', 'https://www.gbif.org'),
          link('Wikipedia', 'https://en.wikipedia.org'),
          link('CC BY-SA 4.0', 'https://creativecommons.org/licenses/by-sa/4.0/'),
          link('National Park', 'https://nationalparktypeface.com'),
        ),
      ],
      { back, icon: 'credits' },
    )
  }

  return { openSettings, openHelp, openCredits }
}
