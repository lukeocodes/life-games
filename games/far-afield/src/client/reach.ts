import { el } from './dom.ts'
import { actionFor, ariaKeyFor, change, keyFor, onSettings, settings } from './settings.ts'

/**
 * Reaching everything with keys, for anyone without a mouse. The walking keys move between whatever
 * can be pressed, the key that uses things presses it, and another shows a key on every one of them.
 * It finds them for itself, so anything new that's a real button, link or field works too.
 */

const ALL = 'button, a[href], input, select, textarea, summary, [tabindex="0"]'
const WAYS = {
  left: [-1, 0],
  right: [1, 0],
  up: [0, -1],
  down: [0, 1],
} as const
export type Way = keyof typeof WAYS
export const isWay = (action: string): action is Way => action in WAYS

// Keys that press one button

const caps = () => document.querySelectorAll<HTMLElement>('[data-action]')
function cap(button: HTMLElement) {
  const { action = '' } = button.dataset
  const key = button.querySelector(':scope > .cap')
  if (key) key.textContent = keyFor(action)
  button.setAttribute('aria-keyshortcuts', ariaKeyFor(action))
}
/** Let an action's key press this button whenever it's on show, and write the key on it. */
export function keyed<T extends HTMLElement>(button: T, action: string): T {
  button.dataset.action = action
  button.append(el('kbd', { className: 'cap', ariaHidden: 'true' }))
  cap(button)
  return button
}
onSettings(() => {
  for (const each of caps()) {
    cap(each)
    if (each.matches('.show-keys')) each.setAttribute('aria-pressed', String(settings.labels))
  }
})

/** Press whichever button an action's key is for. Says whether there was one. */
export function pressFor(action: string, root: ParentNode = document): boolean {
  const button = [...root.querySelectorAll<HTMLButtonElement>(`[data-action="${action}"]`)].find(
    (each) => each.checkVisibility({ visibilityProperty: true }) && !each.disabled,
  )
  button?.click()
  return Boolean(button)
}

// What's there to press

/** A radio or a tick can be unseen over its picture, so go by what it's the name of */
const boxOf = (element: HTMLElement) =>
  (element instanceof HTMLInputElement && /radio|checkbox/.test(element.type)
    ? (element.closest('label') ?? element)
    : element
  ).getBoundingClientRect()

const controlsIn = (root: HTMLElement) =>
  [...root.querySelectorAll<HTMLElement>(ALL)].filter(
    (each) =>
      !each.matches(':disabled, [inert] *') &&
      each.checkVisibility({ visibilityProperty: true }) &&
      boxOf(each).width > 0,
  )

const scrolls = (element: Element) =>
  /auto|scroll/.test(getComputedStyle(element).overflowY) &&
  element.scrollHeight > element.clientHeight + 1
/** What scrolls around something, or the biggest thing that does */
function scrollerOf(root: HTMLElement, from?: HTMLElement): Element | undefined {
  for (let at: Element | null = from ?? null; at && root.contains(at); at = at.parentElement)
    if (scrolls(at)) return at
  return [root, ...root.querySelectorAll('*')]
    .filter(scrolls)
    .sort((a, b) => b.clientHeight * b.clientWidth - a.clientHeight * a.clientWidth)[0]
}
function scrollBy(scroller: Element | undefined, by: number): boolean {
  if (!scroller) return false
  const before = scroller.scrollTop
  scroller.scrollTop += by
  return scroller.scrollTop !== before
}

type Box = { left: number; right: number; top: number; bottom: number }
/** How far it is to something that way, or nothing if it isn't that way at all */
export function farTo(from: Box, to: Box, way: Way): number | undefined {
  const [dx, dy] = WAYS[way]
  const middle = (box: Box) => [(box.left + box.right) / 2, (box.top + box.bottom) / 2] as const
  const [[fx, fy], [tx, ty]] = [middle(from), middle(to)]
  const ahead = dx ? (tx - fx) * dx : (ty - fy) * dy
  const gap = {
    left: from.left - to.right,
    right: to.left - from.right,
    up: from.top - to.bottom,
    down: to.top - from.bottom,
  }[way]
  // Things side by side are never above or below each other, even if they're not quite level
  if (ahead <= 1 || gap < -Math.min(ahead, 8)) return
  const aside = dx
    ? Math.max(0, to.top - from.bottom, from.top - to.bottom)
    : Math.max(0, to.left - from.right, from.left - to.right)
  const off = dx ? Math.abs(ty - fy) : Math.abs(tx - fx)
  // Along a row is better than a slant, but a slant is better than nowhere
  return Math.max(0, gap) + aside * (dx ? 6 : 2) + off * 0.2
}

/** Whichever's nearest that way on a map, where things can be any way at all from each other */
export function towards<T>(
  spots: { it: T; x: number; y: number }[],
  way: Way | undefined,
): T | undefined {
  const [dx, dy] = way ? WAYS[way] : [0, 0]
  return spots
    .flatMap(({ it, x, y }) => {
      if (!way) return [{ it, far: Math.hypot(x, y) }]
      const ahead = x * dx + y * dy
      const aside = Math.abs(x * dy) + Math.abs(y * dx)
      return ahead > 0 && aside <= ahead * 1.5 ? [{ it, far: ahead + aside * 1.5 }] : []
    })
    .sort((a, b) => a.far - b.far)[0]?.it
}

/** What they last moved to, for when a press somewhere empty has taken the focus off it */
let last: HTMLElement | undefined
function focusOn(element: HTMLElement) {
  last = element
  element.focus({ preventScroll: true, focusVisible: true } as FocusOptions)
  const label = element.closest('label')
  ;(label ?? element).scrollIntoView({ block: 'nearest', inline: 'nearest' })
}

const firstOf = (all: HTMLElement[]) =>
  all.find((each) => !each.closest('header, .tabs') && !each.matches('.corner')) ?? all[0]

/** Whether the last thing they used was a key */
let byKey = false
if (typeof addEventListener !== 'undefined') {
  addEventListener('keydown', () => (byKey = true), true)
  addEventListener('pointerdown', () => (byKey = false), true)
}
/** Pick out the first thing for anyone using keys, so they can see that there's something to move. */
export function pickFirst(root: HTMLElement): boolean {
  const first = byKey ? firstOf(controlsIn(root)) : undefined
  // In a field the other keys would be typed, and what's out of sight would be a surprise
  if (!first || isField(first) || first.closest('header') || !inView(first, root)) return false
  focusOn(first)
  return true
}

/** Move to whatever's that way. `past` is what's beyond the sides of a book. */
function move(root: HTMLElement, way: Way, past?: (action: string) => boolean): boolean {
  const all = controlsIn(root)
  const at = document.activeElement
  const lost = !at || at === document.body || at === root
  const on = all.find((each) => each === (lost ? last : at))
  const [dx, dy] = WAYS[way]
  // Something to read scrolls to its end before they leave it
  if (on && dy && scrolls(on) && scrollBy(on, dy * 60)) return true
  const book = on?.closest('.book')
  if (!on) {
    if (dx && past?.(way)) return true
    const first = firstOf(all)
    if (first) focusOn(first)
    return Boolean(first)
  }
  const from = boxOf(on)
  const [nearest] = all
    .flatMap((each) => {
      // Sideways stays on the pages of a book, until there's nothing more that way
      const off = past && dx && book && (!book.contains(each) || each.matches('.corner'))
      const far = each === on || off ? undefined : farTo(from, boxOf(each), way)
      return far === undefined ? [] : [{ each, far }]
    })
    .sort((a, b) => a.far - b.far)
  const scroller = scrollerOf(root, on)
  if (!nearest && dx && book && past?.(way)) return true
  if (!nearest) return dy !== 0 && scrollBy(scroller, dy * 120)
  // Don't jump over words that haven't been on the screen yet
  if (dy && scroller?.contains(nearest.each)) {
    const [seen, to] = [scroller.getBoundingClientRect(), boxOf(nearest.each)]
    const beyond = dy > 0 ? to.top - seen.bottom : seen.top - to.bottom
    if (beyond > seen.height * 0.5 && scrollBy(scroller, dy * seen.height * 0.5)) return true
  }
  focusOn(nearest.each)
  return true
}

/** Change a slider or a list of choices. */
function adjust(element: Element | null, by: number): boolean {
  if (element instanceof HTMLInputElement && element.type === 'range') {
    // Some go by any amount, which can't be stepped
    if (element.step === 'any') element.value = String(Number(element.value) + by * 5)
    else if (by > 0) element.stepUp()
    else element.stepDown()
    element.dispatchEvent(new Event('input', { bubbles: true }))
  } else if (element instanceof HTMLSelectElement) {
    const many = element.options.length
    element.selectedIndex = Math.max(0, Math.min(many - 1, element.selectedIndex + by))
  } else return false
  element.dispatchEvent(new Event('change', { bubbles: true }))
  return true
}

/** What something's called, and which of those it is, to find it again once it's been redrawn */
export type Same = { name: string; nth: number }
const nameOf = (element: HTMLElement) =>
  element.getAttribute('aria-label') ?? element.closest('label')?.textContent ?? element.textContent
export function sameAs(root: HTMLElement): Same | undefined {
  const on = document.activeElement as HTMLElement | null
  if (!on?.matches(ALL) || !root.contains(on)) return
  const name = nameOf(on) ?? ''
  const alike = controlsIn(root).filter((each) => nameOf(each) === name)
  return { name, nth: alike.indexOf(on) }
}
export function findSame(root: HTMLElement, { name, nth }: Same): HTMLElement | undefined {
  const alike = controlsIn(root).filter((each) => nameOf(each) === name)
  return alike[nth] ?? alike.at(-1)
}

/** Do something that may redraw whatever has the focus, and keep the focus on the same thing. */
function keeping(root: HTMLElement, act: () => void) {
  const on = document.activeElement
  const same = sameAs(root)
  act()
  if (!same || on?.isConnected || !root.isConnected) return
  const now = document.activeElement
  if (!now || now === document.body || !now.matches(ALL)) findSame(root, same)?.focus()
}

function press(root: HTMLElement): boolean {
  const on = document.activeElement
  if (!(on instanceof HTMLElement) || !root.contains(on) || !on.matches(ALL)) return false
  if (on instanceof HTMLSelectElement) {
    const last = on.selectedIndex === on.options.length - 1
    keeping(root, () => adjust(on, last ? -on.options.length : 1))
  } else if (isField(on)) (on as HTMLInputElement).form?.requestSubmit()
  else keeping(root, () => on.click())
  return true
}

/** The tabs on show, and a step along them */
function turnTab(root: HTMLElement, by: number): boolean {
  const all = controlsIn(root).filter((each) => each.closest('.tabs, .switch, [role=tablist]'))
  // With too many to show, they're a list
  const list = all.find((each) => each.matches('.tabs > select')) as HTMLSelectElement | undefined
  if (list) {
    const { length } = list.options
    keeping(root, () =>
      adjust(list, ((list.selectedIndex + by + length) % length) - list.selectedIndex),
    )
    return true
  }
  const group = all[0]?.closest('.tabs, .switch, [role=tablist]')
  const tabs = all.filter((each) => each.matches('button') && group?.contains(each))
  const on = tabs.findIndex((each) =>
    each.matches('[aria-current], [aria-selected=true], [aria-pressed=true]'),
  )
  if (tabs.length < 2) return false
  tabs[(on + by + tabs.length) % tabs.length]?.click()
  return true
}

// A key on everything

let made: HTMLElement | undefined
const layer = () => (made ??= el('div', { className: 'labels', ariaHidden: 'true' }))
/** What each label presses, by the numbers of the slots whose keys it's made of */
let labelled = new Map<string, HTMLElement>()
let typed = ''
let labelling: HTMLElement | undefined
let asked = 0

/** Whether any of it can be seen, and isn't scrolled out of view */
function inView(element: HTMLElement, root: HTMLElement): DOMRect | undefined {
  const box = boxOf(element)
  const [x, y] = [box.left + Math.min(box.width / 2, 14), box.top + Math.min(box.height / 2, 14)]
  if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) return
  for (let at = element.parentElement; at && root.contains(at); at = at.parentElement) {
    if (getComputedStyle(at).overflow === 'visible') continue
    const edge = at.getBoundingClientRect()
    if (x < edge.left || x > edge.right || y < edge.top || y > edge.bottom) return
  }
  return box
}

/** Codes of the same length, made of the numbers 1 to 8, so that none is the start of another */
export function codesFor(many: number): string[] {
  let codes = ['']
  do codes = codes.flatMap((each) => [...'12345678'].map((n) => each + n))
  while (codes.length < many)
  return codes.slice(0, many)
}

function drawLabels() {
  asked = 0
  const root = labelling
  if (!settings.labels || !root?.isConnected) return stopLabels()
  const seen = controlsIn(root).flatMap((element) => {
    // Some have a key of their own already
    const box = element.dataset.action ? undefined : inView(element, root)
    return box ? [{ element, box }] : []
  })
  const codes = codesFor(seen.length)
  labelled = new Map(seen.map(({ element }, i) => [codes[i] ?? '', element]))
  if (![...labelled.keys()].some((code) => code.startsWith(typed))) typed = ''
  if (layer().parentElement !== root) root.append(layer())
  const { left, top } = layer().getBoundingClientRect()
  layer().replaceChildren(
    ...seen.flatMap(({ box }, i) => {
      const code = codes[i] ?? ''
      if (!code.startsWith(typed)) return []
      const words = [...code].map((n) => keyFor(`slot${n}`)).join(' ')
      const label = el('kbd', { textContent: words })
      label.style.left = `${box.left - left}px`
      label.style.top = `${box.top - top}px`
      return [label]
    }),
  )
}
const redraw = () => {
  asked ||= requestAnimationFrame(drawLabels)
}
const watcher =
  typeof MutationObserver === 'undefined'
    ? undefined
    : new MutationObserver((changes) => {
        if (changes.some(({ target }) => !layer().contains(target))) redraw()
      })

function stopLabels() {
  watcher?.disconnect()
  made?.remove()
  labelled.clear()
  typed = ''
  labelling = undefined
  removeEventListener('scroll', redraw, true)
  removeEventListener('resize', redraw)
}

/** Put a key on everything in here, if they've asked for that, until it's called with another. */
export function label(root: HTMLElement | undefined) {
  if (labelling === root) return root && redraw()
  stopLabels()
  if (!root || !settings.labels || hasVimium()) return
  labelling = root
  watcher?.observe(root, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['hidden', 'disabled', 'open', 'class'],
  })
  addEventListener('scroll', redraw, { capture: true, passive: true })
  addEventListener('resize', redraw)
  redraw()
}

/** Part of a label, or the end of one, which presses what it's on */
function typeLabel(root: HTMLElement, action: string): boolean {
  const n = /^slot(\d)$/.exec(action)?.[1]
  if (!n || labelling !== root || !labelled.size) return false
  typed += n
  const element = labelled.get(typed)
  if (element) {
    typed = ''
    focusOn(element)
    // A field is there to type in, and the rest are there to press
    if (!isField(element) && !element.matches('select, [type=range]')) press(root)
  }
  redraw()
  return true
}

// Keys

const isField = (target: EventTarget | null) =>
  target instanceof HTMLTextAreaElement ||
  (target instanceof HTMLInputElement && !/radio|checkbox|range|button/.test(target.type))

/** What a key asks for, unless it's a part of what they're typing */
export function meant(event: KeyboardEvent): string {
  if (isField(event.target)) {
    const edits = /^(Backspace|Delete|Enter|Home|End|ArrowLeft|ArrowRight|Shift.*)$/
    if (event.key.length === 1 || event.isComposing || edits.test(event.code)) return ''
  }
  return actionFor(event)
}

/**
 * Do what a key asks for with whatever's in here. Says whether it did anything.
 * `first` is for anything that has its own use for a key, and comes after typing and sliders.
 * `past` is for going left or right when there's nothing more that way.
 */
export function reach(
  root: HTMLElement,
  event: KeyboardEvent,
  { first, past }: Record<'first' | 'past', ((action: string) => boolean) | undefined> = {
    first: undefined,
    past: undefined,
  },
): boolean {
  const action = meant(event)
  if (!action) return false
  const on = document.activeElement
  if ((action === 'left' || action === 'right') && on?.matches('select, [type=range]')) {
    keeping(root, () => adjust(on, action === 'left' ? -1 : 1))
    return true
  }
  if (isWay(action) || action.startsWith('page')) {
    if (first?.(action)) return true
    if (isWay(action)) {
      // Done even if there's nowhere to go, or the browser would change which radio's chosen
      move(root, action, past)
      return true
    }
    const scroller = scrollerOf(root, root.contains(on) ? (on as HTMLElement) : undefined)
    return scrollBy(scroller, (scroller?.clientHeight ?? 0) * (action === 'pageup' ? -0.85 : 0.85))
  }
  // Holding any other key down does it once
  if (event.repeat) return action === 'use'
  if (action === 'labels') {
    change({ labels: !settings.labels })
    label(undefined)
    label(root)
    return true
  }
  if (typeLabel(root, action) || first?.(action)) return true
  if (action === 'use') return press(root)
  if (action === 'before') return turnTab(root, -1)
  if (action === 'after') return turnTab(root, 1)
  return pressFor(action, root)
}

/**
 * Whether Vimium's here, which puts a style of its own on every page. In a panel it has most letters
 * before we do, X included, which closes the tab. It shows a key on everything with F.
 */
export const hasVimium = () => {
  const probe = el('span', { className: 'vimiumReset', hidden: true })
  document.body.append(probe)
  const { zIndex } = getComputedStyle(probe)
  probe.remove()
  return zIndex !== 'auto'
}

/** A button that shows a key on everything, which says that there are any */
export const labelsButton = (root: () => HTMLElement) => {
  if (hasVimium())
    return el(
      'p',
      { className: 'show-keys', title: 'Vimium’s F shows a key on everything here' },
      el('kbd', { className: 'cap', textContent: 'F' }),
      'Keys',
    )
  const button = el('button', {
    type: 'button',
    className: 'show-keys',
    textContent: 'Keys',
    title: `Show a key on everything (${keyFor('labels')})`,
    onclick: () => {
      change({ labels: !settings.labels })
      label(undefined)
      label(root())
    },
  })
  button.setAttribute('aria-pressed', String(settings.labels))
  return keyed(button, 'labels')
}
