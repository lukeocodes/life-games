import { createSealer } from '@life-games/life/seal'
import { createLife, LifeError, type Player } from '@life-games/life/server'
import { replay, tally } from '../game/rules.ts'

/**
 * The game's server: a function from a web Request to a web Response, so it runs on any
 * host. It keeps nothing. Sessions and runs are sealed notes that the page carries.
 */

export type Settings = {
  LIFE_API: string
  LIFE_CLIENT_ID: string
  LIFE_CLIENT_SECRET: string
  /** At least 32 random characters. Changing it signs everyone out. */
  SESSION_SECRET: string
  /** Only if codes aren't swapped at ${LIFE_API}/v1/play/token. */
  LIFE_TOKEN_URL?: string | undefined
}

type Session = { accessToken: string; player: Player }
type RunNote = { id: string; seed: string; playerId: string }

export type SignedIn = { session: string; player: Player }
export type NewRun = { note: string; seed: string }
export type Finished = {
  score: number
  saved: { id: string; isBest: boolean; best: number; previousBest: number | null; rank: number }
}

const DAY = 86_400_000
/** Far more than any real run, and still quick to replay. */
const MOST_ACTIONS = 3_000
const LONGEST_BODY = 96_000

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

    // The seed decides every roll of the run, so it comes from here.
    'POST /api/runs': async (request): Promise<NewRun> => {
      const { player } = await sessionOf(request)
      const seed = crypto.randomUUID()
      const note: RunNote = { id: crypto.randomUUID(), seed, playerId: player.id }
      return { note: await sealer.seal('run', note, Date.now() + 7 * DAY), seed }
    },

    // The page says what the player did, never what it scored. We play it again to find out.
    'POST /api/scores': async (request): Promise<Finished> => {
      const { accessToken, player } = await sessionOf(request)
      const body = await bodyOf(request)
      const note = await sealer.open<RunNote>('run', String(body.note))
      if (!note || note.playerId !== player.id) throw new Refusal(400, 'unknown_run')
      const { actions } = body
      if (!Array.isArray(actions) || actions.length > MOST_ACTIONS)
        throw new Refusal(400, 'bad_request')
      if (!actions.every((action) => typeof action === 'string'))
        throw new Refusal(400, 'bad_request')
      const run = replay(note.seed, actions)
      if (!run?.finished) throw new Refusal(422, 'not_a_finished_run')

      // One score per run: if this is a retry, Life gives its first answer again.
      const saved = await life.submitScore(accessToken, tally(run).score, note.id)
      const { id, isBest, best, previousBest, rank } = saved
      return { score: saved.score, saved: { id, isBest, best, previousBest, rank } }
    },

    'GET /api/leaderboard': async (request) => {
      const { accessToken } = await sessionOf(request)
      return life.leaderboard(accessToken, 8)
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
        if (
          (error.status === 401 && error.code !== 'invalid_client') ||
          error.code === 'invalid_grant'
        )
          return answer(401, { error: 'signed_out' })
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
