import { pretendLife } from '@life-games/dev/pretend-life'
import { challengeFor } from '@life-games/life/frame'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { isWon, type Move } from '../game/klondike'
import { playByHints } from '../game/play-by-hints'
import { createApp, type Finished, type NewDeal, type SignedIn } from './app'

const SETTINGS = {
  LIFE_API: 'https://api.life.test',
  LIFE_CLIENT_ID: 'solitaire',
  LIFE_CLIENT_SECRET: 'shh: %40',
  SESSION_SECRET: 'a secret that is at least 32 characters',
}
const VERIFIER = 'a-verifier-that-is-long-enough-for-the-standard'

const newLife = () =>
  pretendLife({
    slug: 'solitaire',
    name: 'Solitaire',
    url: 'https://solitaire.test',
    clientId: SETTINGS.LIFE_CLIENT_ID,
    clientSecret: SETTINGS.LIFE_CLIENT_SECRET,
  })

let life: ReturnType<typeof newLife>
let app: ReturnType<typeof createApp>

beforeEach(() => {
  life = newLife()
  app = createApp(SETTINGS, {
    fetch: async (input, init) => life.handle(new Request(input as string, init)),
  })
})
afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

async function call<T>(method: string, path: string, session = '', body?: unknown) {
  const response = await app(
    new Request(`https://solitaire.test${path}`, {
      method,
      headers: { authorization: `Bearer ${session}` },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    }),
  )
  return { status: response.status, body: (await response.json()) as T & { error?: string } }
}

/** What Life's page does when the player allows the game. */
async function codeFor(scope = 'player:read scores:write'): Promise<string> {
  const response = await life.handle(
    new Request('https://life.test/pretend/authorize', {
      method: 'POST',
      body: JSON.stringify({
        scope,
        codeChallenge: await challengeFor(VERIFIER),
        codeChallengeMethod: 'S256',
        allowed: true,
      }),
    }),
  )
  return (await response.json()).code
}

async function signIn() {
  const code = await codeFor()
  const { body } = await call<SignedIn>('POST', '/api/session', '', {
    code,
    codeVerifier: VERIFIER,
  })
  return body
}

async function dealWinnable(session: string): Promise<{ deal: string; moves: Move[] }> {
  for (;;) {
    const { body } = await call<NewDeal>('POST', '/api/deals', session)
    const { game, moves } = playByHints(body.seed)
    if (isWon(game)) return { deal: body.deal, moves }
  }
}

describe('signing in', () => {
  it('swaps the code for a session that hides the access token', async () => {
    const { session, player } = await signIn()
    expect(player.displayName).toBe('Sam Rivers')
    expect(session).not.toContain(player.id)
    expect((await call('GET', '/api/leaderboard', session)).status).toBe(200)
  })

  it('refuses a code used twice, or with the wrong verifier', async () => {
    const code = await codeFor()
    const wrong = { code, codeVerifier: `${VERIFIER}x` }
    expect((await call('POST', '/api/session', '', wrong)).status).toBe(401)
    const again = { code, codeVerifier: VERIFIER }
    expect((await call('POST', '/api/session', '', again)).status).toBe(401)
  })

  it('refuses everything else without a session, or with a made-up one', async () => {
    for (const session of ['', 'x.y', 'nonsense'])
      for (const [method, path] of [
        ['POST', '/api/deals'],
        ['POST', '/api/scores'],
        ['GET', '/api/leaderboard'],
      ] as const)
        expect(await call(method, path, session)).toMatchObject({
          status: 401,
          body: { error: 'signed_out' },
        })
  })

  it('says to sign in again once Life ends the token', async () => {
    const { session } = await signIn()
    life.revoke()
    expect(await call('GET', '/api/leaderboard', session)).toMatchObject({
      status: 401,
      body: { error: 'signed_out' },
    })
  })
})

describe('scores', () => {
  it('scores a win from its moves and the server’s own clock', async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: Date.now() })
    const { session } = await signIn()
    const { deal, moves } = await dealWinnable(session)
    vi.setSystemTime(Date.now() + 200_000)
    const { body } = await call<Finished>('POST', '/api/scores', session, { deal, moves })
    expect(body).toMatchObject({ won: true, seconds: 200 })
    expect(body.score).toBeGreaterThanOrEqual(3500)
    expect(body.saved).toMatchObject({ isBest: true, previousBest: null, best: body.score })
  })

  it('ignores a score the page claims', async () => {
    const { session } = await signIn()
    const { body } = await call<NewDeal>('POST', '/api/deals', session)
    const cheat = { deal: body.deal, moves: [], score: 1_000_000 }
    const answer = await call<Finished>('POST', '/api/scores', session, cheat)
    expect(answer.body).toMatchObject({ score: 0, won: false, saved: null })
  })

  it('refuses moves that break the rules, and a deal it did not make', async () => {
    const { session } = await signIn()
    const { deal, moves } = await dealWinnable(session)
    const other = await call<NewDeal>('POST', '/api/deals', session)
    const refused = async (body: unknown) =>
      (await call('POST', '/api/scores', session, body)).body.error
    expect(await refused({ deal: other.body.deal, moves })).toBe('not_a_real_game')
    // One letter different, whatever it was to begin with
    const forged = `${deal.slice(0, -2)}${deal.at(-2) === 'A' ? 'B' : 'A'}${deal.at(-1)}`
    expect(await refused({ deal: forged, moves })).toBe('unknown_deal')
    // A session is sealed with the same secret, but it isn't a deal.
    expect(await refused({ deal: session, moves })).toBe('unknown_deal')
    expect(await refused({ deal, moves: 'd' })).toBe('bad_request')
    expect(await refused({ deal, moves: [1] })).toBe('bad_request')
    expect(await refused({ deal, moves: new Array(5001).fill('d') })).toBe('bad_request')
    expect(await refused({ deal, moves: ['d'.repeat(70_000)] })).toBe('too_long')
  })

  it('counts a deal once, however often it is sent', async () => {
    const { session } = await signIn()
    const { deal, moves } = await dealWinnable(session)
    const first = await call<Finished>('POST', '/api/scores', session, { deal, moves })
    const second = await call<Finished>('POST', '/api/scores', session, { deal, moves })
    expect(second.body.saved).toEqual(first.body.saved)
  })
})

describe('trouble', () => {
  it('will not start without its settings', () => {
    expect(() => createApp({ ...SETTINGS, LIFE_CLIENT_SECRET: '' })).toThrow('LIFE_CLIENT_SECRET')
    expect(() => createApp({ ...SETTINGS, SESSION_SECRET: 'short' })).toThrow('32')
  })

  it('answers 502 when Life is down, answers with a web page, or refuses our secret', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const sent = { code: 'c', codeVerifier: 'v' }
    const answers: (() => Response)[] = [
      () => {
        throw new TypeError('no network')
      },
      () => new Response('<html>', { status: 403 }),
      () => new Response('<html>', { status: 200 }),
      () => Response.json({ error: 'invalid_client' }, { status: 401 }),
    ]
    for (const answer of answers) {
      app = createApp(SETTINGS, { fetch: async () => answer() })
      expect(await call('POST', '/api/session', '', sent)).toMatchObject({
        status: 502,
        body: { error: 'life_unavailable' },
      })
    }
  })

  it('answers 404 for anything else', async () => {
    expect((await call('GET', '/api/session')).status).toBe(404)
  })
})
