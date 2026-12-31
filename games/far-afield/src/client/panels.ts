import type { Leaderboard } from '@life-games/life/server'
import { type Palette, paint } from '../art/pen.ts'
import { BUILD } from '../build.ts'
import { habitatOf, whereIs } from '../play/data.ts'
import { GROUP_TIMES, SPECIES_TIMES, timesFor, wantsAt } from '../play/desk.ts'
import { jobsOn, type Photo, progressOf, ruleFrom, worthOf } from '../play/save.ts'
import { TOGETHER } from '../play/score.ts'
import type { AnimalSeed, KitSeed } from '../seeds/types.ts'
import { problemOf } from './api.ts'
import type { Context } from './context.ts'
import { button, count, el } from './dom.ts'
import { createGuidebook } from './guidebook.ts'
import { type IconName, icon, thingIcon } from './icons.ts'
import { createKit } from './kit.ts'
import { learnMore } from './learn.ts'
import { createOptions } from './options.ts'
import { drawPhoto } from './photo.ts'
import { dressing } from './portrait.ts'
import { createQuests } from './quests.ts'
import { pictureOf } from './scene.ts'
import type { Sheet } from './sheet.ts'
import { play } from './sound.ts'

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

const watching = new WeakMap<Element, () => void>()
let watcher: IntersectionObserver | undefined
/** Draw something only once it scrolls into view, since there can be hundreds. */
function whenSeen(element: Element, draw: () => void) {
  watcher ??= new IntersectionObserver(
    (entries) => {
      for (const { isIntersecting, target } of entries) {
        if (!isIntersecting) continue
        watcher?.unobserve(target)
        watching.get(target)?.()
      }
    },
    { rootMargin: '200px' },
  )
  watching.set(element, draw)
  watcher.observe(element)
}

export function createPanels(context: Context, sheet: Sheet, doing: Doing) {
  const { guide, api } = context
  const { world } = guide
  const itemOf = (id: string) => guide.kit.get(id) as KitSeed
  const nameOfPlace = (id: string) => whereIs(guide, id)?.name ?? id

  // Pictures

  function animalPicture(animal: AnimalSeed, known: boolean, size = 88): HTMLCanvasElement {
    const canvas = el('canvas', { width: size * 2, height: size * 2, className: 'animal' })
    canvas.setAttribute('aria-hidden', 'true')
    whenSeen(canvas, () => {
      const brush = canvas.getContext('2d') as CanvasRenderingContext2D
      const { marks, box, palette } = pictureOf(animal.look, animal.colours, context.drawings)
      const [left, top, right, bottom] = box
      const k = (size * 2 * 0.88) / Math.max(right - left, bottom - top)
      brush.setTransform(
        k,
        0,
        0,
        k,
        size - ((left + right) / 2) * k,
        size - ((top + bottom) / 2) * k,
      )
      const all: Palette = { bark: '#6d4a34', leaf: '#6f9148', ...palette }
      paint(brush, marks, all)
      if (known) return
      // Only its outline, until they've seen one
      brush.setTransform(1, 0, 0, 1, 0, 0)
      brush.globalCompositeOperation = 'source-in'
      brush.fillStyle = getComputedStyle(canvas).color
      brush.fillRect(0, 0, canvas.width, canvas.height)
    })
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
        const { times } = ruleFrom(rule)
        const done = Math.min(times, today.jobs[id] ?? 0)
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

  const SHOPS: Record<string, [string, string]> = {
    camera: ['Camera shop', 'You can take anything back before you leave.'],
    outdoor: ['Outdoor shop', 'You can take anything back before you leave.'],
    passport: ['Passport office', 'You need a passport to fly to another country.'],
    harbour: ['Harbour', ''],
  }

  function itemRow(item: KitSeed, again: () => void): HTMLElement {
    const { me } = context
    const film = item.kind === 'film'
    const own = !film && me.kit.includes(item.id)
    const back = me.receipt.includes(item.id)
    const facts = [
      item.kind === 'camera' || item.kind === 'lens' ? `${item.mm[0]}–${item.mm[1]} mm` : '',
      film ? `You have ${count(me.film.rolls, 'roll')}` : '',
    ].filter(Boolean)
    const act = async (name: 'buy' | 'refund') => {
      if (await context.act(name, { id: item.id })) play('coins')
      again()
    }
    const buy = button(`Buy for ${coins(item.price)}`, () => void act('buy'), 'main')
    buy.disabled = me.coins < item.price
    return row(
      thingIcon(item.id),
      el(
        'div',
        {},
        el('strong', { textContent: item.name }),
        text([item.about, ...facts].join('. '), 'soft'),
      ),
      el(
        'div',
        { className: 'links' },
        own ? el('span', { className: 'tag', textContent: 'Yours' }) : buy,
        back && button('Take it back', () => void act('refund')),
      ),
    )
  }

  const purse = () => text(`You have ${coins(context.me.coins)}`, 'purse')

  function openShop(id: string) {
    const [title, words] = SHOPS[id] ?? ['Shop', '']
    const again = () => openShop(id)
    const items = world.kit.filter(({ shop, price }) => shop === id && price > 0)
    sheet.open(title, [
      purse(),
      id === 'harbour' && seas(),
      id === 'harbour' && el('h3', { textContent: 'Buy a boat' }),
      words && text(words, 'soft'),
      list('shop', ...items.map((item) => itemRow(item, again))),
      id === 'passport' && el('h3', { textContent: 'Your stamps' }),
      id === 'passport' &&
        list(
          'stamps',
          ...context.me.stamps.map((stamp) =>
            row(world.places.find((place) => place.id === stamp)?.name ?? stamp),
          ),
        ),
    ])
  }

  function seas(): HTMLElement {
    const own = Math.max(
      0,
      ...context.me.kit.map((id) => (itemOf(id)?.kind === 'boat' ? itemOf(id).strength : 0)),
    )
    const sizes = ['', 'small boat', 'harbour boat', 'ocean boat']
    return list(
      'routes',
      ...guide.seasFrom(context.me.place).map((sea) => {
        const paid = context.me.quest.tickets.includes(`${context.me.place}>${sea.id}`)
        const hire = own >= sea.boat || paid ? 0 : (world.prices[`hire-${sea.boat}`] ?? 0)
        const sail = button(
          hire
            ? `Hire ${/^[aeiou]/.test(sizes[sea.boat] ?? '') ? 'an' : 'a'} ${sizes[sea.boat]} for ${coins(hire)}`
            : 'Set sail',
          () => void doing.go(sea.id, 'boat').then((went) => went && sheet.close()),
          'main',
        )
        sail.disabled = context.me.coins < hire
        return row(
          el(
            'div',
            {},
            el('strong', { textContent: sea.name }),
            text(sea.reach === 'inshore' ? 'Near port' : 'Out at sea', 'soft'),
          ),
          sail,
        )
      }),
    )
  }

  // The picture desk

  function openDesk() {
    const { me } = context
    const { shots } = me.film
    const { minutesPerGameDay } = guide.world
    const place = guide.placeOf(me.place)
    const wants = wantsAt(context.now(), minutesPerGameDay, place, guide.animalsIn(place))
    const times = (id: string) => timesFor(wants, guide.animals.get(id))
    const sell = async (n?: number) => {
      const sold = await context.act('sell', { n, list: wants.list })
      if (sold) {
        const words = `Sold ${count(sold.photos, 'photo')} for ${coins(sold.total)}`
        context.tell(words)
        context.log.add(words, 'good')
        play('coins')
      }
      openDesk()
    }
    const left = Math.max(1, Math.ceil((wants.until - context.now()) / 60_000))
    const wanted = (name: string, n: number) =>
      row(
        el('strong', { textContent: name }),
        el('span', { className: 'times', textContent: `×${n}` }),
      )
    // Each is priced as if it's the only one they sell
    const photos = me.unsold
      .map((photo) => ({
        photo,
        price: worthOf({ unsold: [photo], today: me.today }, times).prices[0],
      }))
      .sort((a, b) => (b.price?.coins ?? 0) - (a.price?.coins ?? 0))
    const SHOWN = 24
    sheet.open('Picture desk', [
      purse(),
      el(
        'section',
        { className: 'card' },
        el('h3', { textContent: 'Wanted today' }),
        text(
          `These pay extra. There’s a new list in ${count(left, 'minute')}, so you can sell now or hold on to a photo until it’s wanted.`,
        ),
        list(
          'shop wanted',
          ...wants.species.map((id) => wanted(guide.animals.get(id)?.name ?? '', SPECIES_TIMES)),
          wanted(`Any ${wants.group.toLowerCase()}`, GROUP_TIMES),
        ),
      ),
      el(
        'section',
        { className: 'card' },
        el('h3', {
          textContent: photos.length
            ? `${count(photos.length, 'photo')} to sell`
            : 'Nothing to sell yet',
        }),
        text(
          'The first photo of a species pays a bonus. After that, each new animal and each new group pays a little, and the very same ones pay nothing twice. Everything stays in your album.',
          'soft',
        ),
        photos.length > 0 &&
          button(
            `Sell ${photos.length > 1 ? 'them all' : 'it'} for ${coins(worthOf(me, times).total)}`,
            () => void sell(),
            'main',
          ),
        photos.length > 1 &&
          list(
            'shop',
            ...photos.slice(0, SHOWN).map(({ photo, price }) => {
              const names = photo.seen.map(([id]) => {
                const n = times(id)
                return `${guide.animals.get(id)?.name}${n > 1 ? ` ×${n}` : ''}`
              })
              return row(
                el(
                  'div',
                  {},
                  el('strong', { textContent: names.join(', ') }),
                  text(
                    `Usually ${coins(price?.base ?? 0)}${price?.first ? `, and ${price.first} more for a first photo` : ''}`,
                    'soft',
                  ),
                ),
                button(`Sell for ${coins(price?.coins ?? 0)}`, () => void sell(photo.n)),
              )
            }),
          ),
        photos.length > SHOWN && text(`And ${count(photos.length - SHOWN, 'more photo')}.`, 'soft'),
      ),
      shots > 0 &&
        el(
          'section',
          { className: 'card' },
          el('h3', { textContent: `${count(shots, 'photo')} on film` }),
          text('Developing is free, and it finishes the roll.'),
          button(
            'Develop them',
            async () => {
              const done = await context.act('develop')
              if (!done) return openDesk()
              sheet.open(
                'Your film',
                [
                  el(
                    'div',
                    { className: 'album' },
                    ...done.developed.map((photo) => albumPhoto(photo, openDesk)),
                  ),
                ],
                { back: openDesk },
              )
            },
            'main',
          ),
        ),
      el('h3', { textContent: 'Today’s jobs' }),
      jobs(),
    ])
  }

  // Getting about

  function openTravel(kind: 'flight' | 'train') {
    const routes = guide.routesFrom(context.me.place).filter((route) => route.kind === kind)
    const abroad = (id: string) => guide.placeOf(id) !== guide.placeOf(context.me.place)
    sheet.open(kind === 'flight' ? 'Airport' : 'Station', [
      purse(),
      list(
        'routes',
        ...routes.map(({ to, price: full }) => {
          const paid = context.me.quest.tickets.includes(`${context.me.place}>${to.id}`)
          const price = paid ? 0 : full
          const passport = abroad(to.id) && !context.me.kit.includes('passport')
          const go = button(
            paid ? 'Use your ticket' : `Go for ${coins(price)}`,
            () => void doing.go(to.id, kind).then((went) => went && sheet.close()),
            'main',
          )
          go.disabled = passport || context.me.coins < price
          return row(
            el(
              'div',
              {},
              el('strong', { textContent: to.name }),
              text(
                [
                  world.places.find((place) => place.id === guide.placeOf(to.id))?.name,
                  passport && 'you need a passport',
                ]
                  .filter(Boolean)
                  .join(', '),
                'soft',
              ),
            ),
            go,
          )
        }),
      ),
      text('Buses are free, from any bus stop.', 'soft'),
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
      towns.length > 0 && el('h3', { textContent: 'Towns' }),
      towns.length > 0 && list('routes', ...towns.map(({ id }) => ride(id))),
      maps.length > 0 && el('h3', { textContent: 'Countryside' }),
      maps.length > 0 && list('routes', ...maps.map(ride)),
      !towns.length && !maps.length && text('No buses go anywhere else from here.'),
    ])
  }

  // Home

  function openHome() {
    const looks = { ...context.me.looks }
    const save = button(
      'Done',
      async () => {
        await context.act('looks', { looks })
        sheet.close()
      },
      'main',
    )
    const show = () =>
      sheet.open(
        'Home',
        [
          ...dressing(looks, context.me.kit, [save], show),
          el('h3', { textContent: 'Rest' }),
          waits(['dawn', 'dusk']),
        ],
        { wide: true },
      )
    show()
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
      ...(context.life
        ? ([
            [
              'Leaderboard',
              `Your score: ${context.me.score.toLocaleString('en-GB')}`,
              'board',
              () => void openBoard(),
            ],
          ] as [string, string, IconName, () => void][])
        : []),
      ['How to play', 'Tips and keys', 'help', () => options.openHelp(openMenu)],
      ['Settings', 'Keys, sound and your save', 'cog', () => options.openSettings(openMenu)],
      ['Credits', 'Who and what made this', 'credits', () => options.openCredits(openMenu)],
    ]
    sheet.open(
      'Menu',
      [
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

  function openAchievements() {
    const { me } = context
    const all = world.achievements.map((each) => ({
      ...each,
      when: me.done[each.id],
      progress: progressOf(each, context.me as never, guide.animals),
    }))
    all.sort((a, b) => (b.when ?? 0) - (a.when ?? 0))
    sheet.open(
      'Achievements',
      [
        list(
          'shop',
          ...all.map(({ name, about, when, progress: [n, times] }) =>
            row(
              el('div', {}, el('strong', { textContent: name }), text(about, 'soft')),
              when
                ? el('span', { className: 'tag', textContent: 'Earned' })
                : el('span', {
                    className: 'soft',
                    textContent: `${n.toLocaleString('en-GB')} of ${times.toLocaleString('en-GB')}`,
                  }),
            ),
          ),
        ),
      ],
      { icon: 'awards' },
    )
  }

  // The album

  function albumPhoto(photo: Photo, back: () => void): HTMLElement {
    const open = el(
      'button',
      { type: 'button', className: 'photo', onclick: () => openPhoto(photo, back) },
      print(photo, 360),
      el('span', { textContent: captionOf(photo) }),
      el('span', {
        className: 'soft',
        textContent: stars(Math.max(...photo.seen.map((each) => each.stars))),
      }),
    )
    return open
  }

  function openPhoto(photo: Photo, back: () => void) {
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
    sheet.open('Album', [words, page, more], { icon: 'album', tabs: tabs('Album'), wide: true })
    let before: number | undefined
    const load = async () => {
      more.disabled = true
      try {
        const answer = await api.call<{ photos: Photo[]; more: boolean }>('photos', { before })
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

  // The guidebook, and its three pages

  const tabs = (chosen: string) =>
    (
      [
        ['Still to find', () => guidebook.openMissing()],
        ['All species', () => guidebook.openSpecies()],
        ['Album', () => void openAlbum()],
      ] as const
    ).map(([name, open]) => ({ name, open, chosen: name === chosen }))
  const guidebook = createGuidebook(context, sheet, { picture: animalPicture, tabs })
  const quests = createQuests(context, sheet)
  const openKit = createKit(context, sheet)
  const options = createOptions(context, sheet)

  // Everyone else

  async function openBoard() {
    const words = text('Asking Life for the scores…', 'soft')
    sheet.open('Leaderboard', [words], { back: openMenu, icon: 'cog' })
    try {
      const { board, scoreId } = await api.call<{ board: Leaderboard; scoreId?: string }>('board')
      const line = ({ rank, score, player }: Leaderboard['entries'][number]) => {
        const item = row(
          el('span', { textContent: `${rank}` }),
          el('strong', { textContent: player.displayName }),
          el('span', { textContent: score.toLocaleString('en-GB') }),
        )
        if (player.id === board.you?.player.id) item.setAttribute('aria-current', 'true')
        return item
      }
      const shown = board.entries.some(({ rank }) => rank === board.you?.rank)
      sheet.open(
        'Leaderboard',
        [
          text('Your score is your best photo of every species, added up.', 'soft'),
          board.entries.length
            ? list(
                'board',
                ...board.entries.map(line),
                ...(shown || !board.you ? [] : [line(board.you)]),
              )
            : text('Nobody has a score yet.'),
          scoreId !== undefined &&
            context.life &&
            button(
              'Share your score on Life',
              () => void context.life?.share(scoreId).catch(() => {}),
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
    if (id === 'picture') openDesk()
    else if (id === 'home') openHome()
    else if (id === 'airport') openTravel('flight')
    else if (id === 'station') openTravel('train')
    else openShop(id)
  }

  return {
    enter,
    openMenu,
    openJobs,
    openBus,
    openWait,
    openKit,
    openQuests: quests,
    openGuide: () => guidebook.openMissing(),
    openAlbum: () => void openAlbum(),
    openAchievements,
    print,
    captionOf,
  }
}

export type Panels = ReturnType<typeof createPanels>
