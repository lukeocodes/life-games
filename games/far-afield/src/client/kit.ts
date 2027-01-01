import { CHOICES } from '../art/person.ts'
import { DYES } from '../art/things.ts'
import { fitsSlot, type Looks, SLOTS, SWITCHED } from '../play/save.ts'
import type { Context } from './context.ts'
import { button, count, el } from './dom.ts'
import { thingIcon, wearIcon } from './icons.ts'
import { portrait } from './portrait.ts'
import { keyFor } from './settings.ts'
import type { Sheet } from './sheet.ts'
import { play } from './sound.ts'

/** Something to pick up: a thing they own, clothes, or whatever's in a slot or on their body */
type Held =
  | { from: 'kit'; id: string }
  | { from: 'wear'; part: string; id: string }
  | { from: 'slot'; slot: number; id: string }

/** The places on the body, in the order they're read out, and which side of it they sit */
const BODY: [part: string, name: string][] = [
  ['hat', 'Head'],
  ['glasses', 'Eyes'],
  ['top', 'Top'],
  ['coat', 'Coat'],
  ['legs', 'Legs'],
  ['feet', 'Feet'],
  ['bag', 'Back'],
  ['camera', 'Camera'],
  ['lens', 'Lens'],
]
const WORN = ['hat', 'glasses', 'top', 'coat', 'legs', 'feet', 'bag']

/**
 * Their bag, their body and their numbered slots. Things can be dragged between them, or picked
 * with a press and put somewhere with the buttons that come up, which works from a keyboard too.
 */
export function createKit(context: Context, sheet: Sheet) {
  const { guide } = context
  let tab: 'kit' | 'clothes' = 'kit'
  let picked: Held | undefined

  const kindOf = (id: string) => guide.kit.get(id)?.kind ?? ''
  const nameOf = (held: Held) =>
    held.from === 'wear'
      ? held.part === 'top'
        ? 'Top'
        : (CHOICES[held.part]?.options.find(({ id }) => id === held.id)?.name ?? '')
      : (guide.kit.get(held.id)?.name ?? '')

  /** What can be put on that part of the body */
  function wearFor(part: string, id: string): [part: string, id: string] | undefined {
    const kind = kindOf(id)
    if (kind === 'camera' && part === 'camera') return ['camera', id]
    if (kind === 'lens' && part === 'lens') return ['lens', id]
    // Boots and jackets from a shop are clothes too
    for (const each of ['coat', 'feet']) {
      const option = CHOICES[each]?.options.find(({ needs }) => needs === id)
      if (option && part === each) return [each, option.id]
    }
    return
  }

  async function wear(looks: Looks) {
    context.me.looks = { ...context.me.looks, ...looks }
    play('put')
    show()
    await context.act('looks', { looks: context.me.looks })
    show()
  }
  async function use(what: object) {
    play('put')
    await context.act('use', what)
    show()
  }
  const slotted = (id: string, slot: number, from?: number) => {
    const slots = [...context.me.slots]
    const before = from ?? slots.indexOf(id)
    // Two things swap places, so nothing falls out
    if (before >= 0) slots[before] = slots[slot] ?? ''
    slots[slot] = id
    return use({ slots })
  }
  const unslot = (slot: number) => use({ slots: context.me.slots.with(slot, '') })

  /** Put on, or take off, whatever this is. */
  function putOn(part: string, id: string) {
    if (part === 'camera') return use({ camera: id })
    if (part === 'lens') return use({ lens: id })
    return wear({ [part]: id })
  }
  const canTakeOff = (part: string) =>
    part === 'lens'
      ? context.me.lens !== ''
      : CHOICES[part]?.options.some(({ id }) => id === 'none') === true &&
        context.me.looks[part] !== 'none'
  const takeOff = (part: string) => putOn(part, part === 'lens' ? '' : 'none')

  /** What letting go of something here would do, if anything */
  function dropOn(held: Held, target: HTMLElement): (() => unknown) | undefined {
    const { slot, part, bag } = target.dataset
    if (slot !== undefined) {
      if (held.from === 'wear') return
      const item = guide.kit.get(held.id)
      if (!item || !fitsSlot(item)) return
      return () => slotted(held.id, Number(slot), held.from === 'slot' ? held.slot : undefined)
    }
    if (part !== undefined) {
      if (held.from === 'wear') return held.part === part ? () => putOn(part, held.id) : undefined
      const fits = wearFor(part, held.id)
      return fits && (() => putOn(...fits))
    }
    if (bag !== undefined) {
      if (held.from === 'slot') return () => unslot(held.slot)
      if (held.from === 'wear' && context.me.looks[held.part] === held.id && canTakeOff(held.part))
        return () => takeOff(held.part)
      if (held.from === 'kit' && context.me.lens === held.id) return () => takeOff('lens')
    }
    return
  }

  // Dragging

  function draggable(tile: HTMLElement, held: Held) {
    tile.addEventListener('pointerdown', (event) => {
      if (!event.isPrimary || event.button) return
      const { pointerId, pointerType, clientX, clientY } = event
      let ghost: HTMLElement | undefined
      let over: HTMLElement | undefined
      const hands = new AbortController()
      const { signal } = hands
      const dialog = tile.closest('dialog') as HTMLElement
      const lift = () => {
        const picture = tile.querySelector('canvas')
        if (!picture) return
        const copy = el('canvas', { width: 128, height: 128, className: 'thing ghost' })
        copy.getContext('2d')?.drawImage(picture, 0, 0)
        ghost = copy
        dialog.append(copy)
        dialog.classList.add('dragging')
        for (const each of dialog.querySelectorAll<HTMLElement>('[data-slot], [data-part]'))
          each.classList.toggle('fits', dropOn(held, each) !== undefined)
        move(clientX, clientY)
      }
      const move = (x: number, y: number) => {
        if (!ghost) return
        ghost.style.left = `${x}px`
        ghost.style.top = `${y}px`
        const under = document
          .elementFromPoint(x, y)
          ?.closest<HTMLElement>('[data-slot], [data-part], [data-bag]')
        const next = under && dropOn(held, under) ? under : undefined
        if (next === over) return
        over?.classList.remove('over')
        next?.classList.add('over')
        over = next
      }
      // On a touch screen a swipe scrolls, and holding for a moment picks things up
      const wait = pointerType === 'touch' ? setTimeout(lift, 220) : undefined
      const end = (dropped: boolean) => {
        clearTimeout(wait)
        hands.abort()
        dialog.classList.remove('dragging')
        for (const each of dialog.querySelectorAll('.fits, .over'))
          each.classList.remove('fits', 'over')
        if (!ghost) return
        ghost.remove()
        // The press that comes after a drag isn't meant for the tile
        tile.addEventListener('click', stop, { capture: true, once: true })
        setTimeout(() => tile.removeEventListener('click', stop, { capture: true }), 50)
        if (dropped && over) void dropOn(held, over)?.()
      }
      window.addEventListener(
        'pointermove',
        (moved) => {
          if (moved.pointerId !== pointerId) return
          const far = Math.hypot(moved.clientX - clientX, moved.clientY - clientY)
          if (!ghost && far > 6) {
            if (pointerType === 'touch') return end(false)
            lift()
          }
          move(moved.clientX, moved.clientY)
        },
        { signal },
      )
      window.addEventListener('touchmove', (touch) => ghost && touch.preventDefault(), {
        passive: false,
        signal,
      })
      window.addEventListener('pointerup', (up) => up.pointerId === pointerId && end(true), {
        signal,
      })
      window.addEventListener('pointercancel', () => end(false), { signal })
    })
    tile.addEventListener('contextmenu', (event) => event.preventDefault())
    return tile
  }
  const stop = (event: Event) => {
    event.stopImmediatePropagation()
    event.preventDefault()
  }

  // Tiles

  const same = (a: Held | undefined, b: Held) =>
    a?.from === b.from &&
    a.id === b.id &&
    (a as { part?: string }).part === (b as { part?: string }).part

  function tile(held: Held, picture: HTMLElement, note = ''): HTMLElement {
    const it = el(
      'button',
      {
        type: 'button',
        className: 'tile',
        title: nameOf(held),
        onclick: () => {
          picked = same(picked, held) ? undefined : held
          show()
        },
      },
      picture,
      note && el('span', { className: 'dot', textContent: note }),
    )
    it.setAttribute('aria-label', note ? `${nameOf(held)}, ${note}` : nameOf(held))
    it.setAttribute('aria-pressed', String(same(picked, held)))
    return draggable(it, held)
  }

  /** What's on a part of the body now */
  function onBody(part: string): { held: Held; picture: HTMLElement } | undefined {
    const { me } = context
    if (part === 'camera' || part === 'lens') {
      const id = me[part]
      return id ? { held: { from: 'kit', id }, picture: thingIcon(id) } : undefined
    }
    const id = part === 'top' ? 'top' : (me.looks[part] ?? '')
    if (!id || id === 'none') return
    return { held: { from: 'wear', part, id }, picture: wearIcon(part, id, me.looks) }
  }

  function bodySlot([part, name]: [string, string]): HTMLElement {
    const on = onBody(part)
    const place = el(
      'div',
      { className: `body-slot at-${part}` },
      el('span', { className: 'soft', textContent: name }),
      on ? tile(on.held, on.picture) : el('span', { className: 'tile empty' }),
    )
    place.dataset.part = part
    return place
  }

  function slot(id: string, i: number): HTMLElement {
    const place = el(
      'div',
      { className: 'slot' },
      id
        ? tile({ from: 'slot', slot: i, id }, thingIcon(id))
        : el('span', { className: 'tile empty' }),
      el('kbd', { textContent: keyFor(`slot${i + 1}`) }),
    )
    place.dataset.slot = String(i)
    return place
  }

  /** What they've picked, and everything that can be done with it */
  function details(): HTMLElement {
    const { me } = context
    if (!picked)
      return el('div', {
        className: 'details soft',
        textContent:
          'Drag things onto your body or into a slot, or press one to see what it does. A slot’s key puts it there.',
      })
    const held = picked
    const buttons: HTMLElement[] = []
    let about = ''
    if (held.from === 'wear') {
      const { part, id } = held
      const on = part === 'top' || me.looks[part] === id
      const needs = CHOICES[part]?.options.find((each) => each.id === id)?.needs
      about = needs ? (guide.kit.get(needs)?.about ?? '') : ''
      if (!on) buttons.push(button('Wear it', () => void wear({ [part]: id }), 'main'))
      else if (canTakeOff(part)) buttons.push(button('Take it off', () => void takeOff(part)))
      const dye = DYES[part]
      if (dye && !needs)
        buttons.push(
          el(
            'span',
            { className: 'dyes' },
            ...(CHOICES[dye]?.options ?? []).map(({ id: shade, name, colour = '' }) => {
              const choose = button(
                '',
                () => void wear({ [dye]: shade, [part]: part === 'top' ? shade : id }),
                'dye-dot',
              )
              choose.style.background = colour
              choose.title = name
              choose.setAttribute('aria-label', name)
              choose.setAttribute('aria-pressed', String(me.looks[dye] === shade))
              return choose
            }),
          ),
        )
    } else {
      const item = guide.kit.get(held.id)
      if (!item) return el('div')
      const film =
        item.id === 'film-camera'
          ? `. ${me.film.left} left on this roll, ${count(me.film.rolls, 'new roll')}, and ${count(me.film.shots, 'photo')} to develop`
          : ''
      about = `${item.about}${item.mm[1] ? `. ${item.mm[0]}–${item.mm[1]} mm` : ''}${film}`
      if (item.kind === 'camera' && me.camera !== item.id)
        buttons.push(button('Carry this one', () => void use({ camera: item.id }), 'main'))
      if (item.kind === 'lens')
        buttons.push(
          me.lens === item.id
            ? button('Take it off', () => void takeOff('lens'))
            : button('Fit it', () => void use({ lens: item.id }), 'main'),
        )
      for (const part of ['coat', 'feet']) {
        const fits = wearFor(part, item.id)
        if (fits)
          buttons.push(
            me.looks[part] === fits[1]
              ? el('span', { className: 'tag', textContent: 'You’re wearing it' })
              : button('Wear it', () => void putOn(...fits), 'main'),
          )
      }
      if (SWITCHED.includes(item.id)) {
        const off = me.off.includes(item.id)
        buttons.push(
          button(
            item.id === 'bicycle'
              ? off
                ? 'Get on it'
                : 'Get off it'
              : off
                ? 'Use it'
                : 'Put it away',
            () =>
              void use({ off: off ? me.off.filter((id) => id !== item.id) : [...me.off, item.id] }),
          ),
        )
      }
      if (held.from === 'slot')
        buttons.push(
          button('Empty this slot', () => void unslot(held.slot).then(() => (picked = undefined))),
        )
      if (fitsSlot(item)) {
        const choose = el('select', {
          onchange: () => void slotted(item.id, Number(choose.value)),
        })
        choose.append(
          el('option', { textContent: 'Put in slot…', value: '' }),
          ...Array.from({ length: SLOTS }, (_, i) =>
            el('option', { value: String(i), textContent: `Slot ${i + 1}` }),
          ),
        )
        const now = me.slots.indexOf(item.id)
        choose.value = now < 0 ? '' : String(now)
        choose.setAttribute('aria-label', 'Slot')
        buttons.push(choose)
      }
    }
    return el(
      'div',
      { className: 'details' },
      el(
        'div',
        {},
        el('strong', { textContent: nameOf(held) }),
        about && el('p', { className: 'soft', textContent: about }),
      ),
      el('div', { className: 'links' }, ...buttons),
    )
  }

  function bag(): HTMLElement {
    const { me } = context
    const things =
      tab === 'kit'
        ? me.kit
            .filter((id) => guide.kit.has(id))
            .map((id) => {
              const on = me.camera === id || me.lens === id
              return tile(
                { from: 'kit', id },
                thingIcon(id),
                on ? 'in use' : me.off.includes(id) ? 'off' : '',
              )
            })
        : WORN.filter((part) => part !== 'top').flatMap((part) =>
            (CHOICES[part]?.options ?? [])
              .filter(({ id, needs }) => id !== 'none' && (!needs || me.kit.includes(needs)))
              .map(({ id }) =>
                tile(
                  { from: 'wear', part, id },
                  wearIcon(part, id, me.looks),
                  me.looks[part] === id ? 'on' : '',
                ),
              ),
          )
    const grid = el('div', { className: 'bag' }, ...things)
    grid.dataset.bag = ''
    return grid
  }

  function show() {
    // Redrawing takes the focus away, so give it back to the same thing
    const active = document.activeElement as HTMLElement | null
    const label = active?.getAttribute('aria-label') ?? active?.textContent
    const { me } = context
    const choose = (id: typeof tab, name: string) => {
      const it = button(name, () => {
        tab = id
        picked = undefined
        show()
      })
      it.setAttribute('aria-pressed', String(tab === id))
      return it
    }
    sheet.open(
      'Kit',
      [
        el(
          'div',
          { className: 'kit' },
          el(
            'section',
            { className: 'doll', ariaLabel: 'What you’re wearing' },
            portrait(me.looks, { size: 300, facing: 'S' }),
            ...BODY.map(bodySlot),
          ),
          el(
            'section',
            { className: 'holdall', ariaLabel: 'What you own' },
            el('div', { className: 'switch' }, choose('kit', 'Kit'), choose('clothes', 'Clothes')),
            bag(),
            details(),
          ),
        ),
        el('div', { className: 'slots', ariaLabel: 'Slots' }, ...me.slots.map(slot)),
      ],
      { icon: 'kit', wide: true, onAction },
    )
    if (!label) return
    const again = [...document.querySelectorAll<HTMLElement>('.sheet button, .sheet select')].find(
      (each) => (each.getAttribute('aria-label') ?? each.textContent) === label,
    )
    again?.focus({ preventScroll: true })
  }

  /** A slot's key puts what they've picked there, or picks up what's in it. */
  function onAction(action: string): boolean {
    const slot = Number(/^slot(\d)$/.exec(action)?.[1]) - 1
    if (!(slot >= 0)) return false
    const item = picked && picked.from !== 'wear' ? guide.kit.get(picked.id) : undefined
    const id = context.me.slots[slot] ?? ''
    if (picked && item && item.id !== id) {
      if (fitsSlot(item))
        void slotted(item.id, slot, picked.from === 'slot' ? picked.slot : undefined)
    } else if (id) {
      picked =
        picked?.from === 'slot' && picked.slot === slot ? undefined : { from: 'slot', slot, id }
      show()
    }
    return true
  }

  return () => {
    picked = undefined
    show()
  }
}
