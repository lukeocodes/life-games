/**
 * The browser half. A game runs in a frame on Life's page and asks that page for three
 * things: a code to sign the player in with, a dialog to share a score, and to open
 * another site. Life's page also says how much of the frame a phone's notch covers.
 */

export type LifeFrameError =
  | 'access_denied'
  | 'login_required'
  | 'invalid_scope'
  | 'invalid_request'
  | 'not_found'
  | (string & {})

/** Life said no. `code` is Life's own error code. */
export class FrameError extends Error {
  readonly code: LifeFrameError

  constructor(code: LifeFrameError) {
    super(`Life answered "${code}"`)
    this.name = 'FrameError'
    this.code = code
  }
}

export type Authorization = { code: string; codeVerifier: string }

/** How far in from each edge of the frame a phone's notch, corners and home bar reach, in pixels */
export type SafeArea = { top: number; right: number; bottom: number; left: number }

export type LifeFrame = {
  /**
   * Ask for the player's permission. Life asks them the first time and answers at once
   * after that. Send the result straight to your server: the code works once, for a minute.
   */
  authorize(scope: string): Promise<Authorization>
  /** Open Life's share dialog for a score Life has already accepted from your server. */
  share(scoreId: string): Promise<'posted' | 'cancelled'>
  /**
   * Ask the player to open an `https` address in a new tab. The frame can't open one itself.
   * Call it when they press something.
   */
  open(url: string): Promise<'opened' | 'cancelled'>
  /**
   * Hear what's covered now, if Life has said, and whenever it changes. Draw under it, and keep
   * what's read or pressed clear. In a frame, CSS's `env(safe-area-inset-*)` can be wrong or 0.
   */
  onSafeArea(hear: (area: SafeArea) => void): void
}

/** False when someone opens the game's own address, outside Life. */
export const isFramed = (page: Window = window) => page.parent !== page

const SIDES = ['top', 'right', 'bottom', 'left'] as const

function safeAreaIn(data: Record<string, unknown>): SafeArea | undefined {
  const area = { top: 0, right: 0, bottom: 0, left: 0 }
  for (const side of SIDES) {
    const size = data[side]
    if (typeof size !== 'number' || !Number.isFinite(size) || size < 0) return
    area[side] = size
  }
  return area
}

export function connectToLife(lifeOrigin: string, page: Window = window): LifeFrame {
  // Life says it as soon as the frame has loaded, which can be before the game is ready to hear
  let area: SafeArea | undefined
  const hearing: ((area: SafeArea) => void)[] = []
  page.addEventListener('message', ({ origin, source, data }: MessageEvent) => {
    if (origin !== lifeOrigin || source !== page.parent) return
    if (data?.life !== 1 || data.type !== 'safe-area') return
    const now = safeAreaIn(data)
    if (!now) return
    area = now
    for (const hear of hearing) hear(now)
  })

  function ask(message: Record<string, unknown>): Promise<Record<string, unknown>> {
    const id = crypto.randomUUID()
    return new Promise((resolve, reject) => {
      const listen = (event: MessageEvent) => {
        // Any page can post a message here. Only Life's, from the page around us, counts.
        if (event.origin !== lifeOrigin || event.source !== page.parent) return
        const answer = event.data
        if (answer?.life !== 1 || answer.type !== 'result' || answer.id !== id) return
        page.removeEventListener('message', listen)
        if (answer.ok === true) resolve(answer.data ?? {})
        else reject(new FrameError(String(answer.error)))
      }
      page.addEventListener('message', listen)
      page.parent.postMessage({ life: 1, id, ...message }, lifeOrigin)
    })
  }

  return {
    async authorize(scope) {
      const state = randomText()
      const codeVerifier = randomText()
      const answer = await ask({
        type: 'authorize',
        scope,
        state,
        codeChallenge: await challengeFor(codeVerifier),
        codeChallengeMethod: 'S256',
      })
      if (answer.state !== state || typeof answer.code !== 'string')
        throw new FrameError('invalid_response')
      return { code: answer.code, codeVerifier }
    },

    async share(scoreId) {
      const answer = await ask({ type: 'share', scoreId })
      return answer.outcome === 'posted' ? 'posted' : 'cancelled'
    },

    async open(url) {
      const answer = await ask({ type: 'open', url })
      return answer.outcome === 'opened' ? 'opened' : 'cancelled'
    },

    onSafeArea(hear) {
      hearing.push(hear)
      if (area) hear(area)
    },
  }
}

const base64url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replaceAll('=', '')

const randomText = () => base64url(crypto.getRandomValues(new Uint8Array(32)))

/** PKCE's S256: the server proves it holds the verifier behind this. */
export async function challengeFor(codeVerifier: string): Promise<string> {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(codeVerifier))
  return base64url(new Uint8Array(hash))
}
