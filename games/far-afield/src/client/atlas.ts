import type { Me } from '../play/play.ts'
import { drawnFrom } from '../play/trips.ts'
import { sortsOf } from '../play/words.ts'
import type { MapSeed, OpenPlace, PlaceFile, PlaceSeed, WorldFile } from '../seeds/types.ts'
import { type Surface, WAYS, wayColour } from './canvas.ts'
import { linkTo } from './context.ts'
import { CountryView } from './country.ts'
import { button, count, el, tile } from './dom.ts'
import { listenForHands, wheelTimes } from './gestures.ts'
import { type Found, GlobeView, type Travels } from './globe.ts'
import { icon } from './icons.ts'
import { learnMore } from './learn.ts'
import { getFile } from './loading.ts'
import type { Point } from './projection.ts'
import type { Provider } from './providers/provider.ts'
import { isWay, label, labelsButton, meant, reach, type Way } from './reach.ts'
import { isCalm, keyFor, onSettings } from './settings.ts'
import { shapesOf } from './shapes.ts'

const SIDES: Record<string, string> = { N: 'north', E: 'east', S: 'south', W: 'west' }
const SOURCES = [
  ['Natural Earth', 'https://www.naturalearthdata.com'],
  ['Ecoregions2017 by RESOLVE', 'https://ecoregions.appspot.com'],
  ['CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/'],
] as const

type Atlas = {
  provider: Provider
  world: WorldFile
  places: Record<string, PlaceFile>
  surface: Surface
  say: (text: string) => void
  /** Where they are and have been, once they're playing */
  been: () => Pick<Me, 'place' | 'maps' | 'towns' | 'trips'> | undefined
  close: () => void
}

/** The globe, and the page beside it. Call what it gives back to show it. */
export function createAtlas({ provider, world, places, surface, say, been, close }: Atlas) {
  const find = <T extends HTMLElement>(selector: string) => document.querySelector(selector) as T
  const { canvas } = surface
  const view = find('#view')
  const panel = find('#panel')
  const zoom = find('.zoom')
  // Everything but what the panel covers, which is the side, or on a phone the bottom
  const covered = (): [number, number] => {
    const [whole, over] = [view.getBoundingClientRect(), panel.getBoundingClientRect()]
    return over.width > whole.width * 0.6
      ? [0, whole.bottom - over.top]
      : [whole.right - over.left, 0]
  }
  const shapes = shapesOf(world.outline)
  const globe = new GlobeView(surface, world, shapes)
  const biomes = new Map(world.biomes.map((biome) => [biome.id, biome]))
  let country: CountryView | undefined
  let open = false
  /** Whichever they're looking at */
  const shown = () => country ?? globe

  let moving = 0
  const still = () => cancelAnimationFrame(moving)
  /** Do something every frame until it says to stop, or they put a finger on it */
  const keepMoving = (step: (time: number) => boolean) => {
    still()
    let last = performance.now()
    const next = (now: number) => {
      const time = Math.max(0, Math.min(40, now - last))
      last = now
      if (step(time)) moving = requestAnimationFrame(next)
    }
    moving = requestAnimationFrame(next)
  }

  const back = () => {
    still()
    open = false
    label(undefined)
    zoom.hidden = true
    surface.covered = () => [0, 0]
    close()
    surface.fit()
  }

  /** Everywhere they've travelled, ready to draw */
  const travels = () => {
    const me = been()
    return me && { ...drawnFrom(world, me.trips, me.towns), here: me.trips.last }
  }
  const lineKey = (names: (keyof typeof WAYS)[]) =>
    names.map((name) => {
      const line = el('span', { className: 'line' })
      line.style.background = `var(--${name})`
      return el('li', {}, line, WAYS[name])
    })

  // The globe

  function showGlobe(chosen?: Found) {
    country = undefined
    zoom.hidden = false
    view.setAttribute('aria-label', 'Globe')
    surface.draw = globe.draw
    surface.redraw()
    showFound(chosen)
  }

  function choosePlace(place: PlaceSeed) {
    showFound({ place })
    globe.face(place)
  }

  function showFound(found?: Found) {
    still()
    const place = found && 'place' in found ? found.place : undefined
    globe.travels = travels()
    globe.chosen = place?.id ?? (found && 'area' in found ? `area:${found.area.id}` : undefined)
    surface.redraw()
    panel.replaceChildren(
      ...backToGame(),
      hint(),
      ...journeys(globe.travels),
      ...(place ? [placeCard(place)] : found && 'area' in found ? [areaCard(found.area)] : []),
      ...listOfPlaces(),
      about(),
    )
    if (place) say(`${place.name}. ${place.open ? 'Open' : 'Not open yet'}`)
  }

  const heading = (name: string, ...way: Parameters<typeof tile>) =>
    el(
      'header',
      {},
      tile(...way),
      el('h2', { textContent: name }),
      labelsButton(() => panel),
    )
  /** How to get from the map to the list and back. Hidden where there's no keyboard */
  const hint = () =>
    el('p', {
      className: 'soft key-hint',
      textContent: `The arrow keys pick somewhere on the map, and ${keyFor('use')} opens it. ${keyFor('after')} goes to this list, and ${keyFor('before')} back to the map.`,
    })
  const backToGame = () =>
    been()
      ? [heading('World map', 'Back', keyFor('menu'), icon('close'), back)]
      : [el('h2', { textContent: 'World map' })]

  function journeys(been: Travels | undefined) {
    if (!been) return []
    const used = new Set(been.lines.map(({ by }) => wayColour(by)))
    const key = (Object.keys(WAYS) as (keyof typeof WAYS)[]).filter((name) => used.has(name))
    if (!key.length)
      return [
        el('p', { className: 'soft', textContent: 'Your journeys will show up here as lines.' }),
      ]
    return [el('ul', { className: 'key', ariaLabel: 'Your journeys' }, ...lineKey(key))]
  }

  const placeCard = (place: PlaceSeed) =>
    el(
      'section',
      { className: 'card' },
      el('h2', { textContent: place.name }),
      el('p', {
        textContent: place.open
          ? `${count(place.maps, 'map')} to explore.`
          : `Not open yet. It will have ${count(place.maps, 'map')}.`,
      }),
      button(
        place.open ? `Open ${place.name}` : 'See its outline',
        () => void showPlace(place),
        place.open ? 'main' : '',
      ),
    )

  const areaCard = (area: { label: string }) =>
    el(
      'section',
      { className: 'card' },
      el('h2', { textContent: area.label || 'Unsettled area' }),
      el('p', {
        textContent:
          "Its status isn't settled, so we draw it with a dotted edge and don't say which place it belongs to.",
      }),
    )

  function listOfPlaces() {
    const list = el('ul', { className: 'places' })
    const search = el('input', { type: 'search', placeholder: 'Find a place' })
    search.setAttribute('aria-label', 'Find a place')
    const fill = () => {
      const words = plain(search.value)
      const places = world.places
        .filter((place) => plain(place.name).includes(words))
        .sort((a, b) => Number(b.open) - Number(a.open) || a.name.localeCompare(b.name))
      list.replaceChildren(
        ...places.map((place) => {
          const choose = button(place.name, () => choosePlace(place))
          if (place.open) choose.append(el('span', { className: 'tag', textContent: 'Open' }))
          else choose.className = 'locked'
          return el('li', {}, choose)
        }),
      )
      if (!places.length) list.append(el('li', { textContent: 'No place by that name' }))
    }
    search.addEventListener('input', fill)
    fill()
    return [search, list]
  }

  const about = () =>
    el(
      'details',
      {},
      el('summary', { textContent: 'About this map' }),
      el('p', {
        textContent:
          "A dotted edge marks an area whose status isn't settled. We follow the United Nations where it has a position, and we aren't taking sides.",
      }),
      el('p', {
        textContent:
          'Outlines come from Natural Earth. Landscapes come from Ecoregions2017 under CC BY 4.0, and we changed them to make our maps.',
      }),
      el('p', { className: 'links' }, ...SOURCES.map(([name, url]) => linkTo(provider, name, url))),
    )

  // One place

  async function showPlace(place: PlaceSeed) {
    let file: PlaceFile
    try {
      file = places[place.id] ?? (await getFile<PlaceFile>(place.id))
    } catch {
      say(`${place.name} didn't load. Try again.`)
      panel.prepend(
        el('p', { className: 'problem', textContent: `${place.name} didn't load. Try again.` }),
      )
      return
    }
    const opened = new CountryView(surface, world, shapes, place, file, travels())
    still()
    country = opened
    view.setAttribute('aria-label', `Map of ${place.name}`)
    surface.draw = opened.draw
    surface.redraw()
    say(place.name)
    if (file.open) showMaps(place, file, opened)
    else
      panel.replaceChildren(
        backToGlobe(place),
        el('p', {
          textContent: `${place.name} isn't open yet. This is how we'll split it into ${count(place.maps, 'map')}.`,
        }),
      )
    panel.scrollTop = 0
    // Anyone looking round with keys carries on from the map
    if (!view.contains(document.activeElement)) panel.querySelector('button')?.focus()
  }

  const backToGlobe = (place: PlaceSeed) =>
    heading(place.name, 'Globe', keyFor('back'), icon('back'), () => showGlobe({ place }))

  const leaveCountry = () => {
    const was = country?.place
    if (was) showGlobe({ place: was })
    view.focus()
  }

  function showMaps(place: PlaceSeed, file: OpenPlace, view: CountryView) {
    const parts = file.nations.length ? file.nations : [{ id: '', name: 'Maps' }]
    const used = [...new Set(file.maps.map((map) => map.biome))]
    panel.replaceChildren(
      backToGlobe(place),
      hint(),
      el('div', { id: 'chosen' }, el('p', { textContent: 'Pick a map to see what it’s like.' })),
      el(
        'ul',
        { className: 'key' },
        ...used.map((id) => el('li', {}, swatch(id), biomes.get(id)?.name)),
        ...lineKey(
          world.seas.some(({ town }) => town.startsWith(place.id))
            ? ['by-air', 'by-sea', 'by-land']
            : ['by-air', 'by-land'],
        ),
      ),
      ...(been()
        ? [
            el('p', {
              className: 'soft',
              textContent:
                'Thick lines are journeys you’ve made. Thin ones are flights and trains you could take.',
            }),
          ]
        : []),
      ...parts.flatMap((part) => [
        el('h3', { textContent: part.name }),
        el(
          'ul',
          { className: 'maps' },
          ...file.maps
            .filter((map) => !part.id || map.part === part.id)
            .map((map) => {
              const choose = button(map.name, () => chooseMap(file, view, map))
              choose.dataset.map = map.id
              choose.prepend(swatch(map.biome))
              return el('li', {}, choose)
            }),
        ),
      ]),
    )
  }

  function chooseMap(file: OpenPlace, view: CountryView, map: MapSeed) {
    view.choose(map.id)
    for (const each of panel.querySelectorAll<HTMLElement>('[data-map]'))
      each.toggleAttribute('aria-current', each.dataset.map === map.id)
    const towns = world.towns.filter((town) => town.map === map.id)
    const next = map.nextTo.flatMap(({ to }) => {
      const own = file.maps.find((other) => other.id === to)
      return own ? [own] : []
    })
    const abroad = [...new Set(map.nextTo.map(({ to }) => to.slice(0, 2)))]
      .filter((id) => !map.id.startsWith(id))
      .map((id) => world.places.find((place) => place.id === id)?.name)
    const sea = [...map.sea].map((side) => SIDES[side])
    const here = been()
    const facts = [
      here?.place === map.id || towns.some(({ id }) => id === here?.place)
        ? 'You are here'
        : here && (here.maps.includes(map.id) ? 'You’ve been here' : 'You haven’t been here yet'),
      biomes.get(map.biome)?.name,
      towns.length > 0 && `${sortsOf(towns)}: ${listed(towns.map((town) => town.name))}`,
      sea.length === 4 ? 'Sea all round' : sea.length > 0 && `Sea to the ${listed(sea)}`,
      abroad.length > 0 && `Borders ${listed(abroad)}`,
    ].filter(Boolean)
    document
      .querySelector('#chosen')
      ?.replaceChildren(
        el(
          'section',
          { className: 'card' },
          el('h3', { textContent: map.name }),
          el('ul', {}, ...facts.map((fact) => el('li', { textContent: String(fact) }))),
          next.length > 0 && el('p', { textContent: 'You can walk to:' }),
          el(
            'p',
            { className: 'links' },
            ...next.map((other) => button(other.name, () => chooseMap(file, view, other))),
          ),
          learnMore({ provider }, 'habitat', map.biome, biomes.get(map.biome)?.name ?? ''),
        ),
      )
    panel.scrollTo({ top: 0 })
    say(`${map.name}. ${facts.join('. ')}`)
  }

  const swatch = (biome: string) => {
    const dot = el('span', { className: 'swatch' })
    dot.style.background = biomes.get(biome)?.colour ?? ''
    return dot
  }

  // Hands

  listenForHands(canvas, {
    ready: () => open,
    hold: still,
    move({ dx, dy, times, at }) {
      shown().turn(dx, dy)
      if (times !== 1) shown().zoomBy(times, at)
    },
    press: pick,
    twice(at) {
      const view = shown()
      if (isCalm()) return view.zoomBy(2, at)
      let left = 220
      keepMoving((time) => {
        const some = Math.min(left, time)
        view.zoomBy(2 ** (some / 220), at)
        left -= some
        return left > 0
      })
    },
    flick(vx, vy) {
      if (isCalm()) return
      let [x, y] = [vx, vy]
      keepMoving((time) => {
        shown().turn(x * time, y * time)
        const less = 0.996 ** time
        x *= less
        y *= less
        return Math.hypot(x, y) > 0.02
      })
    },
  })
  canvas.addEventListener(
    'wheel',
    (event) => {
      if (!open) return
      event.preventDefault()
      shown().zoomBy(wheelTimes(event), [event.offsetX, event.offsetY])
    },
    { passive: false },
  )

  function pick(point: Point) {
    if (!country) return showFound(globe.find(point))
    const id = country.find(point)
    if (id) press(id)
  }
  const press = (id: string) => panel.querySelector<HTMLElement>(`[data-map="${id}"]`)?.click()

  window.addEventListener('keydown', (event) => {
    if (!open || event.defaultPrevented) return
    const action = meant(event)
    if (!action) return
    const inList = panel.contains(document.activeElement)
    const leaving = ['menu', 'back', 'map', 'world'].includes(action)
    const act: Record<string, () => void> = {
      closer: () => shown().zoomBy(1.3),
      wider: () => shown().zoomBy(1 / 1.3),
      before: () => view.focus(),
      after: () => toList(),
    }
    if (leaving) {
      if (event.repeat) return
      // Back goes up one, and so does the key that closes things, from a country to the globe
      if (country && (action === 'menu' || action === 'back')) leaveCountry()
      else if (been()) back()
      else return
      event.stopImmediatePropagation()
    } else if (act[action]) act[action]()
    else if (!inList && isWay(action)) moveOn(action)
    else if (!inList && action === 'use') {
      if (!event.repeat) openChosen()
    } else if (!reach(panel, event)) return
    event.preventDefault()
  })
  /** Pick out whatever's next that way on the map. */
  function moveOn(way: Way) {
    const id = country?.next(way)
    if (id) {
      country?.face(id)
      press(id)
    }
    const place = country ? undefined : globe.next(way)
    if (place) choosePlace(place)
  }
  function openChosen() {
    const place = world.places.find(({ id }) => id === globe.chosen)
    if (country) toList()
    else if (place) void showPlace(place)
    else pick([surface.width / 2, surface.height / 2])
  }
  /** Go from the map to what's beside it, where the walking keys move between things. */
  const toList = () => {
    const first = panel.querySelector<HTMLElement>('[aria-current], .card button.main, li button')
    first?.focus()
  }
  const drawZoom = () =>
    zoom.replaceChildren(
      tile('Zoom in', keyFor('closer'), icon('plus'), () => shown().zoomBy(1.4)),
      tile('Zoom out', keyFor('wider'), icon('minus'), () => shown().zoomBy(1 / 1.4)),
    )
  drawZoom()
  onSettings(drawZoom)

  return () => {
    open = true
    document.querySelector('#game')?.classList.remove('walking')
    surface.covered = covered
    surface.fit()
    const id = been()?.place.slice(0, 2)
    const place = world.places.find((each) => each.id === id)
    if (place) globe.face(place)
    showGlobe(place && { place })
    view.focus()
    label(panel)
  }
}

/** For searching, so that "sao tome" finds São Tomé. */
const plain = (text: string) =>
  text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replaceAll("'", '’').trim()

const listed = (items: (string | undefined)[]) =>
  new Intl.ListFormat('en-GB').format(items.filter((item) => item !== undefined))
