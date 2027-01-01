import type { Sealer } from '@life-games/life/seal'
import { idOf, makeKey, readKey } from '../../play/key.ts'
import type { Provider } from './provider.ts'

const HOUR = 3_600_000
/** How long a sealed key is good for after they last played */
const KEY_LASTS = 2 * 365 * 24 * HOUR

/** Playing on its own. There's no account: whoever has the key has the game. */
export const createDirect = (sealer: Sealer): Provider => ({
  platforms: ['browser', 'android', 'ios'],
  async signIn({ key }, now) {
    const given = typeof key === 'string' ? key : ''
    const expiresAt = now + 12 * HOUR
    // No name, so the page asks for one and keeps it to itself
    const person = (id: string) => ({ id, displayName: '' })

    // The first keys were notes that only the server could read, and they still work
    const sealed = await sealer.open<string>('guest', given, now)
    if (sealed)
      return {
        player: person(sealed),
        key: await sealer.seal('guest', sealed, now + KEY_LASTS),
        expiresAt,
      }

    const own = readKey(given) ?? makeKey()
    return { player: person(await idOf(own)), key: own, expiresAt }
  },
})
