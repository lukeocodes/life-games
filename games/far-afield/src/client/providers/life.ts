import type { LifeFrame } from '@life-games/life/frame'
import type { Provider } from './provider.ts'

/** Playing in Life's frame, as whoever they are on Life */
export const createLifeProvider = (life: LifeFrame): Provider => ({
  id: 'life',
  platform: 'life',
  signingIn: 'Signing in with Life…',
  denied: 'Far Afield needs you to sign in with Life, so it can save your game.',
  signIn: () => life.authorize('player:read scores:write'),
  open: (url) => life.open(url),
  scores: { at: 'Life', share: (scoreId) => life.share(scoreId) },
})
