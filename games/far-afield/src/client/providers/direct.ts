import { makeKey } from '../../play/key.ts'
import { keep } from '../settings.ts'
import type { Provider } from './provider.ts'

/** Where a guest's key is kept. It's the only way back to their game. */
const KEY = 'far-afield-guest'
export const guestKey = {
  get: () => keep.get(KEY),
  set: (key: string) => keep.set(KEY, key),
  forget: () => keep.remove(KEY),
}

/** Playing on its own, with a key instead of an account */
export function createDirect(): Provider {
  // Held here too, for a browser that won't keep anything
  let key = guestKey.get() ?? ''
  const hold = (next: string) => {
    key = next
    guestKey.set(next)
  }
  return {
    id: 'direct',
    signingIn: 'Loading…',
    async signIn() {
      if (!key) hold(makeKey())
      return { key }
    },
    keep: hold,
  }
}
