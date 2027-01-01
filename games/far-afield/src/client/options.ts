import { SPECIES_TIMES } from '../play/desk.ts'
import { problemOf } from './api.ts'
import { type Context, linkTo } from './context.ts'
import { button, el } from './dom.ts'
import { profile, profileForm } from './profile.ts'
import { chooseForMe, level, levelOf, MOST } from './quality.ts'
import { hasVimium } from './reach.ts'
import {
  ACTIONS,
  change,
  codeOf,
  isFixed,
  keyFor,
  keyName,
  rebind,
  resetKeys,
  type Settings,
  second,
  settings,
} from './settings.ts'
import type { Sheet } from './sheet.ts'
import { sample } from './sound.ts'

const text = (words: string, className = '') => el('p', { textContent: words, className })
const heading = (words: string) => el('h3', { textContent: words })

/** Help, settings and credits */
export function createOptions(context: Context, sheet: Sheet) {
  const { provider } = context
  type Switch = 'arrow' | 'labels'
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

    const keyButton = (id: string, name: string, which: string) => {
      const shown = () => keyFor(id) || 'Add'
      const set = el('button', { type: 'button', className: 'key-button', textContent: shown() })
      set.classList.toggle('none', !keyFor(id))
      set.dataset.keep = id
      set.setAttribute(
        'aria-label',
        keyFor(id) ? `${name}${which}: ${keyFor(id)}. Change it` : `${name}${which}. Add one`,
      )
      set.onclick = () => {
        set.textContent = 'Press a key'
        const hands = new AbortController()
        const { signal } = hands
        const cancel = () => {
          hands.abort()
          set.textContent = shown()
        }
        set.addEventListener(
          'keydown',
          (event) => {
            const code = codeOf(event)
            if (code === 'Tab') return cancel()
            event.preventDefault()
            event.stopPropagation()
            // Still holding the one that pressed this
            if (event.repeat) return
            const keys = isFixed(code) ? undefined : rebind(settings.keys, id, code)
            if (!keys) {
              set.textContent = `${keyName(code) || 'That'} is taken`
              return
            }
            hands.abort()
            change({ keys })
            again()
          },
          { signal },
        )
        set.addEventListener('blur', cancel, { signal })
      }
      return set
    }
    const keyRow = (id: string, name: string) =>
      el(
        'li',
        {},
        el('span', { textContent: name }),
        keyButton(id, name, ''),
        keyButton(second(id), name, ', second key'),
      )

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
          'Everything in the game has a key, and you can change them all. Press one here, then the key you want, or Tab to leave it. If that key’s in use, the two swap. Anything can have a second key.',
          'soft',
        ),
        ...(hasVimium()
          ? [
              text(
                'You have Vimium. While you walk, every key here works. In a screen like this one Vimium has the letters first: the arrows, Enter and Escape still work, its F shows a key on everything, and its X closes the tab.',
                'soft',
              ),
            ]
          : []),
        toggle('labels', `Show a key on everything in a screen (${keyFor('labels')})`),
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

  function deleting(): HTMLElement[] {
    const sure = button(
      'Yes, delete this game',
      async () => {
        try {
          await context.home.remove()
          if (provider.games) provider.games.forget()
          else if (context.who.own) profile.forget()
          location.reload()
        } catch (error) {
          context.tell(problemOf(error))
        }
      },
      'danger',
    )
    sure.hidden = true
    const ask = button('Delete this game', () => {
      sure.hidden = false
      ask.hidden = true
      sure.focus()
    })
    return [
      text(
        `Deleting takes this game and its photos off this device and out of the cloud, and it can’t be undone. Any other games you have stay.${provider.scores ? ` Scores you’ve sent stay on ${provider.scores.at}.` : ''}`,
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
          'On a phone, put your thumb anywhere on the map and drag. Everyone walks at the same speed.',
          `On a computer, walk with ${['up', 'left', 'down', 'right'].map(keyFor).join(', ')} or whichever keys you choose in the settings. You never need a mouse.`,
          `Press an animal, a sign or the water when you’re near it to use it, or press ${keyFor('use')}.`,
          `A bicycle goes twice as fast, anywhere but in a town or city. The outdoor shop sells them. Get on and off with its slot, or with ${keyFor('bike')}.`,
        ),
        ...part(
          'Finding animals',
          'A map looks empty when you arrive. Look for grass and trees that rustle, tracks, and splashes, then walk up slowly. Once you’re near, a small badge shows what it might be. An orange one is for your quest, and a faint one needs kit you don’t have yet. An arrow at the edge of the screen points to the nearest thing you have the kit for.',
          'Big animals can be seen from a long way off, and small ones only once you’re close. Big ones want more room too, and small ones let you nearer.',
          'Cycling scares animals, and so does getting too close. A ? means one is nervous, and a ! means it’s about to go. Stand still and it takes much longer to go. Back away and it calms down.',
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
          'Bigger birds are easy to see on the ground. Small ones sing from the treetops and the water’s edge, where you’ll see a bird’s badge. Go nearer, raise your binoculars and hold the bird in the ring. Then switch to your camera without moving.',
          'With a rod, you can fish wherever there are rings on the water. Cast, and wait. It can take a while, and rarer fish take longer. Sometimes nothing bites, so cast again. You can catch all the fish in one place, and it’s a couple of days before there are more, so move along and look for other rings. When you catch one, take a photo of yourself holding it: get you both in, or go close on the fish. A stronger rod finds bigger fish.',
        ),
        ...part(
          'Towns and cities',
          'Each one has a famous landmark, and you can press it to read about it. Farm animals live in the fields round the edge, and cats and dogs are in the streets. None of them minds you coming close.',
          'To go into a shop, walk up to its door, then push up again.',
          'Clothes only work while you’re wearing them, such as quiet boots or a rain jacket. Change in your kit, or at home.',
          'The clothes shop sells outfits and single pieces. Some clothes aren’t for sale, and come with an achievement.',
        ),
        ...part(
          'Time',
          'A day lasts 24 minutes. Animals move on every six hours of it, and some only come out at night. You can wait whenever you like, from the menu.',
        ),
        ...part(
          'Keys',
          `${['up', 'left', 'down', 'right'].map(keyFor).join(', ')} walk, and ${keyFor('bike')} gets on and off your bicycle. ${keyFor('slot1')} to ${keyFor('slot8')} use what’s in your slots. ${keyFor('camera')} raises your camera, ${keyFor('shutter')} takes the photo and ${keyFor('use')} uses whatever’s in reach. ${keyFor('kit')} opens your kit, ${keyFor('quests')} your quests, ${keyFor('guide')} your guidebook, ${keyFor('album')} your album, ${keyFor('awards')} your achievements, ${keyFor('map')} a bigger map of where you are, ${keyFor('world')} the world map and ${keyFor('menu')} the menu.`,
          `In a screen like this one, the same keys that walk move between buttons, and ${keyFor('use')} presses one. ${keyFor('back')} goes back, ${keyFor('menu')} closes it, and ${keyFor('before')} and ${keyFor('after')} change tabs. ${keyFor('labels')} shows a key on everything there is to press.`,
          'You can change every key in the settings, and give anything a second one.',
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
          'Far Afield is free and open source. Outlines come from Natural Earth. Landscapes come from Ecoregions2017 under CC BY 4.0, and we changed them to make our maps. We checked every species against GBIF. Facts to read come from Wikipedia under CC BY-SA 4.0, shortened, and conservation statuses come from the IUCN Red List through GBIF. Real photos come from Wikimedia Commons, cropped, and each one says who took it and its licence. Your browser asks for these when you open an animal’s page or press Learn more, so they see your IP address. Headings are in National Park, under the SIL Open Font License.',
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
