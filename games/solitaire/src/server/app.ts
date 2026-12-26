import { createSealer } from '@life-games/life/seal'
import { createLife, LifeError, type Player } from '@life-games/life/server'
import { finalScore, isWon, type Move, replay } from '../game/klondike'

/**
 * Solitaire's server: a function from a web Request to a web Response, so it runs on any
 * host. It keeps nothing. Sessions and deals are sealed notes that the page carries.
 */

export type Settings = {
  LIFE_API: string
  LIFE_CLIENT_ID: string
  LIFE_CLIENT_SECRET: string
  /** At least 32 random characters. Changing it signs everyone out. */
  SESSION_SECRET: string
  /** Only if codes aren't swapped at ${LIFE_API}/v1/play/token. */
  LIFE_TOKEN_URL?: string
}

type Session = { accessToken: string; player: Player }
type Deal = { id: string; seed: string; playerId: string; startedAt: number }

export type SignedIn = { session: string; player: Player }
export type NewDeal = { deal: string; seed: string; startedAt: number }
export type Finished = {
  score: number
  won: boolean
  seconds: number
  /** Null when there were no points to save. */
  saved: {
    id: string
    isBest: boolean
    best: number
    previousBest: number | null
    rank: number
  } | null
}

const DAY = 86_400_000
/** Long enough for any real game, short enough to replay in a moment. */
const MOST_MOVES = 5_000
const LONGEST_BODY = 64_000

class Refusal extends Error {
  readonly status: number
  readonly code: string
  constructor(status: number, code: string) {
    super(code)
    this.status = status
    this.code = code
  }
}

export function createApp(settings: Settings, options: { fetch?: typeof fetch } = {}) {
  for (const name of [
    'LIFE_API',
    'LIFE_CLIENT_ID',
    'LIFE_CLIENT_SECRET',
    'SESSION_SECRET',
  ] as const)
    if (!settings[name]) throw new Error(`Set ${name}`)

  const sealer = createSealer(settings.SESSION_SECRET)
  const life = createLife({
    api: settings.LIFE_API,
    clientId: settings.LIFE_CLIENT_ID,
    clientSecret: settings.LIFE_CLIENT_SECRET,
    tokenUrl: settings.LIFE_TOKEN_URL || undefined,
    ...options,
  })

  async function sessionOf(request: Request): Promise<Session> {
    const sealed = request.headers.get('authorization')?.replace(/^Bearer /, '') ?? ''
    const session = await sealer.open<Session>('session', sealed)
    if (!session) throw new Refusal(401, 'signed_out')
    return session
  }

  const routes: Record<string, (request: Request) => Promise<unknown>> = {
    'POST /api/session': async (request): Promise<SignedIn> => {
      const { code, codeVerifier } = await bodyOf(request)
      if (typeof code !== 'string' || typeof codeVerifier !== 'string')
        throw new Refusal(400, 'bad_request')
      const token = await life.exchangeCode(code, codeVerifier)
      const player = await life.player(token.accessToken)
      const session: Session = { accessToken: token.accessToken, player }
      const expiresAt = Date.now() + token.expiresInSeconds * 1000
      return { session: await sealer.seal('session', session, expiresAt), player }
    },

    'POST /api/deals': async (request): Promise<NewDeal> => {
      const { player } = await sessionOf(request)
      const seed = Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) =>
        byte.toString(16).padStart(2, '0'),
      ).join('')
      const startedAt = Date.now()
      const note: Deal = { id: crypto.randomUUID(), seed, playerId: player.id, startedAt }
      return { deal: await sealer.seal('deal', note, startedAt + 7 * DAY), seed, startedAt }
    },

    // The page says which moves were made, never what they scored. The clock is ours too:
    // it runs from when we dealt.
    'POST /api/scores': async (request): Promise<Finished> => {
      const { accessToken, player } = await sessionOf(request)
      const body = await bodyOf(request)
      const dealt = await sealer.open<Deal>('deal', String(body.deal))
      if (!dealt || dealt.playerId !== player.id) throw new Refusal(400, 'unknown_deal')
      const moves = body.moves
      if (!Array.isArray(moves) || moves.length > MOST_MOVES) throw new Refusal(400, 'bad_request')
      if (!moves.every((move): move is Move => typeof move === 'string'))
        throw new Refusal(400, 'bad_request')
      const game = replay(dealt.seed, moves)
      if (!game) throw new Refusal(422, 'not_a_real_game')

      const seconds = Math.floor((Date.now() - dealt.startedAt) / 1000)
      const score = finalScore(game, seconds)
      const result = { score, won: isWon(game), seconds }
      if (score === 0) return { ...result, saved: null }

      // One score per deal: if this is a retry, Life gives its first answer again.
      const saved = await life.submitScore(accessToken, score, dealt.id)
      const { id, isBest, best, previousBest, rank } = saved
      return { ...result, score: saved.score, saved: { id, isBest, best, previousBest, rank } }
    },

    'GET /api/leaderboard': async (request) => {
      const { accessToken } = await sessionOf(request)
      return life.leaderboard(accessToken, 10)
    },
  }

  return async function handle(request: Request): Promise<Response> {
    const route = routes[`${request.method} ${new URL(request.url).pathname}`]
    if (!route) return answer(404, { error: 'not_found' })
    try {
      return answer(200, await route(request))
    } catch (error) {
      if (error instanceof Refusal) return answer(error.status, { error: error.code })
      if (error instanceof LifeError) {
        // A code or token Life no longer takes: the page asks Life for a new one.
        if (error.status === 401 && error.code !== 'invalid_client')
          return answer(401, { error: 'signed_out' })
        if (error.code === 'invalid_grant') return answer(401, { error: 'signed_out' })
        if (error.status === 429) return answer(429, { error: 'rate_limited' })
        console.error(error.message)
        return answer(502, { error: 'life_unavailable' })
      }
      console.error(error)
      return answer(500, { error: 'server_error' })
    }
  }
}

const answer = (status: number, body: unknown) =>
  Response.json(body, { status, headers: { 'cache-control': 'no-store' } })

async function bodyOf(request: Request): Promise<Record<string, unknown>> {
  const text = await request.text()
  if (text.length > LONGEST_BODY) throw new Refusal(413, 'too_long')
  try {
    const body = JSON.parse(text)
    if (body && typeof body === 'object') return body
  } catch {}
  throw new Refusal(400, 'bad_request')
}
