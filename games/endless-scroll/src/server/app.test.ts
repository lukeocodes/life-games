import { pretendLife } from '@life-games/dev/pretend-life'
import { challengeFor } from '@life-games/life/frame'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { type Action, act, intentOf, newRun, stats } from '../game/rules'
import { createApp, type Finished, type NewRun, type SignedIn } from './app'

const SETTINGS = {
  LIFE_API: 'https://api.life.test',
  LIFE_CLIENT_ID: 'endless-scroll',
  LIFE_CLIENT_SECRET: 'shh: %40',
  SESSION_SECRET: 'a secret that is at least 32 characters',
}
const VERIFIER = 'a-verifier-that-is-long-enough-for-the-standard'

const newLife = () =>
  pretendLife({
    slug: 'endless-scroll',
    name: 'Dot and the Endless Scroll',
    url: 'https://endless-scroll.test',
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
  vi.restoreAllMocks()
})

async function call<T>(method: string, path: string, session = '', body?: unknown) {
  const response = await app(
    new Request(`https://endless-scroll.test${path}`, {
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

async function playToTheEnd(session: string): Promise<{ note: string; actions: Action[] }> {
  const { body } = await call<NewRun>('POST', '/api/runs', session)
  const actions: Action[] = []
  for (let run = newRun(body.seed); !run.finished; ) {
    let action: Action = 'fight'
    if (run.growing) action = 'grow:attack'
    else if (run.battle && intentOf(run.battle) === 'heavy') action = 'guard'
    else if (run.battle)
      action = run.health < stats(run).health / 3 && run.bag.tea > 0 ? 'use:tea' : 'attack'
    run = act(run, action).run
    actions.push(action)
  }
  return { note: body.note, actions }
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
        ['POST', '/api/runs'],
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
  it('works out the score by playing the run again', async () => {
    const { session } = await signIn()
    const run = await playToTheEnd(session)
    const cheat = { ...run, score: 1_000_000 }
    const { body } = await call<Finished>('POST', '/api/scores', session, cheat)
    expect(body.score).toBeGreaterThan(2000)
    expect(body.score).toBeLessThan(12_000)
    expect(body.saved).toMatchObject({ isBest: true, previousBest: null, best: body.score })
  })

  it('refuses a run that isn’t finished, breaks the rules, or isn’t ours', async () => {
    const { session } = await signIn()
    const { note, actions } = await playToTheEnd(session)
    const other = await call<NewRun>('POST', '/api/runs', session)
    const refused = async (body: unknown) =>
      (await call('POST', '/api/scores', session, body)).body.error
    expect(await refused({ note, actions: actions.slice(0, -1) })).toBe('not_a_finished_run')
    expect(await refused({ note, actions: ['nonsense'] })).toBe('not_a_finished_run')
    expect(await refused({ note: other.body.note, actions })).toBe('not_a_finished_run')
    // One letter different, whatever it was to begin with
    const forged = `${note.slice(0, -2)}${note.at(-2) === 'A' ? 'B' : 'A'}${note.at(-1)}`
    expect(await refused({ note: forged, actions })).toBe('unknown_run')
    // A session is sealed with the same secret, but it isn't a run.
    expect(await refused({ note: session, actions })).toBe('unknown_run')
    expect(await refused({ note, actions: 'attack' })).toBe('bad_request')
    expect(await refused({ note, actions: [1] })).toBe('bad_request')
    expect(await refused({ note, actions: new Array(3001).fill('attack') })).toBe('bad_request')
    expect(await refused({ note, actions: ['a'.repeat(100_000)] })).toBe('too_long')
  })

  it('counts a run once, however often it is sent', async () => {
    const { session } = await signIn()
    const run = await playToTheEnd(session)
    const first = await call<Finished>('POST', '/api/scores', session, run)
    const second = await call<Finished>('POST', '/api/scores', session, run)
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
