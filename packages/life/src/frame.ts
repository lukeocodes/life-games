/**
 * The browser half. A game runs in a frame on Life's page and asks that page for three
 * things: a code to sign the player in with, a dialog to share a score, and to open
 * another site.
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
}

/** False when someone opens the game's own address, outside Life. */
export const isFramed = (page: Window = window) => page.parent !== page

export function connectToLife(lifeOrigin: string, page: Window = window): LifeFrame {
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
