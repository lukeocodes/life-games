import { el } from './dom.ts'
import type { Sheet } from './sheet.ts'

/** Whether it was opened from a Home Screen, where there are no bars */
export const isAdded = () =>
  (typeof navigator !== 'undefined' &&
    (navigator as { standalone?: boolean }).standalone === true) ||
  (typeof matchMedia !== 'undefined' && matchMedia('(display-mode: standalone)').matches)

/**
 * Whether they'd see more of it from there. No browser on an iPhone lets a page hide its bars.
 * In a frame, it's the page around it that would be added.
 */
export const canAdd = () =>
  typeof window !== 'undefined' &&
  /iPhone|iPod/.test(navigator.userAgent) &&
  window.parent === window &&
  !isAdded()

type Offer = Event & { prompt: () => Promise<unknown> }
let offer: Offer | undefined
/** Browsers that can install it themselves say so, and wait to be asked. */
export function onOffer(tell: (canInstall: boolean) => void) {
  addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault()
    offer = event as Offer
    tell(true)
  })
  addEventListener('appinstalled', () => {
    offer = undefined
    tell(false)
  })
}
/** Whether there's a way to have it as an app, and they don't yet */
export const canInstall = () => canAdd() || offer !== undefined

/** Put it with their other apps, or say how on an iPhone, where a page can't do it by itself. */
export function install(sheet: Sheet, back?: () => void) {
  if (!offer) return showHow(sheet, back)
  // It only works once. The browser makes another offer if they turn it down
  void offer.prompt().catch(() => {})
  offer = undefined
}

function showHow(sheet: Sheet, back?: () => void) {
  const steps = [
    'Press Share, the square with an arrow pointing up. In Safari, it may be behind the button with three dots.',
    'Press Add to Home Screen. You may have to scroll down, or press More, to find it.',
    'Leave Open as Web App on if you see it, then press Add.',
    'Open Far Afield from your Home Screen while you’re online. After that, it opens without a connection too.',
  ]
  sheet.open(
    'Play full screen',
    [
      el('p', {
        textContent:
          'Your iPhone keeps its address bar over every page. Add the game to your Home Screen, and it has the whole screen.',
      }),
      el(
        'ol',
        { className: 'directions' },
        ...steps.map((textContent) => el('li', { textContent })),
      ),
      el('p', {
        className: 'soft',
        textContent:
          'Your games should come with you, as they were at their last backup. If one doesn’t, get it back with its save key, which is in the menu under Backup and restore. Copy it before you add the game.',
      }),
    ],
    { back, icon: 'phone' },
  )
}
