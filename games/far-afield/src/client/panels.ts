import type { Leaderboard } from '@life-games/life/server'
import { type Palette, paint } from '../art/pen.ts'
import { CHOICES, person } from '../art/person.ts'
import { whereIs } from '../play/data.ts'
import { jobsOn, type Looks, type Photo, progressOf, ruleFrom, type STEPS } from '../play/save.ts'
import { TOGETHER } from '../play/score.ts'
import type { AnimalSeed, KitSeed } from '../seeds/types.ts'
import { problemOf } from './api.ts'
import type { Context } from './context.ts'
import { button, count, el } from './dom.ts'
import { drawPhoto } from './photo.ts'
import { pictureOf } from './scene.ts'
import type { Sheet } from './sheet.ts'

/** What a panel can ask the game to do */
export type Doing = {
  go: (to: string, by: string) => Promise<boolean>
  wait: (what: number | 'dawn' | 'dusk') => void
  atlas: () => void
}

export const STEP_WORDS: Record<(typeof STEPS)[number], string> = {
  out: 'Walk west out of town, along the road',
  find: 'Walk up to something rustling',
  photo: 'Raise your camera and photograph it',
  sell: 'Sell the photo at a picture desk',
}
const HOMES: Record<string, string> = {
  grass: 'in long grass',
  open: 'on open ground',
  water: 'at the water’s edge',
  tree: 'in trees',
  flowers: 'among flowers',
  song: 'in treetops, with binoculars',
  shore: 'on the shore, with binoculars',
  river: 'in rivers and lakes, with a rod',
  surf: 'off the beach, with a rod',
  inshore: 'at sea near port',
  offshore: 'in the open sea',
  town: 'in towns',
}
const TIMES: Record<string, string> = {
  day: 'by day',
  night: 'at night',
  dusk: 'at dawn and dusk',
}

export const coins = (n: number) => count(n, 'coin')
const stars = (n: number) => '★'.repeat(n) + '☆'.repeat(3 - n)
const row = (...children: (Node | string | false | undefined)[]) => el('li', {}, ...children)
const list = (className: string, ...children: Node[]) => el('ul', { className }, ...children)
const text = (words: string, className = '') => el('p', { textContent: words, className })

/** Someone's portrait, for choosing how they look */
export function portrait(looks: Looks, size = 200): HTMLCanvasElement {
  const canvas = el('canvas', { width: size, height: size, className: 'portrait' })
  const context = canvas.getContext('2d') as CanvasRenderingContext2D
  const { marks, palette } = person(looks)
  const k = size / 142
  context.setTransform(k, 0, 0, k, size / 2 + 2, size * 0.94)
  paint(context, marks, palette)
  canvas.setAttribute('aria-hidden', 'true')
  return canvas
}

/** Buttons for every choice about how someone looks. */
export function wardrobe(looks: Looks, change: (looks: Looks) => void): HTMLElement {
  const groups = [...new Set(Object.values(CHOICES).map(({ group }) => group))]
  return el(
    'div',
    { className: 'wardrobe' },
    ...groups.map((group) =>
      el(
        'section',
        {},
        el('h3', { textContent: group }),
        ...Object.entries(CHOICES)
          .filter(([, choice]) => choice.group === group)
          .map(([part, { name, options }]) => {
            const field = el('fieldset', {}, el('legend', { textContent: name }))
            for (const { id, name: label, colour } of options) {
              const input = el('input', { type: 'radio', name: part, value: id })
              input.checked = (looks[part] ?? options[0]?.id) === id
              input.onchange = () => {
                looks[part] = id
                change(looks)
              }
              const words = el('span', { textContent: colour ? '' : label })
              if (colour) {
                words.style.background = colour
                words.title = label
                input.setAttribute('aria-label', label)
              }
              field.append(el('label', { className: colour ? 'dye' : 'choice' }, input, words))
            }
            return field
          }),
      ),
    ),
  )
}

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
      // Only its outline, until they've photographed one
      brush.setTransform(1, 0, 0, 1, 0, 0)
      brush.globalCompositeOperation = 'source-in'
      brush.fillStyle = getComputedStyle(canvas).color
      brush.fillRect(0, 0, canvas.width, canvas.height)
    })
    return canvas
  }

  function print(photo: Photo, width: number): HTMLCanvasElement {
    const canvas = el('canvas', { width, height: width * 0.75, className: 'print' })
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
      back ? { back } : {},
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
      await context.act(name, { id: item.id })
      again()
    }
    const buy = button(`Buy for ${coins(item.price)}`, () => void act('buy'), 'main')
    buy.disabled = me.coins < item.price
    return row(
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
        const hire = own >= sea.boat ? 0 : (world.prices[`hire-${sea.boat}`] ?? 0)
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
    sheet.open('Picture desk', [
      purse(),
      el(
        'section',
        { className: 'card' },
        el('h3', {
          textContent: me.unsold.length
            ? `${count(me.unsold.length, 'photo')} to sell`
            : 'Nothing to sell yet',
        }),
        text(
          'The closer and clearer an animal is, the more it’s worth. More of the same species in a day pays less. Everything stays in your album.',
        ),
        me.unsold.length > 0 &&
          button(
            `Sell for ${coins(me.worth)}`,
            async () => {
              const sold = await context.act('sell')
              if (sold) context.tell(`Sold for ${coins(sold.total)}`)
              openDesk()
            },
            'main',
          ),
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
        ...routes.map(({ to, price }) => {
          const passport = abroad(to.id) && !context.me.kit.includes('passport')
          const go = button(
            `Go for ${coins(price)}`,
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
    let picture = portrait(looks)
    const save = button(
      'Wear this',
      async () => {
        await context.act('looks', { looks })
        sheet.close()
      },
      'main',
    )
    sheet.open('Home', [
      el('div', { className: 'mirror' }, picture, save),
      wardrobe(looks, () => {
        const next = portrait(looks)
        picture.replaceWith(next)
        picture = next
      }),
      el('h3', { textContent: 'Rest' }),
      el(
        'div',
        { className: 'links' },
        ...(['dawn', 'dusk'] as const).map((what) =>
          button(`Until ${what}`, () => {
            sheet.close()
            doing.wait(what)
          }),
        ),
      ),
    ])
  }

  // The menu

  function openMenu() {
    const { me } = context
    const done = Object.keys(me.done).length
    const open: [string, string, () => void][] = [
      ['Album', count(me.counts.photos - me.film.shots, 'photo'), () => void openAlbum()],
      ['Field guide', `${Object.keys(me.best).length} species`, () => openGuide()],
      ['Bag', count(me.kit.length, 'thing'), openBag],
      ['Jobs', 'New each day', () => openJobs(openMenu)],
      ['Achievements', `${done} of ${world.achievements.length}`, openAchievements],
      ['Leaderboard', `Your score: ${me.score.toLocaleString('en-GB')}`, () => void openBoard()],
      ['World map', 'Where you’ve been', doing.atlas],
      ['How to play', 'Tips and keys', openHelp],
      ['Settings and credits', 'Sources, and your data', openSettings],
    ]
    sheet.open('Menu', [
      list(
        'menu',
        ...open.map(([name, about, act]) => {
          const choose = button(name, act)
          if (about) choose.append(el('span', { className: 'soft', textContent: about }))
          return row(choose)
        }),
      ),
    ])
  }

  function openBag() {
    const { me } = context
    const use = async (what: object) => {
      await context.act('use', what)
      openBag()
    }
    const own = me.kit.map(itemOf)
    const pick = (item: KitSeed | undefined, name: string, chosen: boolean, what: object) =>
      row(
        el(
          'div',
          {},
          el('strong', { textContent: name }),
          item && text(`${item.about}. ${item.mm[0]}–${item.mm[1]} mm`, 'soft'),
        ),
        chosen
          ? el('span', { className: 'tag', textContent: 'In use' })
          : button('Use it', () => void use(what)),
      )
    const rest = own.filter(({ kind }) => kind !== 'camera' && kind !== 'lens')
    sheet.open(
      'Bag',
      [
        el('h3', { textContent: 'Cameras' }),
        list(
          'shop',
          ...own
            .filter(({ kind }) => kind === 'camera')
            .map((item) => pick(item, item.name, me.camera === item.id, { camera: item.id })),
        ),
        el('h3', { textContent: 'Lenses' }),
        list(
          'shop',
          pick(undefined, 'No extra lens', me.lens === '', { lens: '' }),
          ...own
            .filter(({ kind }) => kind === 'lens')
            .map((item) => pick(item, item.name, me.lens === item.id, { lens: item.id })),
        ),
        me.kit.includes('film-camera') &&
          text(
            `Film: ${me.film.left} left on this roll, and ${count(me.film.rolls, 'new roll')}. ${count(me.film.shots, 'photo')} to develop.`,
          ),
        rest.length > 0 && el('h3', { textContent: 'Everything else' }),
        rest.length > 0 &&
          list(
            'shop',
            ...rest.map(({ name, about }) =>
              row(el('div', {}, el('strong', { textContent: name }), text(about, 'soft'))),
            ),
          ),
      ],
      { back: openMenu },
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
      { back: openMenu },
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
        textContent: `${stars(Math.max(...photo.seen.map((each) => each.stars)))} ${count(photo.points, 'point')}`,
      }),
    )
    return open
  }

  function openPhoto(photo: Photo, back: () => void) {
    const camera = guide.kit.get(photo.camera)?.name ?? ''
    const facts = photo.seen.map(({ id, many, points, stars: n }) => {
      const animal = guide.animals.get(id)
      return row(
        el(
          'div',
          {},
          el('strong', { textContent: `${animal?.name}${many > 1 ? `, ${many} of them` : ''}` }),
          el('p', { className: 'soft' }, el('i', { textContent: animal?.scientific ?? '' })),
        ),
        el('span', { textContent: `${stars(n)} ${count(points, 'point')}` }),
      )
    })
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
        extra.length > 0 && text(`${extra.join('. ')}. ${count(photo.points, 'point')} in all.`),
        text(
          `${photo.fish ? 'Caught' : 'Taken'} on ${new Date(photo.at).toLocaleDateString('en-GB', { dateStyle: 'long' })}, at ${hour}:${minute} in the game${photo.fish ? '' : `, with the ${camera.toLowerCase()}`}.`,
          'soft',
        ),
      ],
      { back },
    )
  }

  async function openAlbum() {
    const page = el('div', { className: 'album' })
    const words = text('Opening your album…', 'soft')
    const more = button('Older photos', () => void load())
    more.hidden = true
    sheet.open('Album', [words, page, more], { back: openMenu })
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

  // The field guide

  function openGuide(place = guide.placeOf(context.me.place), group = '') {
    const { best } = context.me
    const animals = guide.animalsIn(place).filter(({ rarity, id }) => {
      // A legend stays a secret until someone's found it
      return rarity !== 'Once in a lifetime' || best[id]
    })
    const groups = [...new Set(animals.map((animal) => animal.group))].sort()
    const shown = animals
      .filter((animal) => !group || animal.group === group)
      .sort((a, b) => Number(b.id in best) - Number(a.id in best) || a.name.localeCompare(b.name))
    const found = shown.filter(({ id }) => best[id]).length
    const choose = (
      label: string,
      options: [string, string][],
      value: string,
      pick: (id: string) => void,
    ) => {
      const select = el(
        'select',
        { onchange: () => pick(select.value) },
        ...options.map(([id, name]) => el('option', { value: id, textContent: name })),
      )
      select.value = value
      return el('label', {}, label, ' ', select)
    }
    const places = Object.values(world.places)
      .filter(({ open }) => open)
      .map(({ id, name }): [string, string] => [id, name])
    sheet.open(
      'Field guide',
      [
        el(
          'div',
          { className: 'links' },
          choose('Place', places, place, (id) => openGuide(id)),
          choose(
            'Show',
            [['', 'Everything'], ...groups.map((each): [string, string] => [each, each])],
            group,
            (id) => openGuide(place, id),
          ),
        ),
        text(`${found} of ${shown.length} photographed`, 'purse'),
        list('guide', ...shown.map((animal) => guideRow(animal))),
      ],
      { back: openMenu },
    )
  }

  function guideRow(animal: AnimalSeed): HTMLElement {
    const best = context.me.best[animal.id]
    const times = animal.active.filter((each) => each !== 'any').map((each) => TIMES[each])
    const where = `Look ${new Intl.ListFormat('en-GB', { type: 'disjunction' }).format(animal.home.map((each) => HOMES[each] ?? each))}${times.length && !animal.active.includes('any') ? `, ${times.join(' or ')}` : ''}.`
    return row(
      animalPicture(animal, Boolean(best)),
      el(
        'div',
        {},
        el('strong', { textContent: animal.name }),
        el('p', { className: 'soft' }, el('i', { textContent: animal.scientific })),
        text(
          best
            ? `${stars(best.stars)} Best: ${count(best.points, 'point')}. ${best.cm ? `Longest: ${best.cm} cm. ` : ''}Photographed ${best.times === 1 ? 'once' : `${best.times} times`}.`
            : where,
          'soft',
        ),
        el('span', {
          className: `rarity ${animal.rarity.toLowerCase().replaceAll(' ', '-')}`,
          textContent: `${animal.rarity} · up to ${count(animal.points, 'point')}`,
        }),
      ),
    )
  }

  // Everyone else

  async function openBoard() {
    const words = text('Asking Life for the scores…', 'soft')
    sheet.open('Leaderboard', [words], { back: openMenu })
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
            button(
              'Share your score on Life',
              () => void context.life.share(scoreId).catch(() => {}),
              'main',
            ),
        ],
        { back: openMenu },
      )
    } catch (error) {
      words.textContent = problemOf(error)
    }
  }

  // Help and settings

  function openHelp() {
    const part = (title: string, ...words: string[]) => [
      el('h3', { textContent: title }),
      ...words.map((each) => text(each)),
    ]
    sheet.open(
      'How to play',
      [
        ...part(
          'Finding animals',
          'A map looks empty when you arrive. Look for yellow marks over long grass, tracks and trees, then walk up slowly. An arrow at the edge of the screen points to the nearest one.',
          'Running scares animals, and so does getting too close. A ? means one is nervous, and a ! means it’s about to go. Stand still and it calms down. The wind carries your scent, so walk into it.',
        ),
        ...part(
          'Taking photos',
          'Raise your camera, put the animal in the middle and fill the frame. Bigger, clearer and rarer all score more, and so do two species in one photo.',
        ),
        ...part(
          'Birds and fish',
          'Small birds sing from the treetops. Raise your binoculars, follow the notes and hold the bird in the ring. Then switch to your camera without moving.',
          'With a rod, you can fish wherever there are rings on the water. Hold to reel, and let go when the line gets tight.',
        ),
        ...part(
          'Time',
          'A day lasts 24 minutes. Animals move on every six hours of it, and some only come out at night. You can wait whenever you like.',
        ),
        ...part(
          'Keys',
          'Arrow keys or WASD walk, and Shift runs. C raises the camera, B the binoculars, F fishes, E goes in, M opens the menu, and Space takes the photo.',
        ),
      ],
      { back: openMenu },
    )
  }

  function openSettings() {
    const link = (name: string, url: string) =>
      button(name, () => void context.life.open(url).catch(() => {}))
    const sure = button(
      'Yes, delete my game',
      async () => {
        try {
          await api.call('delete', { sure: true })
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
    sheet.open(
      'Settings and credits',
      [
        el('h3', { textContent: 'Credits' }),
        text(
          'Far Afield is free and open source. Outlines come from Natural Earth. Landscapes come from Ecoregions2017 under CC BY 4.0, and we changed them to make our maps. We checked every species against GBIF.',
        ),
        el(
          'div',
          { className: 'links' },
          link('Source code', 'https://github.com/lukeocodes/life-games'),
          link('Natural Earth', 'https://www.naturalearthdata.com'),
          link('Ecoregions2017', 'https://ecoregions.appspot.com'),
          link('CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/'),
          link('GBIF', 'https://www.gbif.org'),
        ),
        el('h3', { textContent: 'Your game' }),
        text(
          'We keep your game and its photos so that you can carry on from any device. Deleting takes everything, and it can’t be undone. Scores you’ve sent stay on Life.',
        ),
        el('div', { className: 'links' }, ask, sure),
      ],
      { back: openMenu },
    )
  }

  /** Go in at a door. */
  function enter(id: string) {
    if (id === 'picture') openDesk()
    else if (id === 'home') openHome()
    else if (id === 'airport') openTravel('flight')
    else if (id === 'station') openTravel('train')
    else openShop(id)
  }

  return { enter, openMenu, openJobs, openBus, openHelp, openGuide, openAlbum, print, captionOf }
}

export type Panels = ReturnType<typeof createPanels>
