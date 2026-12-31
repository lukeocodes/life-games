import type { LifeFrame } from '@life-games/life/frame'
import { drawnFrom } from '../play/trips.ts'
import type { MapSeed, OpenPlace, PlaceFile, PlaceSeed, WorldFile } from '../seeds/types.ts'
import type { Me } from '../server/play.ts'
import type { Api } from './api.ts'
import { type Surface, WAYS, wayColour } from './canvas.ts'
import { linkTo } from './context.ts'
import { CountryView } from './country.ts'
import { button, count, el, tile } from './dom.ts'
import { type Found, GlobeView, type Travels } from './globe.ts'
import { icon } from './icons.ts'
import { learnMore } from './learn.ts'
import type { Point } from './projection.ts'
import { actionFor } from './settings.ts'
import { shapesOf } from './shapes.ts'

const SIDES: Record<string, string> = { N: 'north', E: 'east', S: 'south', W: 'west' }
const SOURCES = [
  ['Natural Earth', 'https://www.naturalearthdata.com'],
  ['Ecoregions2017 by RESOLVE', 'https://ecoregions.appspot.com'],
  ['CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/'],
] as const

export async function get<T>(name: string): Promise<T> {
  const response = await fetch(`/seeds/${name}.json`)
  if (!response.ok) throw new Error(`Couldn't get ${name}`)
  return response.json()
}

type Atlas = {
  api: Api
  life: LifeFrame | undefined
  world: WorldFile
  surface: Surface
  say: (text: string) => void
  /** Where they are and have been, once they're playing */
  been: () => Pick<Me, 'place' | 'maps' | 'towns' | 'trips'> | undefined
  close: () => void
}

/** The globe, and the page beside it. Call what it gives back to show it. */
export function createAtlas({ api, life, world, surface, say, been, close }: Atlas) {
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

  const back = () => {
    open = false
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

  function showFound(found?: Found) {
    const place = found && 'place' in found ? found.place : undefined
    globe.travels = travels()
    globe.chosen = place?.id ?? (found && 'area' in found ? `area:${found.area.id}` : undefined)
    surface.redraw()
    panel.replaceChildren(
      ...backToGame(),
      ...journeys(globe.travels),
      ...(place ? [placeCard(place)] : found && 'area' in found ? [areaCard(found.area)] : []),
      ...listOfPlaces(),
      about(),
    )
    if (place) say(`${place.name}. ${place.open ? 'Open' : 'Not open yet'}`)
  }

  const heading = (name: string, ...way: Parameters<typeof tile>) =>
    el('header', {}, tile(...way), el('h2', { textContent: name }))
  const backToGame = () =>
    been()
      ? [heading('World map', 'Back', 'Esc', icon('close'), back)]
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
          const choose = button(place.name, () => {
            globe.face(place)
            showFound({ place })
          })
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
      el('p', { className: 'links' }, ...SOURCES.map(([name, url]) => linkTo(life, name, url))),
    )

  // One place

  async function showPlace(place: PlaceSeed) {
    let file: PlaceFile
    try {
      file = await get<PlaceFile>(place.id)
    } catch {
      say(`${place.name} didn't load. Try again.`)
      panel.prepend(
        el('p', { className: 'problem', textContent: `${place.name} didn't load. Try again.` }),
      )
      return
    }
    const opened = new CountryView(surface, world, shapes, place, file, travels())
    country = opened
    zoom.hidden = true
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
    panel.querySelector('button')?.focus()
  }

  const backToGlobe = (place: PlaceSeed) =>
    heading(place.name, 'Globe', 'Esc', icon('back'), () => showGlobe({ place }))

  function showMaps(place: PlaceSeed, file: OpenPlace, view: CountryView) {
    const parts = file.nations.length ? file.nations : [{ id: '', name: 'Maps' }]
    const used = [...new Set(file.maps.map((map) => map.biome))]
    panel.replaceChildren(
      backToGlobe(place),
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
      towns.length > 0 && `Town: ${listed(towns.map((town) => town.name))}`,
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
          learnMore({ api, life }, 'habitat', map.biome, biomes.get(map.biome)?.name ?? ''),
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

  const pointers = new Map<number, Point>()
  let moved = 0
  const at = (event: MouseEvent): Point => {
    const box = canvas.getBoundingClientRect()
    return [event.clientX - box.left, event.clientY - box.top]
  }
  const spread = () => {
    const [a, b] = [...pointers.values()]
    return a && b ? Math.hypot(a[0] - b[0], a[1] - b[1]) : 0
  }
  canvas.addEventListener('pointerdown', (event) => {
    if (!open) return
    if (!pointers.size) moved = 0
    pointers.set(event.pointerId, at(event))
    canvas.setPointerCapture(event.pointerId)
  })
  canvas.addEventListener('pointermove', (event) => {
    const before = pointers.get(event.pointerId)
    if (!before) return
    const now = at(event)
    const wide = spread()
    pointers.set(event.pointerId, now)
    moved += Math.hypot(now[0] - before[0], now[1] - before[1])
    if (country) return
    if (pointers.size > 1) globe.zoomBy(spread() / (wide || 1))
    else if (moved > 4) globe.turn(now[0] - before[0], now[1] - before[1])
  })
  const lift = (event: PointerEvent) => {
    const tapped = pointers.delete(event.pointerId) && event.type === 'pointerup' && moved <= 4
    if (tapped && !pointers.size) pick(at(event))
  }
  canvas.addEventListener('pointerup', lift)
  canvas.addEventListener('pointercancel', lift)
  canvas.addEventListener(
    'wheel',
    (event) => {
      if (country || !open) return
      event.preventDefault()
      globe.zoomBy(Math.exp(-event.deltaY * 0.0015))
    },
    { passive: false },
  )

  function pick(point: Point) {
    if (!country) return showFound(globe.find(point))
    const id = country.find(point)
    panel.querySelector<HTMLElement>(`[data-map="${id}"]`)?.click()
  }

  window.addEventListener('keydown', (event) => {
    if (!open || event.defaultPrevented) return
    const typing = event.target instanceof HTMLInputElement
    const leaving = event.key === 'Escape'
    if (country) {
      if (leaving) panel.querySelector('button')?.click()
      return
    }
    // The keys that open the menu and the map also close this
    const action = typing ? '' : actionFor(event)
    if (been() && !event.repeat && (leaving || action === 'map' || action === 'menu')) {
      event.stopImmediatePropagation()
      return back()
    }
    if (typing) return
    if (event.target instanceof HTMLElement && event.key === 'Enter' && event.target !== view)
      return
    // The list scrolls with the arrows
    if (event.key.startsWith('Arrow') && panel.contains(document.activeElement)) return
    const step = 40
    const keys: Record<string, () => void> = {
      ArrowLeft: () => globe.turn(step, 0),
      ArrowRight: () => globe.turn(-step, 0),
      ArrowUp: () => globe.turn(0, step),
      ArrowDown: () => globe.turn(0, -step),
      '+': () => globe.zoomBy(1.3),
      '=': () => globe.zoomBy(1.3),
      '-': () => globe.zoomBy(1 / 1.3),
      Enter: () => pick([surface.width / 2, surface.height / 2]),
    }
    const act = keys[event.key]
    if (!act) return
    event.preventDefault()
    act()
  })
  zoom.replaceChildren(
    tile('Zoom in', '+', icon('plus'), () => globe.zoomBy(1.4)),
    tile('Zoom out', '−', icon('minus'), () => globe.zoomBy(1 / 1.4)),
  )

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
  }
}

/** For searching, so that "sao tome" finds São Tomé. */
const plain = (text: string) =>
  text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replaceAll("'", '’').trim()

const listed = (items: (string | undefined)[]) =>
  new Intl.ListFormat('en-GB').format(items.filter((item) => item !== undefined))
