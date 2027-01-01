/**
 * A save key: how someone playing on their own, with no account, proves a game is theirs. The
 * browser makes one without asking anyone, and who they are is worked out from it. That means the
 * server never has to keep it, and nobody can get back to the key from an id.
 */

/** Easy to read out and type: no I, L, O or U */
const LETTERS = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'
const LENGTH = 20
const SHAPE = new RegExp(`^[${LETTERS}]{${LENGTH}}$`)

/** A new one, such as `7KQ2M-XW4RT-9BHCE-0ZNVA`. That's 100 bits, so nobody will guess it. */
export function makeKey(): string {
  const picked = crypto.getRandomValues(new Uint8Array(LENGTH))
  return written(Array.from(picked, (byte) => LETTERS[byte % 32]).join(''))
}

const written = (letters: string) => letters.match(/.{5}/g)?.join('-') ?? ''

/** A key however it was typed, or nothing if it isn't one */
export function readKey(text: string): string | undefined {
  const letters = text
    .toUpperCase()
    .replace(/[\s-]/g, '')
    .replaceAll('O', '0')
    .replace(/[IL]/g, '1')
  return SHAPE.test(letters) ? written(letters) : undefined
}

/** Whose key it is. Anyone can be shown this. */
export async function idOf(key: string): Promise<string> {
  const note = new TextEncoder().encode(`far-afield\0${key}`)
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', note))
  const hex = Array.from(hash.slice(0, 16), (byte) => byte.toString(16).padStart(2, '0'))
  return `guest-${hex.join('')}`
}
