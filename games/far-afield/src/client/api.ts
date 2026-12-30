import type { LifeFrame } from '@life-games/life/frame'
import type { Player } from '@life-games/life/server'
import type { SignedIn } from '../server/app.ts'

const SCOPE = 'player:read'

export class ApiError extends Error {
  readonly code: string
  constructor(code: string) {
    super(code)
    this.code = code
  }
}

export type Api = ReturnType<typeof createApi>

/** Our own server, with a session that lives only as long as this page. */
export function createApi(life: LifeFrame, send: typeof fetch = (...args) => fetch(...args)) {
  let session = ''

  async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
    let response: Response
    try {
      response = await send(path, {
        method,
        headers: { authorization: `Bearer ${session}`, 'content-type': 'application/json' },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      })
    } catch {
      throw new ApiError('offline')
    }
    const answer = await response.json().catch(() => ({}))
    if (!response.ok) throw new ApiError(String(answer.error ?? 'server_error'))
    return answer as T
  }

  async function signIn(): Promise<Player> {
    const signedIn = await call<SignedIn>('POST', '/api/session', await life.authorize(SCOPE))
    session = signedIn.session
    return signedIn.player
  }

  return { signIn }
}
