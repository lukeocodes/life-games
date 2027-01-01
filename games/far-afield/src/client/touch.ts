/** Whether something, or anything it's in, has more in it than it shows and scrolls to it */
function scrolls(from: Element | null): boolean {
  for (let at = from; at && at !== document.body; at = at.parentElement) {
    const { overflowX, overflowY } = getComputedStyle(at)
    if (/auto|scroll/.test(overflowY) && at.scrollHeight > at.clientHeight) return true
    if (/auto|scroll/.test(overflowX) && at.scrollWidth > at.clientWidth) return true
  }
  return false
}

/**
 * Safari drags and bounces the whole page under a finger, even one that fits the screen, and takes
 * the page round a frame along with it. So a swipe moves only what's meant to scroll.
 */
export function holdStill() {
  let free = false
  document.addEventListener(
    'touchstart',
    ({ target }) => {
      const on = target instanceof Element ? target : null
      free = Boolean(on?.closest('input, select')) || scrolls(on)
    },
    { passive: true, capture: true },
  )
  document.addEventListener(
    'touchmove',
    (event) => {
      // Two fingers in a panel may be someone zooming in to read
      const reading = event.touches.length > 1 && event.target instanceof Element
      if (reading && (event.target as Element).closest('dialog')) return
      if (!free && event.cancelable) event.preventDefault()
    },
    { passive: false },
  )
  // A phone moves the page to show what's being typed, and can leave it there
  document.addEventListener('focusout', () => scrollTo(0, 0))
}
