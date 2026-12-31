import { paint } from '../art/pen.ts'
import { CHOICES, type Facing, isMany, OUTFITS, person } from '../art/person.ts'
import type { Looks } from '../play/save.ts'
import { button, el } from './dom.ts'

/** Someone's portrait, for choosing how they look */
export function portrait(
  looks: Looks,
  { size = 220, facing = 'SE' as Facing, close = false } = {},
): HTMLCanvasElement {
  const canvas = el('canvas', { width: size * 2, height: size * 2, className: 'portrait' })
  const context = canvas.getContext('2d') as CanvasRenderingContext2D
  const { marks, palette } = person(looks, { facing })
  const k = (size * 2) / (close ? 74 : 146)
  context.setTransform(k, 0, 0, k, size, size * (close ? 3.7 : 1.88))
  paint(context, marks, palette)
  canvas.setAttribute('aria-hidden', 'true')
  return canvas
}

const TURNS: Facing[] = ['SE', 'S', 'SW', 'W', 'NW', 'N', 'NE', 'E']

/** A portrait that turns round, and a button for a surprise */
export function mirror(looks: Looks, extra: Node[], changed: () => void) {
  let turn = 0
  let picture = portrait(looks)
  const draw = () => {
    const next = portrait(looks, { facing: TURNS[turn % 8] as Facing })
    picture.replaceWith(next)
    picture = next
  }
  const around = button('Turn round', () => {
    turn++
    draw()
  })
  const surprise = button('Surprise me', () => {
    for (const [part, { options, many }] of Object.entries(CHOICES)) {
      const can = options.filter(({ needs }) => !needs)
      const any = () => can[Math.floor(Math.random() * can.length)]?.id ?? ''
      // Most people have none or one or two of the things that go together
      looks[part] = !many
        ? any()
        : part === 'aid'
          ? Math.random() < 0.2
            ? any()
            : ''
          : [any(), any()].slice(0, Math.floor(Math.random() * 3)).join(' ')
    }
    changed()
  })
  return {
    element: el(
      'div',
      { className: 'mirror' },
      picture,
      el('div', { className: 'links' }, around, surprise, ...extra),
    ),
    draw,
  }
}

/** Buttons for choices about how someone looks. */
export function wardrobe(
  looks: Looks,
  groups: ('Body' | 'Head' | 'Clothes')[],
  kit: string[],
  change: () => void,
): HTMLElement {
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
            const many = isMany(part)
            for (const { id, name: label, colour, needs } of options) {
              if (needs && !kit.includes(needs)) continue
              const input = el('input', {
                type: many ? 'checkbox' : 'radio',
                name: part,
                value: id,
              })
              const chosen = (looks[part] ?? '').split(' ').filter(Boolean)
              input.checked = many ? chosen.includes(id) : (looks[part] || options[0]?.id) === id
              input.onchange = () => {
                const now = (looks[part] ?? '').split(' ').filter((each) => each && each !== id)
                looks[part] = many ? [...now, ...(input.checked ? [id] : [])].join(' ') : id
                change()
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

/** Whole outfits, on whoever's choosing */
export function outfits(looks: Looks, change: () => void): HTMLElement {
  return el(
    'div',
    { className: 'outfits' },
    ...OUTFITS.map(({ name, looks: worn }) => {
      const choose = button('', () => {
        Object.assign(looks, worn)
        change()
      })
      choose.append(
        portrait({ ...looks, ...worn }, { size: 96 }),
        el('span', { textContent: name }),
      )
      return choose
    }),
  )
}

/** Everything there is to choose, with a mirror that keeps up */
export function dressing(looks: Looks, kit: string[], buttons: Node[], again: () => void): Node[] {
  const glass = mirror(looks, buttons, again)
  let whole = outfits(looks, again)
  const change = () => {
    glass.draw()
    const next = outfits(looks, again)
    whole.replaceWith(next)
    whole = next
  }
  return [
    glass.element,
    el('h3', { textContent: 'Outfits' }),
    whole,
    wardrobe(looks, ['Body', 'Head', 'Clothes'], kit, change),
  ]
}
