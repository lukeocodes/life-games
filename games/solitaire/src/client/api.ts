import type { LifeFrame } from '@life-games/life/frame'
import type { Leaderboard, Player } from '@life-games/life/server'
import type { Move } from '../game/klondike'
import type { Finished, NewDeal, SignedIn } from '../server/app'

const SCOPE = 'player:read scores:write'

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

  /** Sessions end. Life gives a new code without asking the player again, so try once more. */
  async function signedIn<T>(method: string, path: string, body?: unknown): Promise<T> {
    try {
      return await call<T>(method, path, body)
    } catch (error) {
      if (!(error instanceof ApiError) || error.code !== 'signed_out') throw error
      await signIn()
      return call<T>(method, path, body)
    }
  }

  return {
    signIn,
    deal: () => signedIn<NewDeal>('POST', '/api/deals', {}),
    finish: (deal: string, moves: readonly Move[]) =>
      signedIn<Finished>('POST', '/api/scores', { deal, moves }),
    leaderboard: () => signedIn<Leaderboard>('GET', '/api/leaderboard'),
  }
}
