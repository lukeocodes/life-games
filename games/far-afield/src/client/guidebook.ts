import { habitatOf, type Where, whereIs } from '../play/data.ts'
import { livesOn } from '../play/meet.ts'
import type { SpotKind } from '../play/spots.ts'
import { type Way, waysFrom, wayWords } from '../play/ways.ts'
import { whereWords } from '../play/words.ts'
import type { AnimalSeed } from '../seeds/types.ts'
import type { Context } from './context.ts'
import { count, el } from './dom.ts'
import { learnMore } from './learn.ts'
import type { Sheet, Tab } from './sheet.ts'

type With = {
  picture: (animal: AnimalSeed, known: boolean) => HTMLElement
  tabs: (chosen: string) => Tab[]
}
const text = (words: string, className = '') => el('p', { textContent: words, className })
const stars = (n: number) => '★'.repeat(n) + '☆'.repeat(3 - n)

/** What's left to find in each country and where to go for it, and every species there is */
export function createGuidebook(context: Context, sheet: Sheet, { picture, tabs }: With) {
  const { guide } = context
  const { world } = guide
  let country = ''
  let group = ''
  let onlyKit = true

  const isSecret = ({ rarity, id }: AnimalSeed) =>
    // A legend stays a secret until someone's found it
    rarity === 'Once in a lifetime' && !context.me.best[id] && !context.me.met.includes(id)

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

  const placesIn = (id: string) =>
    [...world.towns.map((town) => town.id), ...guide.maps.keys()].filter(
      (each) => guide.placeOf(each) === id,
    )
  const onIt = (id: string, animals: AnimalSeed[]) => {
    const where = whereIs(guide, id) as Where
    const kinds = [...new Set(animals.flatMap(({ home }) => home))] as SpotKind[]
    // The beach and the shore are only on maps that touch the sea
    const here = where.sea ? kinds : kinds.filter((kind) => kind !== 'shore' && kind !== 'surf')
    return livesOn(animals, where, where.kind === 'sea' ? [...here, 'shoal'] : here)
  }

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

  function filters(animals: AnimalSeed[], again: () => void, kit: boolean): HTMLElement {
    const places = world.places
      .filter(({ open }) => open)
      .map(({ id, name }): [string, string] => [id, name])
    const groups = [...new Set(animals.map((animal) => animal.group))].sort()
    const only = el('input', { type: 'checkbox', checked: onlyKit })
    only.onchange = () => {
      onlyKit = only.checked
      again()
    }
    return el(
      'div',
      { className: 'links filters' },
      choose('Country', places, country, (id) => {
        country = id
        group = ''
        again()
      }),
      choose(
        'Show',
        [['', 'Everything'], ...groups.map((each): [string, string] => [each, each])],
        group,
        (id) => {
          group = id
          again()
        },
      ),
      kit && el('label', { className: 'check' }, only, ' Only what my kit can do'),
    )
  }

  function openMissing() {
    const { me } = context
    country ||= guide.placeOf(me.place)
    const animals = guide.animalsIn(country).filter((animal) => !isSecret(animal))
    const left = animals.filter(
      (animal) =>
        !me.best[animal.id] && (!group || animal.group === group) && (!onlyKit || can(animal)),
    )
    const ways = waysFrom(guide, me.place, me)
    const spread = new Map<string, number>()
    const areas = placesIn(country)
      .map((id) => ({ id, here: onIt(id, left), way: ways.get(id) as Way }))
      .filter(({ here, way }) => here.length && way)
    for (const { here } of areas)
      for (const { id } of here) spread.set(id, (spread.get(id) ?? 0) + 1)
    // Where they are, then what's cheapest and closest, then where there's most to find
    const cost = ({ way }: { way: Way }) => way.price + way.legs.length * 25
    areas.sort((a, b) => cost(a) - cost(b) || b.here.length - a.here.length)
    sheet.open(
      'Guidebook',
      [
        filters(animals, openMissing, true),
        text(
          `${count(left.length, 'species').replace(/speciess$/, 'species')} still to find${onlyKit ? ' with what you have' : ''}, and ${animals.filter(({ id }) => me.best[id]).length} of ${animals.length} found.`,
          'purse',
        ),
        ...areas.map(({ id, here, way }) => {
          const where = whereIs(guide, id) as Where
          const habitat = habitatOf(guide, id)
          const list = el('ul', { className: 'guide' })
          const area = el(
            'details',
            { className: 'area' },
            el(
              'summary',
              {},
              el(
                'span',
                {},
                el('strong', { textContent: where.name }),
                el('span', {
                  className: 'soft',
                  textContent: way.legs.length
                    ? `${wayWords(guide, way)}${way.price ? `, ${count(way.price, 'coin')}` : ''}`
                    : 'You’re here',
                }),
              ),
              el('span', { className: 'tag', textContent: `${here.length} to find` }),
            ),
            habitat &&
              el(
                'div',
                { className: 'habitat' },
                el('strong', { textContent: `Habitat: ${habitat.name}` }),
                learnMore(context, 'habitat', habitat.id, habitat.name),
              ),
            list,
          )
          const fill = () => {
            if (!area.open || list.children.length) return
            // Those that live in the fewest other places first, as they're why anyone would come
            const rows = here.toSorted(
              (a, b) =>
                (spread.get(a.id) ?? 0) - (spread.get(b.id) ?? 0) || a.name.localeCompare(b.name),
            )
            list.append(...rows.map((animal) => speciesRow(animal, spread.get(animal.id) === 1)))
          }
          area.addEventListener('toggle', fill)
          if (!way.legs.length) {
            area.open = true
            fill()
          }
          return area
        }),
        !areas.length && text('Nothing left to find here with these choices.'),
      ],
      { icon: 'guide', tabs: tabs('Still to find'), wide: true },
    )
  }

  function speciesRow(animal: AnimalSeed, onlyHere = false, places = ''): HTMLElement {
    const best = context.me.best[animal.id]
    const met = context.me.met.includes(animal.id)
    const need = lacks(animal)
    return el(
      'li',
      {},
      picture(animal, Boolean(best) || met),
      el(
        'div',
        {},
        el('strong', { textContent: animal.name }),
        el('p', { className: 'soft' }, el('i', { textContent: animal.scientific })),
        text(
          best
            ? `${stars(best.stars)} ${best.cm ? `Longest: ${best.cm} cm. ` : ''}Photographed ${best.times === 1 ? 'once' : `${best.times} times`}.`
            : `${met ? 'Seen, but not photographed yet. ' : ''}Look ${whereWords(animal)}.${need ? ` ${need}.` : ''}${onlyHere ? ' Only found here.' : ''}`,
          'soft',
        ),
        places && text(places, 'soft'),
        el('span', {
          className: `rarity ${animal.rarity.toLowerCase().replaceAll(' ', '-')}`,
          textContent: `${animal.rarity}`,
        }),
        learnMore(context, 'animal', animal.id, animal.name),
      ),
    )
  }

  function openSpecies() {
    const { me } = context
    country ||= guide.placeOf(me.place)
    const animals = guide.animalsIn(country).filter((animal) => !isSecret(animal))
    // Photographed, then seen, then the rest
    const known = (id: string) => (id in me.best ? 2 : me.met.includes(id) ? 1 : 0)
    const shown = animals
      .filter((animal) => !group || animal.group === group)
      .sort((a, b) => known(b.id) - known(a.id) || a.name.localeCompare(b.name))
    const homes = new Map<string, string[]>()
    for (const id of placesIn(country))
      for (const animal of onIt(id, shown)) {
        const names = homes.get(animal.id) ?? []
        names.push(whereIs(guide, id)?.name ?? '')
        homes.set(animal.id, names)
      }
    const all = placesIn(country).length
    const lives = (id: string) => {
      const names = homes.get(id) ?? []
      if (names.length > all * 0.6) return 'Found nearly everywhere.'
      return names.length > 5
        ? `Found in ${names.slice(0, 4).join(', ')} and ${names.length - 4} more.`
        : names.length
          ? `Found in ${new Intl.ListFormat('en-GB').format(names)}.`
          : ''
    }
    sheet.open(
      'Guidebook',
      [
        filters(animals, openSpecies, false),
        text(
          `${shown.filter(({ id }) => me.best[id]).length} of ${shown.length} photographed`,
          'purse',
        ),
        el(
          'ul',
          { className: 'guide' },
          ...shown.map((animal) => speciesRow(animal, false, lives(animal.id))),
        ),
      ],
      { icon: 'guide', tabs: tabs('All species'), wide: true },
    )
  }

  return { openMissing, openSpecies }
}
