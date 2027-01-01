import { canAdd } from './full-screen.ts'

/**
 * Fill an iPhone's whole screen from a browser tab. iOS only draws a page under the notch once it's
 * been scrolled there, and no page can ask how tall the notch or the toolbar is. But it can ask how
 * much of the screen they all take together. So the game goes on past the window at both ends by
 * that much, less what neither end could be, and the page stays scrolled past the top one. That's
 * right for any iPhone without knowing which it is. `styles.css` does the rest, under `.filled`.
 */
export function fillScreen() {
  const root = document.documentElement
  if (!canAdd()) return
  history.scrollRestoration = 'manual'
  let above = 0
  let gaveUp = false

  const settle = () => {
    // Pinned, so there's nowhere to scroll until whatever's open closes
    if (!above || gaveUp || getComputedStyle(document.body).position === 'fixed') return
    if (Math.abs(scrollY - above) < 1) return
    scrollTo({ top: above, behavior: 'instant' })
    if (Math.abs(scrollY - above) < 2) return
    // It won't stay there, so go back to fitting the window
    gaveUp = true
    root.classList.remove('filled')
    scrollTo({ top: 0, behavior: 'instant' })
  }
  const measure = () => {
    if (gaveUp) return
    const ends = endsOf(screen, { width: innerWidth, height: innerHeight })
    above = ends.above
    root.style.setProperty('--above', `${above}px`)
    root.style.setProperty('--below', `${ends.below}px`)
    root.style.setProperty('--window', `${innerHeight}px`)
    root.classList.toggle('filled', above > 0)
    settle()
  }
  measure()
  addEventListener('resize', measure)
  addEventListener('pageshow', settle)
  addEventListener('scroll', settle, { passive: true })
  // The page grows again when a panel closes, and this is before anyone sees it
  new ResizeObserver(settle).observe(root)
}

type Size = { width: number; height: number }
/** No notch or clock takes more than this, and none less than the other. Every dot drawn is heat */
const [MOST, LEAST] = [80, 20]

/** How far to go past each end of the window. An iPhone's screen never says it's on its side */
export function endsOf(screen: Size, page: Size): { above: number; below: number } {
  const sides = [screen.width, screen.height]
  const height = page.width > page.height ? Math.min(...sides) : Math.max(...sides)
  const over = Math.max(0, Math.min(300, Math.round(height - page.height)))
  return { above: Math.min(MOST, over), below: Math.max(0, over - LEAST) }
}
