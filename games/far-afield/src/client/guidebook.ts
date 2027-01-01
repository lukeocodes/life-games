import { type Kind, kindsOf, pagesOf, specialsOf, viewOfArea } from '../play/area.ts'
import { type Chapter, chaptersOf, livingAt, pageFor, placesIn } from '../play/chapters.ts'
import { habitatOf, whereIs } from '../play/data.ts'
import type { Photo } from '../play/save.ts'
import { type Way, waysFrom, wayWords } from '../play/ways.ts'
import { placeName, sortsOf, whereWords } from '../play/words.ts'
import type { AnimalSeed } from '../seeds/types.ts'
import { problemOf } from './api.ts'
import { areaScene, drawArea } from './area-scene.ts'
import { Book, oneAtATime, type Spread } from './book.ts'
import type { Context } from './context.ts'
import { button, count, el } from './dom.ts'
import { icon } from './icons.ts'
import { readingPage, realPhoto, whenStopped } from './learn.ts'
import { drawPhoto } from './photo.ts'
import { stuckIn, tuckedIn } from './polaroid.ts'
import { shareCaught } from './share.ts'
import type { Sheet } from './sheet.ts'
import { whenSeen } from './when-seen.ts'

type With = {
  picture: (animal: AnimalSeed, known: boolean) => HTMLElement
  openPhoto: (photo: Photo, back?: () => void) => void
}
type Show = 'all' | 'left' | 'found'

/** How many fit on a page of pictures. The left one has a heading */
const [LEFT, RIGHT] = [9, 12]
/** For the sea and towns, which aren't one of the world's landscapes */
const COLOURS: Record<string, string> = {
  town: '#a0705a',
  inshore: '#4f94b8',
  offshore: '#4a6cae',
}

const text = (words: string, className = '') => el('p', { textContent: words, className })
const capital = (words: string) => words.charAt(0).toUpperCase() + words.slice(1)
const stars = (n: number) => '★'.repeat(n) + '☆'.repeat(3 - n)
const page = (className: string, ...children: (Node | string | false | undefined)[]) =>
  el('section', { className: `page ${className}` }, ...children)

/**
 * A book for each country. It has a contents page, then a chapter for each habitat: where it is,
 * then every area of it, then every animal. An area has a view of what it's known for, pages for
 * each kind of animal, and two about the real place. An animal has two. There's an index at the back.
 */
export function createGuidebook(context: Context, sheet: Sheet, { picture, openPhoto }: With) {
  const { guide, drawings, home } = context
  const { world } = guide
  let country = ''
  let looking = ''
  let which: Show = 'all'
  let group = ''
  let onlyKit = false
  /** Where each country's book was left open */
  const left = new Map<string, string>()
  const photos = new Map<number, Promise<Photo | undefined>>()
  /** The photo they pressed to get here, whose page it's on, and the way back to it */
  let from: { photo: Photo; id: string; back: (() => void) | undefined } | undefined

  /** The area's pages they pressed an animal on, which of the two, and how far down it */
  let cameFrom: { area: string; spread: string; side: number; scroll: number } | undefined

  let animals: AnimalSeed[] = []
  let chapters: Chapter[] = []
  let ways = new Map<string, Way>()
  const homes = new Map<string, string[]>()
  const living = new Map<string, AnimalSeed[]>()

  const edges = el('nav', { className: 'edges', ariaLabel: 'Chapters' })
  /** Fade whichever end has more habitats past it */
  const fade = () => {
    const { scrollTop, scrollHeight, clientHeight } = edges
    edges.classList.toggle('more-above', scrollTop > 4)
    edges.classList.toggle('more-below', scrollTop + clientHeight < scrollHeight - 4)
  }
  edges.onscroll = fade
  new ResizeObserver(fade).observe(edges)
  const look = el('input', {
    type: 'search',
    placeholder: 'fox, bird, rare, night',
    ariaLabel: 'Look up an animal',
  })
  const book = new Book((spread) => {
    if (!spread.id.startsWith('found/')) left.set(country, spread.id)
    // Anywhere but an animal's page, they've moved on
    if (!spread.id.startsWith('animal/')) cameFrom = undefined
    context.say(spread.title)
    markEdge(spread.id)
  })

  // What they know, and what they can do

  const isSecret = ({ rarity, id }: AnimalSeed) =>
    // A legend stays a secret until someone's found it
    rarity === 'Once in a lifetime' && !context.me.best[id] && !context.me.met.includes(id)
  const known = (id: string) => (context.me.best[id] ? 2 : context.me.met.includes(id) ? 1 : 0)

  /** What they'd have to buy before they could photograph it */
  function lacks({ seen, fight, cm }: AnimalSeed): string {
    const { kit } = context.me
    const rod = Math.max(
      0,
      ...kit.map((id) =>
        guide.kit.get(id)?.kind === 'rod' ? (guide.kit.get(id)?.strength ?? 0) : 0,
      ),
    )
    if (seen === 'binoculars' && !kit.includes('binoculars')) return 'You need binoculars'
    if (seen === 'rod' && !rod) return 'You need a rod'
    if (seen === 'rod' && rod < fight) return 'You need a stronger rod'
    if (seen !== 'rod' && cm < 8 && !kit.includes('close-lens'))
      return 'Easier with a close-up lens'
    return ''
  }
  const can = (animal: AnimalSeed) => !lacks(animal) || lacks(animal).startsWith('Easier')
  const nameOf = (id: string) => whereIs(guide, id)?.name ?? id
  const cost = (id: string) => {
    const way = ways.get(id)
    return way ? way.price + way.legs.length * 25 : Infinity
  }
  const wayTo = (id: string) => {
    const way = ways.get(id)
    if (!way) return ''
    if (!way.legs.length) return 'You’re here'
    return `${wayWords(guide, way)}${way.price ? `, ${count(way.price, 'coin')}` : ''}`
  }

  const chosen = (all: AnimalSeed[]) =>
    all.filter(
      (animal) =>
        (which === 'all' || (which === 'found') === Boolean(context.me.best[animal.id])) &&
        (!group || animal.group === group) &&
        (!onlyKit || can(animal)),
    )

  // Pages of pictures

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
    select.ariaLabel = label
    return select
  }

  function filters(first: string): HTMLElement {
    // Whatever was left out changes how many pages there are, so start from the first
    const again = () => {
      bind(first)
    }
    const only = el('input', { type: 'checkbox', checked: onlyKit })
    only.onchange = () => {
      onlyKit = only.checked
      again()
    }
    const groups = [...new Set(animals.map((animal) => animal.group))].sort()
    return el(
      'div',
      { className: 'filters' },
      choose(
        'Show',
        [
          ['all', 'Everything'],
          ['left', 'Still to find'],
          ['found', 'Photographed'],
        ],
        which,
        (id) => {
          which = id as Show
          again()
        },
      ),
      choose(
        'Kind',
        [['', 'Any kind'], ...groups.map((each): [string, string] => [each, each])],
        group,
        (id) => {
          group = id
          again()
        },
      ),
      el('label', { className: 'check' }, only, ' My kit can do it'),
    )
  }

  const tile = (animal: AnimalSeed, note = '') => {
    const best = context.me.best[animal.id]
    return el(
      'li',
      {},
      el(
        'button',
        { type: 'button', onclick: () => openAnimal(animal.id) },
        picture(animal, Boolean(best)),
        el('span', { textContent: animal.name }),
        (best || note) &&
          el('span', { className: 'soft', textContent: best ? stars(best.stars) : note }),
      ),
    )
  }

  /** As many spreads of pictures as it takes */
  function plates(
    id: string,
    title: string,
    about: string,
    all: AnimalSeed[],
    { note, choosing = true }: { note?: (animal: AnimalSeed) => string; choosing?: boolean } = {},
  ): Spread[] {
    const shown = choosing ? chosen(all) : all
    const many = Math.max(1, Math.ceil(shown.length / (LEFT + RIGHT)))
    return Array.from({ length: many }, (_, i) => {
      const from = i * (LEFT + RIGHT)
      const tiles = (start: number, most: number) =>
        el(
          'ul',
          { className: 'plates' },
          ...shown.slice(start, start + most).map((animal) => tile(animal, note?.(animal))),
        )
      return {
        id: `${id}/${i}`,
        title,
        pages: () => [
          page(
            'list',
            el('h3', { textContent: title }),
            text(about || count(shown.length, 'animal'), 'soft'),
            choosing && filters(`${id}/0`),
            tiles(from, LEFT),
            !shown.length && text('Nothing here with these choices.'),
          ),
          shown.length > from + LEFT ? page('list', tiles(from + LEFT, RIGHT)) : undefined,
        ],
      }
    })
  }

  // The front of the book

  /** Somewhere else in the book to turn to */
  function line(name: string, about: string, tag: string, id: string, colour = '') {
    const go = el(
      'button',
      { type: 'button', onclick: () => book.goTo(id) },
      el('span', {}, el('strong', { textContent: name }), text(about, 'soft')),
      el('span', { className: 'tag', textContent: tag }),
    )
    if (colour) go.style.setProperty('--tab', colour)
    go.classList.toggle('marked', Boolean(colour))
    return el('li', {}, go)
  }
  const tally = (all: AnimalSeed[]) =>
    `${all.filter(({ id }) => context.me.best[id]).length} of ${all.length} photographed`

  function contents(): Spread {
    const { me } = context
    const placeOf = world.places.find(({ id }) => id === country)?.name ?? ''
    return {
      id: 'contents',
      title: placeOf,
      pages: () => [
        page(
          'contents',
          el('h3', { textContent: placeOf }),
          text(
            `You’ve photographed ${animals.filter(({ id }) => me.best[id]).length} of ${count(animals.length, 'animal')}.`,
          ),
          el(
            'ul',
            {},
            ...chapters.map((chapter) =>
              line(
                chapter.name,
                tally(chapter.animals),
                `${pageOf(`about/${chapter.id}`)}`,
                `about/${chapter.id}`,
                colourOf(chapter.id),
              ),
            ),
          ),
        ),
        page(
          'contents',
          ...(living.has(me.place)
            ? [
                el('h3', { textContent: 'Where you are' }),
                el(
                  'ul',
                  {},
                  line(
                    nameOf(me.place),
                    tally(living.get(me.place) ?? []),
                    `${pageOf(`scene/${me.place}`)}`,
                    `scene/${me.place}`,
                    colourOf(habitatOf(guide, me.place)?.id ?? ''),
                  ),
                ),
              ]
            : []),
          el('h3', { textContent: 'Where to look next' }),
          el(
            'ul',
            {},
            ...nearest().map(({ id, here }) =>
              line(nameOf(id), wayTo(id), `${here.length} to find`, `place/${id}/0`),
            ),
          ),
        ),
      ],
    }
  }

  /** The cheapest places to get to with something left to find */
  const nearest = () =>
    placesIn(guide, country)
      .filter((id) => ways.has(id))
      .sort((a, b) => cost(a) - cost(b))
      .map((id) => ({ id, here: leftAt(id) }))
      .filter(({ here }) => here.length)
      .slice(0, 6)
  const leftAt = (id: string) =>
    (living.get(id) ?? [])
      .filter((animal) => !context.me.best[animal.id] && can(animal))
      // Those that live in the fewest other places first, as they're why anyone would come
      .sort(
        (a, b) =>
          (homes.get(a.id)?.length ?? 0) - (homes.get(b.id)?.length ?? 0) ||
          a.name.localeCompare(b.name),
      )

  const colourOf = (id: string) =>
    COLOURS[id] ?? world.biomes.find((biome) => biome.id === id)?.colour ?? '#6f8a72'

  // A chapter

  function chapterPages({ id, name, places, animals: its }: Chapter): Spread[] {
    const near = places.toSorted((a, b) => cost(a) - cost(b))
    return [
      {
        id: `about/${id}`,
        title: name,
        pages: () => [
          page(
            'contents',
            el('h3', { textContent: name }),
            el(
              'ul',
              {},
              ...near.map((each) =>
                line(
                  nameOf(each),
                  `${tally(living.get(each) ?? [])}. ${wayTo(each) || 'You can’t get there yet'}`,
                  `${pageOf(`scene/${each}`)}`,
                  `scene/${each}`,
                ),
              ),
            ),
          ),
          readingPage(context, 'habitat', id, () => book.still()),
        ],
      },
      ...places.toSorted((a, b) => nameOf(a).localeCompare(nameOf(b))).flatMap(areaPages),
      ...plates(`list/${id}`, `In ${name.toLowerCase()}`, '', its),
    ]
  }

  // An area

  function areaPages(id: string): Spread[] {
    const name = nameOf(id)
    const here = living.get(id) ?? []
    const everywhere = placesIn(guide, country).length
    const { landmark } = guide.towns.get(id) ?? {}
    const specials = specialsOf(id, here, (each) => (homes.get(each)?.length ?? 0) / everywhere)
    const isAll = specials.length === here.length
    const kinds = isAll ? [] : pagesOf(kindsOf(here))
    const leave = (spread: string, side: number, scroll: number) => (animal: AnimalSeed) => {
      cameFrom = { area: id, spread, side, scroll }
      openAnimal(animal.id)
    }
    return [
      {
        id: `scene/${id}`,
        title: name,
        pages: () =>
          areaScene(guide, drawings, id, specials, {
            pages: oneAtATime.matches ? 1 : 2,
            plaque: el(
              'div',
              { className: 'plaque' },
              el('h3', { textContent: name }),
              text(
                isAll
                  ? `${tally(here)}. Press an animal to read about it.`
                  : `What it’s known for. Turn over for all ${here.length} animals.`,
              ),
            ),
            isFound: (animal) => known(animal) === 2,
            open: (animal, side) => leave(`scene/${id}`, side, 0)(animal),
          }),
      },
      ...Array.from({ length: Math.ceil(kinds.length / 2) }, (_, i): Spread => {
        const spread = `kinds/${id}/${i}`
        const [left, right] = [kinds[i * 2], kinds[i * 2 + 1]]
        return {
          id: spread,
          title: `${capital(placeName(name))}: ${[left, right].flatMap((each) => each?.map((kind) => kind.name) ?? []).join(', ')}`,
          pages: () => [
            kindPage(left ?? [], 0, (...at) => leave(spread, ...at), spread),
            right && kindPage(right, 1, (...at) => leave(spread, ...at), spread),
          ],
        }
      }),
      {
        id: `area/${id}`,
        title: `About ${placeName(name)}`,
        pages: () => [realPlace(id, name), readingPage(context, 'area', id, () => book.still())],
      },
      ...(landmark
        ? [
            {
              id: `landmark/${id}`,
              title: landmark,
              pages: (): [HTMLElement, HTMLElement] => [
                landmarkPage(id, name, landmark),
                readingPage(context, 'landmark', id, () => book.still()),
              ],
            },
          ]
        : []),
    ]
  }

  /** Every animal of a kind or two, in rows, as a field guide has them */
  function kindPage(
    kinds: Kind[],
    side: number,
    leave: (side: number, scroll: number) => (animal: AnimalSeed) => void,
    spread: string,
  ): HTMLElement {
    const its = page(
      'kinds',
      ...kinds.flatMap(({ name, animals: some }) => [
        el('h3', { textContent: name }),
        el(
          'ul',
          { className: 'kind' },
          ...some.map((animal) => {
            const found = known(animal.id) === 2
            const press = el(
              'button',
              { type: 'button', onclick: () => leave(side, its.scrollTop)(animal) },
              picture(animal, found),
              el('span', { textContent: animal.name }),
            )
            press.classList.toggle('found', found)
            return el('li', {}, press)
          }),
        ),
      ]),
    )
    // Turning to a page puts it at its top, so go back down to where they were
    const last = cameFrom
    if (last?.spread === spread && last.side === side && last.scroll)
      whenSeen(its, async () => {
        await book.still()
        its.scrollTop = last.scroll
      })
    return its
  }

  /** A photo of the real place, and how it fits into the game */
  function realPlace(id: string, name: string): HTMLElement {
    const where = whereIs(guide, id)
    const list = (ids: string[]) =>
      new Intl.ListFormat('en-GB').format(ids.filter((each) => whereIs(guide, each)).map(nameOf))
    const towns = guide.townsOn(id)
    const { kind, landmark } = guide.towns.get(id) ?? {}
    const seas = list(guide.seasFrom(id).map((sea) => sea.id))
    const next = list([...new Set(where?.nextTo.map(({ to }) => to))])
    const port = guide.seas.get(id)?.town
    const holder = el('div', { className: 'holder' }, el('div', { className: 'space' }))
    whenStopped(
      holder,
      () => book.still(),
      () => void stickIn(id, name, holder),
    )
    const facts: [string, string][] = [
      [
        kind ? 'Kind of place' : 'Habitat',
        kind ? sortsOf([{ kind }]) : (habitatOf(guide, id)?.name ?? ''),
      ],
      ['Famous for', landmark ?? ''],
      [sortsOf(towns), list(towns.map((town) => town.id))],
      [where?.kind === 'town' ? 'Round it' : 'Next to', next],
      ['Out to sea', seas],
      ['Sail from', port ? nameOf(port) : ''],
      ['Travel', wayTo(id) || 'You can’t get there yet'],
      ['Animals', tally(living.get(id) ?? [])],
    ]
    return page(
      'area-page',
      el('h3', { textContent: name }),
      holder,
      el(
        'dl',
        {},
        ...facts
          .filter(([, words]) => words)
          .map(([label, words]) =>
            el('div', {}, el('dt', { textContent: label }), el('dd', { textContent: words })),
          ),
      ),
    )
  }

  /** A town's landmark, in the game and in real life */
  function landmarkPage(id: string, town: string, landmark: string): HTMLElement {
    const canvas = el('canvas', { width: 600, height: 450 })
    const own = plain(canvas, `${landmark}, as it is in the game`, 'As it is in the game')
    const holder = el('div', { className: 'holder' }, own)
    whenSeen(canvas, () => drawArea(canvas, guide, id, true))
    whenStopped(
      holder,
      () => book.still(),
      async () => {
        const real = await realPhoto(context, `landmark/${id}`)
        if (!real) return
        holder.append(tuckedIn(landmark, real.picture, () => holder.classList.toggle('swapped')))
        holder.classList.add('both')
        holder.after(real.credit)
      },
    )
    return page(
      'area-page',
      el('h3', { textContent: landmark }),
      holder,
      el('p', { textContent: `The famous landmark of ${town}. You can walk right up to it.` }),
    )
  }

  /** Their own best view of an area, and a real one if its article has one. Or else, the game's */
  async function stickIn(id: string, name: string, holder: HTMLElement) {
    const [mine, real] = await Promise.all([
      home
        .photosOn(id)
        .then(viewOfArea)
        .catch(() => undefined),
      realPhoto(context, `area/${id}`),
    ])
    const canvas = el('canvas', { width: 600, height: 450 })
    const stuck = () => {
      if (mine) {
        drawPhoto(canvas, mine, guide, drawings, 600)
        const photo = stuckIn(id, canvas, 'Your best view', '', () => openPhoto(mine, () => show()))
        photo.querySelector('button')?.setAttribute('aria-label', `Your best view of ${name}`)
        return photo
      }
      if (real) return
      drawArea(canvas, guide, id)
      return plain(canvas, `${name}, as it is in the game`, 'As it is in the game')
    }
    const own = stuck()
    const both = Boolean(own && real)
    holder.replaceChildren(
      ...(own ? [own] : []),
      ...(real
        ? [
            both
              ? tuckedIn(name, real.picture, () => holder.classList.toggle('swapped'))
              : plain(real.picture, `${name} in real life`, 'In real life'),
          ]
        : []),
    )
    holder.classList.toggle('both', both)
    if (real) holder.after(real.credit)
  }
  /** A photo that isn't for pressing */
  function plain(view: HTMLCanvasElement, label: string, caption: string): HTMLElement {
    view.role = 'img'
    view.ariaLabel = label
    return el(
      'figure',
      { className: 'stuck polaroid' },
      view,
      el('figcaption', { className: 'caption', textContent: caption }),
    )
  }

  // An animal

  function photoOf(n: number): Promise<Photo | undefined> {
    const before = photos.get(n)
    if (before) return before
    const asked = home.photos({ only: [n] }).then(({ photos: [photo] }) => photo)
    photos.set(n, asked)
    asked.catch(() => photos.delete(n))
    return asked
  }

  /** The one they pressed is on its page even if they've a better one */
  const pressedOf = ({ id }: AnimalSeed) =>
    from?.id === id && from.photo.n !== context.me.best[id]?.n ? from.photo : undefined

  /** Everything else in a photo, to turn to */
  function alsoIn({ seen }: Photo, animal: AnimalSeed): HTMLElement | undefined {
    const others = animals.filter(
      ({ id }) => id !== animal.id && seen.some((each) => each.id === id),
    )
    if (!others.length) return
    return el(
      'nav',
      { className: 'also', ariaLabel: 'Also featured on' },
      text('Also featured on', 'soft'),
      ...others.map(({ id, name }) => button(name, () => openAnimal(id))),
    )
  }

  function stuckPhoto(animal: AnimalSeed): HTMLElement {
    const best = context.me.best[animal.id]
    const pressed = pressedOf(animal)
    // Only its shape, which stays on the page behind the photo
    const space = el('div', { className: 'space' }, picture(animal, false))
    const holder = el('div', { className: 'holder' }, space)
    if (!best) return holder
    const words = text('Finding your photo…')
    space.append(words)
    whenSeen(holder, async () => {
      try {
        const [photo] = await Promise.all([pressed ?? photoOf(best.n), book.still()])
        if (!photo) throw new Error('No photo')
        const canvas = el('canvas', { width: 600, height: 450 })
        drawPhoto(canvas, photo, guide, drawings, 600)
        const got = pressed?.seen.find(({ id }) => id === animal.id)?.stars ?? best.stars
        const stuck = stuckIn(animal.id, canvas, nameOf(photo.map), stars(got), () =>
          openPhoto(photo, () => show()),
        )
        stuck
          .querySelector('button')
          ?.setAttribute(
            'aria-label',
            `Your ${pressed ? '' : 'best '}photo of ${animal.name}, with ${count(got, 'star')}`,
          )
        words.remove()
        holder.append(stuck)
        const also = alsoIn(photo, animal)
        if (also) holder.after(also)
        whenStopped(
          holder,
          () => book.still(),
          () => void addReal(animal, holder),
        )
      } catch (error) {
        words.textContent = problemOf(error)
      }
    })
    return holder
  }

  /** Put the animal in real life beside their photo, a little behind it. Not every one has a photo */
  async function addReal({ id, name, group: kind }: AnimalSeed, holder: HTMLElement) {
    if (kind === 'Legendary') return
    const real = await realPhoto(context, `animal/${id}`)
    if (!real) return
    holder.append(tuckedIn(name, real.picture, () => holder.classList.toggle('swapped')))
    holder.classList.add('both')
    holder.parentElement?.append(real.credit)
  }

  function livesIn(id: string): string {
    const all = (homes.get(id) ?? []).toSorted((a, b) => cost(a) - cost(b))
    const [nearest] = all
    if (!nearest) return 'Nobody knows'
    if (all.length > placesIn(guide, country).length * 0.6) return 'Nearly everywhere'
    const names = all.map((each) => placeName(nameOf(each)))
    return names.length > 4
      ? `${names.slice(0, 3).join(', ')} and ${names.length - 3} more`
      : new Intl.ListFormat('en-GB').format(names)
  }

  /** The way back to the area they pressed it in, at the same spot */
  function backToArea() {
    if (!cameFrom) return
    const { area, spread, side } = cameFrom
    const back = button(
      `Back to ${placeName(nameOf(area))}`,
      () => book.goTo(spread, side),
      'back-to',
    )
    back.prepend(icon('back'))
    return back
  }

  function animalPages(animal: AnimalSeed): Spread {
    const { id, name, scientific, rarity, cm } = animal
    return {
      id: `animal/${id}`,
      title: name,
      pages: () => {
        const best = context.me.best[id]
        const need = lacks(animal)
        const fact = (label: string, words: string) =>
          el('div', {}, el('dt', { textContent: label }), el('dd', { textContent: words }))
        return [
          page(
            'animal-page',
            backToArea(),
            el(
              'div',
              { className: 'name' },
              el('h3', { textContent: name }),
              ...(best
                ? shareCaught(animal, async () => pressedOf(animal) ?? photoOf(best.n))
                : []),
            ),
            el(
              'p',
              { className: 'soft' },
              el('i', { textContent: scientific }),
              ` · ${rarity}, ${animal.group.toLowerCase()}`,
            ),
            stuckPhoto(animal),
            el(
              'dl',
              {},
              fact('Look', capital(whereWords(animal))),
              fact('Found in', capital(livesIn(id))),
              best && fact('Size', `About ${cm.toLocaleString('en-GB')} cm`),
              fact(
                'You',
                best
                  ? `Photographed ${best.times === 1 ? 'once' : `${best.times} times`}${best.cm ? `. Longest ${best.cm} cm` : ''}`
                  : `${known(id) ? 'Seen, but not photographed yet' : 'Not seen yet'}${need ? `. ${need}` : ''}`,
              ),
            ),
          ),
          readingPage(context, 'animal', id, () => book.still()),
        ]
      },
    }
  }

  // Putting it together

  let spreads: Spread[] = []
  const pageOf = (id: string) => spreads.findIndex((each) => each.id === id) * 2 + 1

  function write(): Spread[] {
    const told = new Set<string>()
    const byName = animals.toSorted((a, b) => a.name.localeCompare(b.name))
    const places = nearest().map(({ id, here }) => ({ id, here }))
    return [
      contents(),
      ...places.flatMap(({ id, here }) =>
        plates(`place/${id}`, `Still to find in ${placeName(nameOf(id))}`, wayTo(id), here, {
          choosing: false,
          note: (animal) => (homes.get(animal.id)?.length === 1 ? 'Only found here' : ''),
        }),
      ),
      ...chapters.flatMap((chapter) => {
        // Each animal has one page, in the first chapter it's in
        const its = chapter.animals.filter(({ id }) => !told.has(id))
        for (const { id } of its) told.add(id)
        return [...chapterPages(chapter), ...its.map(animalPages)]
      }),
      ...plates('index', 'Everything, A to Z', '', byName),
    ]
  }

  function lookedUp(): Spread[] {
    const words = looking.toLowerCase().split(/\s+/).filter(Boolean)
    const has = new Map<string, string>()
    for (const { name, animals: its } of chapters)
      for (const { id } of its) has.set(id, `${has.get(id) ?? ''} ${name}`)
    const found = animals.filter((animal) => {
      const { id, name, scientific, group: kind, rarity } = animal
      const all =
        `${name} ${scientific} ${kind} ${rarity} ${whereWords(animal)} ${has.get(id)}`.toLowerCase()
      return words.every((word) => all.includes(word))
    })
    const named = (animal: AnimalSeed) =>
      words.some((word) => animal.name.toLowerCase().includes(word)) ? 0 : 1
    found.sort((a, b) => named(a) - named(b) || a.name.localeCompare(b.name))
    return plates('found', `Looking up “${looking.trim()}”`, '', found, { choosing: false })
  }

  function bind(at: string) {
    spreads = looking.trim() ? lookedUp() : write()
    book.bind(spreads, looking.trim() ? 'found/0' : at)
  }

  function openAnimal(id: string) {
    if (looking) {
      looking = ''
      look.value = ''
      bind(left.get(country) ?? 'contents')
    }
    book.goTo(`animal/${id}`)
  }

  const chapterAt = (id: string): string => {
    if (id.startsWith('index')) return 'index/0'
    const [kind = '', of = ''] = id.split('/')
    if (kind === 'animal')
      return `about/${chapters.find((each) => each.animals.some((animal) => animal.id === of))?.id}`
    if (['scene', 'kinds', 'area'].includes(kind)) return `about/${habitatOf(guide, of)?.id}`
    return ['about', 'list'].includes(kind) ? `about/${of}` : 'contents'
  }
  function markEdge(id: string) {
    for (const edge of edges.children) {
      const isOpen = (edge as HTMLElement).dataset.to === chapterAt(id)
      edge.ariaCurrent = isOpen ? 'true' : null
      // A country with many habitats has more of them than fit
      if (isOpen) edge.scrollIntoView({ block: 'nearest' })
    }
  }
  function drawEdges() {
    const edge = (name: string, to: string, colour: string) => {
      const press = button(name, () => {
        if (looking) {
          looking = ''
          look.value = ''
          bind(left.get(country) ?? 'contents')
        }
        book.goTo(to)
      })
      press.dataset.to = to
      press.style.setProperty('--tab', colour)
      return press
    }
    edges.replaceChildren(
      edge('Contents', 'contents', '#b98a3a'),
      edge('A to Z', 'index/0', '#8d8379'),
      ...chapters.map(({ id, name }) => edge(name, `about/${id}`, colourOf(id))),
    )
  }

  look.oninput = () => {
    looking = look.value
    bind(left.get(country) ?? 'contents')
  }

  /** Get a country's book off the shelf. */
  function fetchBook() {
    const { me } = context
    country ||= guide.placeOf(me.place)
    animals = guide.animalsIn(country).filter((animal) => !isSecret(animal))
    chapters = chaptersOf(guide, country, animals)
    ways = waysFrom(guide, me.place, me)
    homes.clear()
    living.clear()
    for (const id of placesIn(guide, country)) {
      const here = livingAt(guide, id, animals)
      living.set(id, here)
      for (const animal of here) homes.set(animal.id, [...(homes.get(animal.id) ?? []), id])
    }
    drawEdges()
  }

  function show(at = left.get(country) ?? 'contents') {
    fetchBook()
    bind(at)
    sheet.open('Guidebook', [book.view, edges], {
      back: from?.back,
      icon: 'guide',
      book: true,
      onAction: book.onAction,
      past: book.past,
      tool: el('label', { className: 'look-up' }, 'Look up ', look),
      tabs: world.places
        .filter((place) => place.open)
        .map(({ id, name }) => ({
          name,
          chosen: id === country,
          open: () => {
            country = id
            looking = ''
            look.value = ''
            show()
          },
        })),
    })
    // It couldn't scroll to the right habitat before it was on show
    if (book.open) markEdge(book.open.id)
    fade()
  }

  return {
    open() {
      from = undefined
      show()
    },
    /** Open it at the first page a photo's on. */
    openAt(photo: Photo, back?: () => void) {
      country = guide.placeOf(photo.map)
      looking = ''
      look.value = ''
      fetchBook()
      const id = pageFor(chapters, photo, context.me.best)
      if (!id) return openPhoto(photo, back)
      from = { photo, id, back }
      photos.set(photo.n, Promise.resolve(photo))
      show(`animal/${id}`)
    },
  }
}
