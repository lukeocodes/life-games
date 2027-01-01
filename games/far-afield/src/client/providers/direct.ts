import { idOf, makeKey, readKey } from '../../play/key.ts'
import type { SignedIn } from '../../server/app.ts'
import { type Api, ApiError } from '../api.ts'
import { keep } from '../settings.ts'
import type { Provider } from './provider.ts'

/** Where a guest's key is kept. It's the only way back to their game. */
const KEY = 'far-afield-guest'
/** Whose it is, as a key from before can't be read here */
const ID = 'far-afield-guest-id'
export const guestKey = {
  get: () => keep.get(KEY),
  set: (key: string) => keep.set(KEY, key),
  forget() {
    keep.remove(KEY)
    keep.remove(ID)
  },
}

/** Load the game again as whoever has this key, if there's a copy of their game to bring back. */
export async function moveTo(api: Api, text: string) {
  // The first keys were long notes that only the server can read
  const given = readKey(text) ?? text.trim()
  if (given.length < 20) throw new ApiError('bad_key')
  const asked = { provider: 'direct', key: given }
  const { copy, key = '', player } = await api.call<SignedIn>('session', asked)
  if (!copy) throw new ApiError('no_save')
  guestKey.set(key)
  keep.set(ID, player.id)
  location.reload()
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
    platform: 'browser',
    signingIn: 'Loading…',
    async signIn() {
      if (!key) hold(makeKey())
      return { key }
    },
    keep(next, id) {
      hold(next)
      keep.set(ID, id)
    },
    async whoHere() {
      if (!key) hold(makeKey())
      const own = readKey(key)
      const id = own ? await idOf(own) : keep.get(ID)
      return id ? { id, displayName: '' } : undefined
    },
  }
}
