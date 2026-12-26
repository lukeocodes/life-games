/**
 * Browsers block cookies in a frame, and a small game shouldn't need a database for its
 * sessions. So the server hands the page a sealed note and reads it back later. It's
 * encrypted and signed (AES-GCM): the page can carry it, but not read or change it.
 */

const encoder = new TextEncoder()
const decoder = new TextDecoder()

export type Sealer = ReturnType<typeof createSealer>

export function createSealer(secret: string) {
  if (secret.length < 32) throw new Error('The sealing secret needs at least 32 characters')

  // `purpose` keeps notes apart: a sealed session can't be passed off as anything else.
  const keyFor = async (purpose: string) => {
    const hash = await crypto.subtle.digest('SHA-256', encoder.encode(`${purpose}\0${secret}`))
    return crypto.subtle.importKey('raw', hash, 'AES-GCM', false, ['encrypt', 'decrypt'])
  }

  return {
    async seal(purpose: string, value: unknown, expiresAt: number): Promise<string> {
      const iv = crypto.getRandomValues(new Uint8Array(12))
      const note = encoder.encode(JSON.stringify({ value, expiresAt }))
      const sealed = await crypto.subtle.encrypt(
        { name: 'AES-GCM', iv },
        await keyFor(purpose),
        note,
      )
      return `${toText(iv)}.${toText(new Uint8Array(sealed))}`
    },

    /** The value, or undefined if the note is out of date, changed, or for something else. */
    async open<T>(purpose: string, sealed: string, now = Date.now()): Promise<T | undefined> {
      try {
        const [iv, data] = sealed.split('.').map(toBytes) as [
          Uint8Array<ArrayBuffer>,
          Uint8Array<ArrayBuffer>,
        ]
        const note = await crypto.subtle.decrypt(
          { name: 'AES-GCM', iv },
          await keyFor(purpose),
          data,
        )
        const { value, expiresAt } = JSON.parse(decoder.decode(note))
        return now < expiresAt ? value : undefined
      } catch {
        return undefined
      }
    },
  }
}

function toText(bytes: Uint8Array): string {
  let text = ''
  for (const byte of bytes) text += String.fromCharCode(byte)
  return btoa(text).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '')
}

const toBytes = (text: string) =>
  Uint8Array.from(atob(text.replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0))
