const watching = new WeakMap<Element, () => void>()
let watcher: IntersectionObserver | undefined

/** Do something once an element's nearly on the screen, since there can be hundreds. */
export function whenSeen(element: Element, act: () => void) {
  watcher ??= new IntersectionObserver(
    (entries) => {
      for (const { isIntersecting, target } of entries) {
        if (!isIntersecting) continue
        watcher?.unobserve(target)
        watching.get(target)?.()
      }
    },
    { rootMargin: '200px' },
  )
  watching.set(element, act)
  watcher.observe(element)
}
