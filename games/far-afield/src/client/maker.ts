import { paint } from '../art/pen.ts'
import { CHOICES, FACINGS, type Facing, HEIGHTS, isMany, OUTFITS, person } from '../art/person.ts'
import type { Looks } from '../play/save.ts'
import { backdrop } from './backdrop.ts'
import type { Context } from './context.ts'
import { button, el } from './dom.ts'
import { type IconName, icon } from './icons.ts'
import { isCalm } from './settings.ts'

/** What to look at, in the units people are drawn in: the middle's height, and how much shows */
type Shot = { up: number; tall: number; facing: Facing; across?: number }
const WHOLE: Shot = { up: 66, tall: 185, facing: 'SE' }
const HEAD: Shot = { up: 95, tall: 82, facing: 'SE' }
/** How much has to fit across, so a narrow screen shows more above and below */
const ACROSS = 68

type Tab = { name: string; icon: IconName; parts: string[]; shot: Shot }
const TABS: Tab[] = [
  { name: 'Body', icon: 'body', parts: ['skin', 'shape', 'height', 'chest', 'aid'], shot: WHOLE },
  {
    name: 'Hair',
    icon: 'hair',
    parts: ['hairColour', 'hair', 'hatColour'],
    shot: { ...HEAD, across: 50 },
  },
  {
    name: 'Face',
    icon: 'face',
    parts: ['face', 'glasses'],
    shot: { up: 91, tall: 62, facing: 'S', across: 56 },
  },
  { name: 'Outfit', icon: 'outfit', parts: [], shot: WHOLE },
  { name: 'Hat', icon: 'hat', parts: ['hat', 'hatColour'], shot: HEAD },
  {
    name: 'Top',
    icon: 'top',
    parts: ['top', 'coat', 'coatColour'],
    shot: { up: 62, tall: 112, facing: 'SE' },
  },
  {
    name: 'Legs',
    icon: 'legs',
    parts: ['legs', 'legsColour', 'feet', 'shoes'],
    shot: { up: 24, tall: 92, facing: 'SE' },
  },
  {
    name: 'Bag',
    icon: 'kit',
    parts: ['bag', 'bagColour'],
    shot: { up: 58, tall: 112, facing: 'NW' },
  },
]

/** How to show one choice, and what to take off so that nothing hides it */
type Crop = Shot & { without?: Looks }
const BARE = { hat: 'none', glasses: 'none' }
const CLOSE: Crop = { up: 91, tall: 40, facing: 'S', without: { ...BARE, face: '' } }
const CROPS: Record<string, Crop> = {
  shape: { up: 55, tall: 124, facing: 'S', without: { ...BARE, coat: 'none', bag: 'none' } },
  height: { up: 62, tall: 142, facing: 'S', without: BARE },
  chest: { up: 62, tall: 46, facing: 'E', without: { coat: 'none', bag: 'none' } },
  aid: { up: 56, tall: 130, facing: 'SE', without: { aid: '', bag: 'none' } },
  hair: { up: 88, tall: 72, facing: 'SE', without: BARE },
  face: CLOSE,
  glasses: { ...CLOSE, without: { hat: 'none' } },
  hat: { up: 97, tall: 58, facing: 'SE' },
  coat: { up: 58, tall: 78, facing: 'SE' },
  legs: { up: 28, tall: 74, facing: 'SE' },
  feet: { up: 11, tall: 44, facing: 'SE' },
  bag: { up: 56, tall: 78, facing: 'NW' },
}
const UPRIGHT = ['shape', 'height', 'aid']
/** Two of these are too small to see from so far away */
const AIDS: Record<string, Partial<Crop>> = {
  'hearing-aid': { up: 91, tall: 44, without: { ...BARE, aid: '', hair: 'buzz-cut' } },
  'prosthetic-leg': { up: 24, tall: 70, without: { aid: '', legs: 'shorts' } },
}
/** The seeds put where everyone starts first. These read better from one end to the other. */
const ORDER: Record<string, string[]> = {
  height: ['shorter', 'short', 'middling', 'tall', 'taller'],
  skin: [2, 3, 1, 4, 5, 6, 7, 8].map((n) => `tone-${n}`),
}

/** A coat starts as red as the top under it, so nobody could tell one from the other */
const COAT = 'navy'

const has = (looks: Looks, part: string) => looks[part] || CHOICES[part]?.options[0]?.id || ''
/** A colour is only there to choose while it's the colour of something */
function matters(looks: Looks, tab: string, part: string): boolean {
  if (part === 'hatColour') {
    if (tab === 'Hair') return ['headscarf', 'braids'].includes(has(looks, 'hair'))
    return has(looks, 'hat') !== 'none'
  }
  if (part === 'coatColour') return !['none', 'camouflage-jacket'].includes(has(looks, 'coat'))
  if (part === 'bagColour') return has(looks, 'bag') !== 'none'
  if (part === 'shoes') return has(looks, 'feet') !== 'quiet-boots'
  return true
}

/** Draw someone so that a shot fills the height of a canvas. */
function take(canvas: HTMLCanvasElement, looks: Looks, { up, tall, facing }: Shot) {
  const brush = canvas.getContext('2d') as CanvasRenderingContext2D
  const { marks, palette } = person(looks, { facing })
  const k = canvas.height / tall
  brush.setTransform(1, 0, 0, 1, 0, 0)
  brush.clearRect(0, 0, canvas.width, canvas.height)
  brush.setTransform(k, 0, 0, k, canvas.width / 2, canvas.height / 2 + up * k)
  paint(brush, marks, palette)
}

/** An empty picture for a choice, upright if it's for all of someone */
function thumb(upright: boolean): HTMLCanvasElement {
  const canvas = el('canvas', { width: 168, height: upright ? 224 : 168 })
  canvas.setAttribute('aria-hidden', 'true')
  return canvas
}

/** How far someone's head is from where it is on someone of middling height, standing up */
const sizeOf = (looks: Looks) => HEIGHTS[has(looks, 'height')] ?? 1
const sunkBy = (looks: Looks) => ((looks.aid ?? '').split(' ').includes('wheelchair') ? 12 : 0)
/** Follow whoever it is up or down, unless the shot has all of them in it. */
const follow = (shot: Shot, looks: Looks): Shot =>
  shot.tall > 140
    ? { ...shot }
    : { ...shot, up: (shot.up - (shot.up > 50 ? sunkBy(looks) : 0)) * sizeOf(looks) }

/** Themselves, out of doors, who moves closer to whatever's being chosen and turns when dragged. */
function stage(context: Pick<Context, 'guide' | 'who'>, looks: Looks, tools: Node[]) {
  const { name } = context.who
  const land = backdrop(context.guide)
  const figure = el('canvas', { className: 'figure' })
  figure.setAttribute('role', 'img')
  figure.setAttribute('aria-label', 'You, as you look now')
  const element = el(
    'section',
    { className: 'stage', ariaLabel: 'How you look' },
    land.canvas,
    figure,
    el('div', { className: 'corners' }),
    name && el('p', { className: 'name', textContent: name }),
    el('div', { className: 'tools' }, ...tools),
  )
  let shot = WHOLE
  let now = { up: WHOLE.up, tall: WHOLE.tall }
  let turned = FACINGS.indexOf(WHOLE.facing)
  /** Nobody can see their hair through a hat */
  let hatless = false
  let frame = 0

  const draw = () => {
    if (!figure.height) return
    const worn = hatless ? { ...looks, hat: 'none' } : looks
    take(figure, worn, { ...now, facing: FACINGS[turned] as Facing })
    land.move(now.up, WHOLE.up, WHOLE.tall / now.tall)
  }
  const go = () => {
    cancelAnimationFrame(frame)
    const to = follow(shot, looks)
    to.tall = Math.min(
      WHOLE.tall,
      Math.max(
        to.tall,
        ((shot.across ?? ACROSS) * element.clientHeight) / (element.clientWidth || 1),
      ),
    )
    const from = now
    const began = performance.now()
    const still = isCalm() || (from.up === to.up && from.tall === to.tall)
    const next = (time: number) => {
      const part = still ? 1 : Math.min(1, Math.max(0, (time - began) / 320))
      const eased = 1 - (1 - part) ** 3
      now = {
        up: from.up + (to.up - from.up) * eased,
        tall: from.tall + (to.tall - from.tall) * eased,
      }
      draw()
      if (part < 1 && element.isConnected) frame = requestAnimationFrame(next)
    }
    next(began)
  }
  const turn = (by: number) => {
    turned = (turned + by + FACINGS.length) % FACINGS.length
    draw()
  }

  new ResizeObserver(() => {
    const dots = Math.min(2, devicePixelRatio || 1)
    const { clientWidth, clientHeight } = element
    if (!clientWidth || !clientHeight) return
    figure.width = clientWidth * dots
    figure.height = clientHeight * dots
    land.draw(figure.width, figure.height, WHOLE.up, WHOLE.tall)
    go()
  }).observe(element)

  // An eighth of a turn for about a thumb's width
  let held: number | undefined
  figure.onpointerdown = (event) => {
    held = event.clientX
    figure.setPointerCapture(event.pointerId)
  }
  figure.onpointermove = (event) => {
    if (held === undefined) return
    const steps = Math.trunc((event.clientX - held) / 36)
    if (!steps) return
    held += steps * 36
    turn(-steps)
  }
  figure.onpointerup = figure.onpointercancel = () => {
    held = undefined
  }

  return {
    element,
    turn,
    changed: go,
    look(tab: Tab) {
      shot = tab.shot
      hatless = tab.name === 'Hair'
      turned = FACINGS.indexOf(shot.facing)
      go()
    },
  }
}

const any = <T>(from: readonly T[]): T => from[Math.floor(Math.random() * from.length)] as T
/** Someone new, in clothes that go together. Nothing they'd have to own first. */
export function surprise(): Looks {
  const looks: Looks = {}
  for (const part of ['shape', 'height', 'chest', 'skin', 'hair', 'hairColour'])
    looks[part] = any(CHOICES[part]?.options ?? []).id
  // Dyed hair is a treat, not every other person
  if (Math.random() < 0.7)
    looks.hairColour = any((CHOICES.hairColour?.options ?? []).slice(0, 7)).id
  const features = CHOICES.face?.options ?? []
  const some = [any(features).id, any(features).id].slice(0, Math.floor(Math.random() * 3))
  looks.face = [...new Set(some)].join(' ')
  looks.aid = Math.random() < 0.2 ? any(CHOICES.aid?.options ?? []).id : ''
  Object.assign(looks, any(OUTFITS).looks)
  looks.top = any(CHOICES.top?.options ?? []).id
  return looks
}

/**
 * Where someone chooses how they look: themselves on one side, and on the other a tab for each
 * part of them, with every choice drawn on them. It changes `looks` as they go.
 */
export function maker(
  context: Pick<Context, 'guide' | 'who'>,
  looks: Looks,
  kit: string[],
  foot: Node[],
): HTMLElement {
  const before: Looks[] = []
  /** Whatever's on show, which has to keep up with each choice */
  let keepUp: (() => void)[] = []
  let chosen = TABS[0] as Tab

  const refresh = () => {
    for (const each of keepUp) each()
    undo.disabled = !before.length
    view.changed()
  }
  const change = (next: Looks) => {
    before.push({ ...looks })
    Object.assign(looks, next)
    if (next.coat && !looks.coatColour) looks.coatColour = COAT
    refresh()
  }

  const tool = (name: string, picture: IconName, act: () => void) => {
    const made = button('', act)
    made.append(icon(picture))
    made.setAttribute('aria-label', name)
    made.title = name
    return made
  }
  const undo = tool('Undo', 'undo', () => {
    const last = before.pop()
    if (!last) return
    for (const part of Object.keys(looks)) delete looks[part]
    Object.assign(looks, last)
    refresh()
    // A button that's just been turned off can't keep the focus
    if (undo.disabled) lucky.focus()
  })
  undo.disabled = true
  const lucky = button('', () => change(surprise()), 'lucky')
  lucky.append(icon('dice'), 'Surprise me')
  const view = stage(context, looks, [tool('Turn round', 'spin', () => view.turn(1)), undo, lucky])

  /** One thing to choose, as a picture of them with it or as a dab of colour */
  function field(tab: string, part: string): HTMLElement {
    const { name, options } = CHOICES[part] as (typeof CHOICES)[string]
    const many = isMany(part)
    const order = ORDER[part]
    const can = options.filter(({ needs }) => !needs || kit.includes(needs))
    if (order) can.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id))
    const scarf = part === 'hatColour' && tab === 'Hair'
    const set = el(
      'fieldset',
      {},
      el('legend', { textContent: scarf ? 'Scarf or bead colour' : name }),
    )
    can.forEach(({ id, name: called, colour }, i) => {
      const label = part === 'skin' ? `Tone ${i + 1}` : called
      const input = el('input', { type: many ? 'checkbox' : 'radio', name: part, value: id })
      input.onchange = () => {
        const now = (looks[part] ?? '').split(' ').filter((each) => each && each !== id)
        change({ [part]: many ? [...now, ...(input.checked ? [id] : [])].join(' ') : id })
      }
      keepUp.push(() => {
        input.checked = many ? (looks[part] ?? '').split(' ').includes(id) : has(looks, part) === id
      })
      if (colour) {
        const dab = el('span', { title: label })
        dab.style.background = colour
        input.setAttribute('aria-label', label)
        set.append(el('label', { className: 'dye' }, input, dab))
        return
      }
      const picture = thumb(UPRIGHT.includes(part))
      keepUp.push(() => {
        const crop = { ...CROPS[part], ...(part === 'aid' ? AIDS[id] : {}) } as Crop
        const shown = {
          ...(part === 'coat' ? { coatColour: COAT } : {}),
          ...looks,
          ...crop.without,
          [part]: id,
        }
        take(picture, shown, part === 'height' ? crop : follow(crop, shown))
      })
      set.append(el('label', { className: 'pick' }, input, el('span', {}, picture, label)))
    })
    if (can.some(({ colour }) => !colour)) set.classList.add('pictures')
    keepUp.push(() => {
      set.hidden = !matters(looks, tab, part)
    })
    return set
  }

  /** Whole outfits, on them. Only their clothes change. */
  function outfits(): HTMLElement {
    const set = el('div', { className: 'pictures outfits' })
    for (const { name, looks: worn } of OUTFITS) {
      const picture = thumb(true)
      const wear = button('', () => change(worn), 'pick')
      wear.append(el('span', {}, picture, name))
      keepUp.push(() => {
        const on = Object.entries(worn).every(([part, id]) => has(looks, part) === id)
        wear.setAttribute('aria-pressed', String(on))
        take(picture, { ...looks, ...worn }, { up: 59, tall: 140, facing: 'SE' })
      })
      set.append(wear)
    }
    return set
  }

  const panel = el('div', { className: 'panel', id: 'maker-panel' })
  panel.setAttribute('role', 'tabpanel')
  const tabs = TABS.map((each) => {
    const tab = button('', () => open(each))
    tab.append(icon(each.icon), el('span', { textContent: each.name }))
    tab.setAttribute('role', 'tab')
    tab.setAttribute('aria-controls', panel.id)
    return tab
  })
  const list = el('div', { className: 'maker-tabs', ariaLabel: 'What to change' }, ...tabs)
  list.setAttribute('role', 'tablist')
  list.onkeydown = ({ key }) => {
    const by = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[key]
    if (!by) return
    const next = (TABS.indexOf(chosen) + by + TABS.length) % TABS.length
    open(TABS[next] as Tab)
    tabs[next]?.focus()
  }

  function open(next: Tab) {
    chosen = next
    tabs.forEach((tab, i) => {
      const on = TABS[i] === next
      tab.setAttribute('aria-selected', String(on))
      tab.tabIndex = on ? 0 : -1
      if (on && tab.isConnected) tab.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    })
    keepUp = []
    panel.setAttribute('aria-label', next.name)
    panel.replaceChildren(
      ...(next.parts.length ? next.parts.map((part) => field(next.name, part)) : [outfits()]),
    )
    panel.scrollTop = 0
    for (const each of keepUp) each()
    view.look(next)
  }
  open(chosen)

  return el(
    'div',
    { className: 'maker' },
    view.element,
    el('div', { className: 'choosing' }, list, panel, el('div', { className: 'foot' }, ...foot)),
  )
}
