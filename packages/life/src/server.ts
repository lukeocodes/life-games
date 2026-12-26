/**
 * The server half. It holds the client secret, so it is the only part of a game that can
 * get an access token or send a score. It uses nothing but `fetch`, so it runs on any host.
 */

export type LifeSettings = {
  /** Life's API, such as https://api.lifespace.social */
  api: string
  clientId: string
  clientSecret: string
  /** Where codes are swapped for tokens, if not at the API's own address for it. */
  tokenUrl?: string | undefined
  fetch?: typeof fetch
}

export type Player = {
  /** The same for this player every time, in this game only. */
  id: string
  displayName: string
  username: string
  avatarUrl: string | null
}

export type Token = { accessToken: string; expiresInSeconds: number; scope: string }

export type SavedScore = {
  id: string
  score: number
  /** Whether this is the player's best score yet. True for a first score. */
  isBest: boolean
  best: number
  previousBest: number | null
  rank: number
}

export type LeaderboardEntry = { rank: number; score: number; at: string; player: Player }

export type Leaderboard = {
  order: 'highest' | 'lowest'
  entries: LeaderboardEntry[]
  /** The player's own row, even when it's too far down for `entries`. */
  you: LeaderboardEntry | null
}

/** Life refused a call, or couldn't be reached (status 0). */
export class LifeError extends Error {
  readonly status: number
  readonly code: string

  constructor(status: number, code: string) {
    super(`Life answered ${status} ${code}`)
    this.name = 'LifeError'
    this.status = status
    this.code = code
  }
}

/** A preview of Life takes about 20 seconds to wake. */
const WAIT = 30_000

export function createLife(settings: LifeSettings) {
  const { api, clientId, clientSecret, fetch: send = fetch } = settings
  const tokenUrl = settings.tokenUrl ?? `${api}/v1/play/token`

  async function call<T>(url: string, init: RequestInit): Promise<T> {
    let response: Response
    try {
      response = await send(url, { ...init, signal: AbortSignal.timeout(WAIT) })
    } catch {
      throw new LifeError(0, 'unreachable')
    }
    // Something in front of Life may answer with a page of HTML.
    const body = await response.json().catch(() => undefined)
    if (!response.ok) throw new LifeError(response.status, String(body?.error ?? 'unknown'))
    if (body === undefined) throw new LifeError(response.status, 'not_json')
    return body as T
  }

  const asPlayer = (accessToken: string) => ({ authorization: `Bearer ${accessToken}` })

  return {
    /** Swap the code from the frame for an access token. Never send the token to the browser. */
    async exchangeCode(code: string, codeVerifier: string): Promise<Token> {
      const encode = encodeURIComponent
      const token = await call<{ access_token: string; expires_in: number; scope: string }>(
        tokenUrl,
        {
          method: 'POST',
          headers: {
            authorization: `Basic ${btoa(`${encode(clientId)}:${encode(clientSecret)}`)}`,
          },
          body: new URLSearchParams({
            grant_type: 'authorization_code',
            code,
            code_verifier: codeVerifier,
          }),
        },
      )
      return {
        accessToken: token.access_token,
        expiresInSeconds: token.expires_in,
        scope: token.scope,
      }
    },

    player: (accessToken: string) =>
      call<Player>(`${api}/v1/play/player`, { headers: asPlayer(accessToken) }),

    /**
     * Send a score you have checked. `key` is your own id for the playthrough: sending the
     * same key again gives the first answer back, so a retry never counts twice.
     */
    submitScore: (accessToken: string, score: number, key: string) =>
      call<SavedScore>(`${api}/v1/play/scores`, {
        method: 'POST',
        headers: { ...asPlayer(accessToken), 'content-type': 'application/json' },
        body: JSON.stringify({ score, key }),
      }),

    leaderboard: (accessToken: string, limit = 10) =>
      call<Leaderboard>(`${api}/v1/play/leaderboard?limit=${limit}`, {
        headers: asPlayer(accessToken),
      }),
  }
}

export type Life = ReturnType<typeof createLife>
