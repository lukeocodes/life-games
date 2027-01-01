import type { LifeFrame, SafeArea } from '@life-games/life/frame'
import type { Provider } from './provider.ts'

/** Keep everything that's read or pressed clear of the notch, where Life says it is */
function keepClear(area: SafeArea) {
  for (const [side, size] of Object.entries(area))
    document.documentElement.style.setProperty(`--safe-${side}`, `${size}px`)
}

/** Playing in Life's frame, as whoever they are on Life */
export const createLifeProvider = (life: LifeFrame): Provider => {
  life.onSafeArea(keepClear)
  return {
    id: 'life',
    platform: 'life',
    signingIn: 'Signing in with Life…',
    denied: 'Far Afield needs you to sign in with Life, so it can save your game.',
    signIn: () => life.authorize('player:read scores:write'),
    open: (url) => life.open(url),
    scores: { at: 'Life', share: (scoreId) => life.share(scoreId) },
  }
}
