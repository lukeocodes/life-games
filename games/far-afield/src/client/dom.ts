type Child = Node | string | false | undefined

/** Make an element. Words go in as text, so nothing from a seed can become a tag. */
export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  settings: Partial<HTMLElementTagNameMap[K]> = {},
  ...children: Child[]
): HTMLElementTagNameMap[K] {
  const element = Object.assign(document.createElement(tag), settings)
  element.append(...children.filter((child): child is Node | string => Boolean(child)))
  return element
}

export const button = (text: string, onclick: () => void, className = '') =>
  el('button', { type: 'button', textContent: text, onclick, className })

export const count = (n: number, one: string) =>
  `${n.toLocaleString('en-GB')} ${n === 1 ? one : `${one}s`}`

/** A square button like the ones over the map: a picture, what it does, and its key in the corner. */
export function tile(name: string, key: string, picture: Node, act: () => void) {
  const press = button('', act, 'hud-tile')
  press.append(
    picture,
    el('span', { textContent: name }),
    el('kbd', { textContent: key, ariaHidden: 'true' }),
  )
  return press
}
