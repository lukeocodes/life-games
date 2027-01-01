import { el } from './dom.ts'

/**
 * Keep the keys while they play. Browser tools for getting about without a mouse, such as Vimium,
 * see every key before the page does, and take a lot of letters for themselves. They leave them all
 * alone while something embedded in the page has the focus, so an empty one holds it for the map.
 * In panels the focus is on real buttons, and those tools work as they do anywhere else.
 */
export function holdKeys(view: HTMLElement) {
  // A phone has no such tools, and nothing to gain from this
  if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return
  const grip = el('object', { className: 'unseen', tabIndex: 0 })
  grip.setAttribute('role', 'application')
  grip.setAttribute('aria-labelledby', view.id)
  grip.setAttribute('aria-describedby', view.getAttribute('aria-describedby') ?? '')
  view.setAttribute('role', 'group')
  view.removeAttribute('aria-describedby')
  // It can still be given the focus, and hands it on
  view.tabIndex = -1
  view.prepend(grip)
  view.addEventListener('focus', () => grip.focus({ preventScroll: true }))

  let pressed = 0
  addEventListener('pointerdown', ({ timeStamp }) => (pressed = timeStamp), true)
  grip.addEventListener('blur', ({ relatedTarget, timeStamp }) => {
    if (relatedTarget || timeStamp - pressed < 1000) return
    // Nothing in the game lets go of it for nowhere. Those tools do, and keep the Escape that asked
    queueMicrotask(() => {
      if (!document.hasFocus() || document.activeElement !== document.body) return
      grip.focus({ preventScroll: true })
      const press = { key: 'Escape', code: 'Escape', bubbles: true, cancelable: true }
      for (const type of ['keydown', 'keyup']) grip.dispatchEvent(new KeyboardEvent(type, press))
    })
  })
}
