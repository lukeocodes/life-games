import { BUILD } from '../build.ts'
import { habitatOf, whereIs } from '../play/data.ts'
import { PLATFORMS } from '../play/platform.ts'
import { jobsOn, type Photo, progressOf, progressOfJob } from '../play/save.ts'
import { TOGETHER } from '../play/score.ts'
import { sortsOf } from '../play/words.ts'
import type { AnimalSeed } from '../seeds/types.ts'
import type { Board, Line } from '../server/app.ts'
import { problemOf } from './api.ts'
import { createBackups } from './backups.ts'
import { badge } from './badge.ts'
import type { Context } from './context.ts'
import { cutOut } from './cut-out.ts'
import { button, count, el } from './dom.ts'
import { canInstall, install } from './full-screen.ts'
import { createGuidebook } from './guidebook.ts'
import { type IconName, icon } from './icons.ts'
import { createKit } from './kit.ts'
import { learnMore } from './learn.ts'
import { createOptions } from './options.ts'
import { drawPhoto } from './photo.ts'
import { portrait } from './portrait.ts'
import { profileForm } from './profile.ts'
import { createQuests } from './quests.ts'
import type { Sheet } from './sheet.ts'
import { indoors, play } from './sound.ts'
import { storesFor } from './stores/index.ts'
import { whenSeen } from './when-seen.ts'

/** What a panel can ask the game to do */
export type Doing = {
  go: (to: string, by: string) => Promise<boolean>
  wait: (what: number | 'dawn' | 'dusk') => void
  atlas: () => void
}

export const coins = (n: number) => count(n, 'coin')
const stars = (n: number) => '★'.repeat(n) + '☆'.repeat(3 - n)
const row = (...children: (Node | string | false | undefined)[]) => el('li', {}, ...children)
const list = (className: string, ...children: Node[]) => el('ul', { className }, ...children)
const text = (words: string, className = '') => el('p', { textContent: words, className })

export function createPanels(context: Context, sheet: Sheet, doing: Doing) {
  const { guide, api } = context
  const { world } = guide
  const { scores } = context.provider
  const nameOfPlace = (id: string) => whereIs(guide, id)?.name ?? id

  // Pictures

  /** An animal, or only its shape if it isn't `known` */
  function animalPicture(animal: AnimalSeed, known: boolean, size = 88): HTMLCanvasElement {
    const canvas = el('canvas', { width: size * 2, height: size * 2, className: 'animal' })
    canvas.setAttribute('aria-hidden', 'true')
    whenSeen(canvas, () =>
      cutOut(canvas, animal, context.drawings, known ? undefined : getComputedStyle(canvas).color),
    )
    return canvas
  }

  function print(photo: Photo, width: number): HTMLCanvasElement {
    const { portrait } = photo
    const canvas = el('canvas', {
      width: portrait ? width * 0.75 : width,
      height: portrait ? width : width * 0.75,
      className: `print${portrait ? ' upright' : ''}`,
    })
    canvas.setAttribute('role', 'img')
    canvas.setAttribute('aria-label', captionOf(photo))
    whenSeen(canvas, () => drawPhoto(canvas, photo, guide, context.drawings, width))
    return canvas
  }

  function captionOf(photo: Photo): string {
    const names = photo.seen.map(({ id, many }) => {
      const name = guide.animals.get(id)?.name ?? id
      return many > 1 ? `${name} (${many})` : name
    })
    const size = photo.fish ? `, ${photo.fish.cm.toLocaleString('en-GB')} cm` : ''
    return `${new Intl.ListFormat('en-GB').format(names)}${size}, ${nameOfPlace(photo.map)}`
  }

  // Jobs

  function jobs(): HTMLElement {
    const { today, kit } = context.me
    return list(
      'jobs',
      ...jobsOn(today.day, world.jobs, kit).map(({ id, text: words, rule, pay }) => {
        const [done, times] = progressOfJob({ id, rule }, today)
        return row(
          el('strong', { textContent: words }),
          el('span', {
            className: done >= times ? 'tag' : 'soft',
            textContent:
              done >= times ? `Done: ${coins(pay)}` : `${done} of ${times} · pays ${coins(pay)}`,
          }),
        )
      }),
    )
  }
  const openJobs = (back?: () => void) =>
    sheet.open(
      'Today’s jobs',
      [text('Three jobs each day, paid as soon as you finish them.', 'soft'), jobs()],
      { back, icon: 'jobs' },
    )

  // Shops

  const developed = (photos: Photo[], back: () => void) =>
    sheet.open(
      'Your film',
      [el('div', { className: 'album' }, ...photos.map((photo) => albumPhoto(photo, back)))],
      { back },
    )
  const stores = storesFor({ context, sheet, go: doing.go }, developed, (photo, back) =>
    book.openAt(photo, back),
  )

  // Getting about

  /** What's known about a town's landmark */
  function openLandmark() {
    const town = guide.towns.get(context.me.place)
    if (!town?.landmark) return
    sheet.open(town.landmark, [
      text(
        `The famous landmark of ${town.name}, ${town.nation || world.places.find(({ id }) => id === guide.placeOf(town.id))?.name}.`,
        'soft',
      ),
      learnMore(context, 'landmark', town.id, town.landmark),
    ])
  }

  function openBus() {
    const { me } = context
    const town = guide.towns.get(me.place)
    const from = town?.map ?? me.place
    const ride = (id: string) =>
      row(
        el('strong', { textContent: nameOfPlace(id) }),
        button('Go', () => void doing.go(id, 'bus').then((went) => went && sheet.close()), 'main'),
      )
    const towns = world.towns.filter(({ id, map }) => id !== me.place && guide.overland(map, from))
    const next = new Set(guide.maps.get(from)?.nextTo.map(({ to }) => to))
    const maps = town
      ? [...guide.maps.keys()].filter(
          (id) =>
            !guide.seas.has(id) &&
            guide.overland(id, from) &&
            (me.maps.includes(id) || next.has(id)),
        )
      : []
    sheet.open('Bus stop', [
      text('Every bus is free.', 'soft'),
      towns.length > 0 && el('h3', { textContent: sortsOf(towns) }),
      towns.length > 0 && list('routes', ...towns.map(({ id }) => ride(id))),
      maps.length > 0 && el('h3', { textContent: 'Countryside' }),
      maps.length > 0 && list('routes', ...maps.map(ride)),
      !towns.length && !maps.length && text('No buses go anywhere else from here.'),
    ])
  }

  // Home

  function openHome() {
    sheet.open('Home', [
      el('div', { className: 'mirror' }, portrait(context.me.looks)),
      button('Change your clothes', () => openKit('clothes', openHome), 'main'),
      el('h3', { textContent: 'Rest' }),
      waits(['dawn', 'dusk']),
    ])
  }

  /** Buttons that move time on */
  const waits = (options: (number | 'dawn' | 'dusk')[]) =>
    el(
      'div',
      { className: 'links' },
      ...options.map((what) =>
        button(typeof what === 'number' ? count(what, 'hour') : `Until ${what}`, () => {
          sheet.close()
          doing.wait(what)
        }),
      ),
    )

  const openWait = (back?: () => void) =>
    sheet.open(
      'Wait',
      [
        text(
          'Time passes while you sit still. Some animals only come out at night, or at dawn and dusk.',
        ),
        waits([1, 3, 6, 12]),
        waits(['dawn', 'dusk']),
      ],
      { back, icon: 'wait' },
    )

  // The menu

  function openMenu() {
    const open: [string, string, IconName, () => void][] = [
      ['Wait', 'For an hour, or until dark', 'wait', () => openWait(openMenu)],
      ['World map', 'Where you’ve been', 'map', doing.atlas],
      ['Jobs', 'Three new ones each day', 'jobs', () => openJobs(openMenu)],
      [
        'Leaderboard',
        `Your score: ${context.me.score.toLocaleString('en-GB')}`,
        'board',
        () => void openBoard(),
      ],
      ['How to play', 'Tips and keys', 'help', () => options.openHelp(openMenu)],
      [
        'Backup and restore',
        context.provider.id === 'direct'
          ? 'Your save key, and other devices'
          : 'Copies of your game',
        'backup',
        () => void openBackups(openMenu),
      ],
      [
        'Settings',
        context.who.own ? 'Your name, keys and sound' : 'Keys and sound',
        'cog',
        () => options.openSettings(openMenu),
      ],
      ...(canInstall()
        ? [
            [
              'Play full screen',
              'As an app, online or not',
              'phone',
              () => {
                // What comes with them is whatever the cloud has
                void context.home.backUp().catch(() => {})
                install(sheet, openMenu)
              },
            ] satisfies (typeof open)[number],
          ]
        : []),
      ['Credits', 'Who and what made this', 'credits', () => options.openCredits(openMenu)],
    ]
    sheet.open(
      'Menu',
      [
        context.who.name && text(`Playing as ${context.who.name}`, 'soft'),
        list(
          'menu',
          ...open.map(([name, about, picture, act]) => {
            const choose = button('', act)
            choose.append(
              icon(picture),
              el('span', {}, name, el('span', { className: 'soft', textContent: about })),
            )
            return row(choose)
          }),
        ),
        el('p', { className: 'soft', textContent: `Version ${BUILD}` }),
      ],
      { icon: 'cog' },
    )
  }

  /** Everything there is to earn. Give it one to go straight to. */
  function openAchievements(chosen?: string) {
    const { me } = context
    const all = world.achievements.map((each) => ({
      ...each,
      when: me.done[each.id],
      progress: progressOf(each, context.me as never, guide),
    }))
    all.sort((a, b) => (b.when ?? 0) - (a.when ?? 0))
    let found: HTMLElement | undefined
    sheet.open(
      'Achievements',
      [
        list(
          'shop',
          ...all.map(({ id, name, about, when, gift, progress: [n, times] }) => {
            const prize = guide.kit.get(gift)
            const item = row(
              badge(id, Boolean(when)),
              el(
                'div',
                {},
                el('strong', { textContent: name }),
                text(about, 'soft'),
                prize && text(`${when ? 'It came with' : 'Comes with'}: ${prize.name}`, 'prize'),
              ),
              when
                ? el('span', { className: 'tag', textContent: 'Earned' })
                : el('span', {
                    className: 'soft',
                    textContent: `${n.toLocaleString('en-GB')} of ${times.toLocaleString('en-GB')}`,
                  }),
            )
            if (id === chosen) found = item
            return item
          }),
        ),
      ],
      { icon: 'awards' },
    )
    if (!found) return
    found.tabIndex = -1
    found.classList.add('sought')
    found.setAttribute('aria-current', 'true')
    found.scrollIntoView({ block: 'center' })
    found.focus({ preventScroll: true })
  }

  // The album

  function albumPhoto(photo: Photo, back: () => void): HTMLElement {
    const open = el(
      'button',
      { type: 'button', className: 'photo', onclick: () => book.openAt(photo, back) },
      print(photo, 360),
      el('span', { textContent: captionOf(photo) }),
      el('span', {
        className: 'soft',
        textContent: stars(Math.max(...photo.seen.map((each) => each.stars))),
      }),
    )
    return open
  }

  function openPhoto(photo: Photo, back?: () => void) {
    const camera = guide.kit.get(photo.camera)?.name ?? ''
    const facts = photo.seen.map(({ id, many, stars: n }) => {
      const animal = guide.animals.get(id)
      return row(
        el(
          'div',
          {},
          el('strong', { textContent: `${animal?.name}${many > 1 ? `, ${many} of them` : ''}` }),
          el('p', { className: 'soft' }, el('i', { textContent: animal?.scientific ?? '' })),
        ),
        el('span', { textContent: stars(n) }),
        learnMore(context, 'animal', id, animal?.name ?? id),
      )
    })
    const habitat = habitatOf(guide, photo.map)
    const extra = [
      photo.seen.length > 1 &&
        `${Math.round((TOGETHER[Math.min(4, photo.seen.length)] ?? 0) * 100)}% more for ${photo.seen.length} species together`,
      photo.film && '25% more for being on film',
    ].filter(Boolean)
    const hour = `${Math.floor(photo.hour)}`.padStart(2, '0')
    const minute = `${Math.floor((photo.hour % 1) * 60)}`.padStart(2, '0')
    sheet.open(
      nameOfPlace(photo.map),
      [
        print(photo, 1080),
        list('shop', ...facts),
        extra.length > 0 && text(`${extra.join('. ')}.`),
        text(
          `${photo.fish ? 'Caught' : 'Taken'} on ${new Date(photo.at).toLocaleDateString('en-GB', { dateStyle: 'long' })}, at ${hour}:${minute} in the game${photo.fish ? '' : `, with the ${camera.toLowerCase()}`}.`,
          'soft',
        ),
        habitat && el('h3', { textContent: `Habitat: ${habitat.name}` }),
        habitat && learnMore(context, 'habitat', habitat.id, habitat.name),
      ],
      { back },
    )
  }

  async function openAlbum() {
    const page = el('div', { className: 'album' })
    const words = text('Opening your album…', 'soft')
    const more = button('Older photos', () => void load())
    more.hidden = true
    sheet.open('Album', [words, page, more], { icon: 'album', wide: true })
    let before: number | undefined
    const load = async () => {
      more.disabled = true
      try {
        const answer = await context.home.photos({ before })
        const photos = answer.photos.toSorted((a, b) => b.n - a.n)
        before = photos.at(-1)?.n
        page.append(...photos.map((photo) => albumPhoto(photo, () => void openAlbum())))
        more.hidden = !answer.more || !photos.length
        words.textContent = page.children.length
          ? ''
          : 'No photos yet. Every good photo you take goes in here, and stays after you sell it.'
      } catch (error) {
        words.textContent = problemOf(error)
      }
      more.disabled = false
    }
    await load()
  }

  const book = createGuidebook(context, sheet, { picture: animalPicture, openPhoto })
  const quests = createQuests(context, sheet)
  const openKit = createKit(context, sheet)
  const options = createOptions(context, sheet)
  const openBackups = createBackups(context, sheet)

  // Everyone else

  /** The leaderboard. Give it a name to go by there, if they've just picked one. */
  async function openBoard(picked?: string) {
    const words = text('Getting the scores…', 'soft')
    sheet.open('Leaderboard', [words], { back: openMenu, icon: 'cog' })
    try {
      // So that their newest photos count
      await context.home.backUp()
      const { name, top, you, score, scoreId } = await api.call<Board>('board', {
        game: context.home.game(),
        name: picked ?? (context.who.own ? context.who.name : ''),
      })
      const line = ({ rank, score, name, platform, isYou }: Line) => {
        const item = row(
          el('span', { textContent: `${rank}` }),
          el('strong', { textContent: name || (isYou ? 'You' : 'No name yet') }),
          el('span', { className: 'platform', textContent: PLATFORMS[platform] }),
          el('span', { textContent: score.toLocaleString('en-GB') }),
        )
        if (isYou) item.setAttribute('aria-current', 'true')
        return item
      }
      const naming = () => [
        text(
          context.who.own
            ? 'Pick a name for everyone to see here.'
            : `Pick a name for everyone to see here. Your name on ${scores?.at ?? 'your account'} only goes there, with your score.`,
        ),
        profileForm(
          context.who.own ? context.who : { name, own: false },
          'Use this name',
          (given) => void openBoard(given),
          {
            label: 'Name on the leaderboard',
            // Someone on their own goes by it everywhere, and everyone else only here
            save: context.who.own,
          },
        ),
      ]
      const rename = el('div', {}, ...(name ? [] : naming()))
      if (name && !context.who.own)
        rename.append(button('Change my name here', () => rename.replaceChildren(...naming())))
      const shown = top.some(({ isYou }) => isYou)
      sheet.open(
        'Leaderboard',
        [
          text(
            `Your score is your best photo of every species, added up. Everyone’s here, wherever they play.${context.provider.games ? '' : ' If you have several games, your best one counts.'}`,
            'soft',
          ),
          score < context.me.score &&
            text(
              `${score.toLocaleString('en-GB')} of your ${context.me.score.toLocaleString('en-GB')} points count here. We check every photo first, and some of yours couldn’t be checked. A better one of the same species will put that right.`,
              'soft',
            ),
          top.length
            ? list('board', ...top.map(line), ...(shown || !you ? [] : [line(you)]))
            : text('Nobody has a score yet.'),
          rename,
          scoreId !== undefined &&
            scores &&
            button(
              `Share your score on ${scores.at}`,
              () => void scores.share(scoreId).catch(() => {}),
              'main',
            ),
        ],
        { back: openMenu, icon: 'cog' },
      )
    } catch (error) {
      words.textContent = problemOf(error)
    }
  }

  /** Go in at a door. */
  function enter(id: string) {
    play('door')
    indoors(true)
    if (id === 'home') openHome()
    else stores[id]?.()
  }

  return {
    enter,
    openMenu,
    openJobs,
    openBus,
    openLandmark,
    openWait,
    openKit: () => openKit(),
    openQuests: quests,
    openGuide: book.open,
    openPageOf: book.openAt,
    openAlbum: () => void openAlbum(),
    openAchievements,
    print,
    captionOf,
  }
}

export type Panels = ReturnType<typeof createPanels>
