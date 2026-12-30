import { createSealer } from '@life-games/life/seal'
import { createLife, LifeError, type Player } from '@life-games/life/server'

/**
 * The game's server: a function from a web Request to a web Response, so it runs on any
 * host. It keeps nothing. A session is a sealed note that the page carries.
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

export type SignedIn = { session: string; player: Player }

const LONGEST_BODY = 4_000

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
