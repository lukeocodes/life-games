import { createSealer } from '@life-games/life/seal'
import { FORMAT, type Release } from '../base.ts'
import { BUILD } from '../build.ts'
import { NUMBERS, ownerOf, saveIdOf } from '../play/games.ts'
import { nameFrom } from '../play/name.ts'
import type { Platform } from '../play/platform.ts'
import { Refusal } from '../play/refusal.ts'
import type { Bases } from './bases.ts'
import { type Backup, type CloudGame, createCloud, type Who } from './cloud.ts'
import { createDirect } from './providers/direct.ts'
import { createLifeProvider } from './providers/life.ts'
import type { Person, Provider } from './providers/provider.ts'
import type { Ranked, Store } from './store.ts'

/**
 * The game's server: a function from a web Request to a web Response, so it runs on any host. The
 * game itself runs on people's devices. This signs them in, hands out the base data, keeps copies
 * of their saves, and checks their scores. A session is a sealed note that the page carries.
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

/** Who signed them in, and what it gave us to act for them, if anything */
type Session = {
  provider: string
  platform: Platform
  grant?: string | undefined
  player: Person
}

/**
 * `games` is what the cloud has of theirs. `copy` is the first of them, for pages from before there
 * could be more than one.
 */
export type SignedIn = {
  session: string
  player: Person
  now: number
  build: string
  games: CloudGame[]
  copy?: CloudGame | undefined
  /** To sign in with next time, if the provider gives one */
  key?: string
}
/** One line of the leaderboard. Nobody's told anyone else's id. */
export type Line = Omit<Ranked, 'player'> & { isYou: boolean }
/** `scoreId` is for sharing a score wherever else it went, such as Life */
export type Board = {
  /** What they've chosen to be called on it, or nothing if they haven't yet */
  name: string
  score: number
  top: Line[]
  you?: Line
  scoreId?: string
}

const LONGEST_BODY = 8_000
/** A backup, once it's unpacked */
const LONGEST_BACKUP = 2_000_000
const HOUR = 3_600_000
/** Scores to show at once */
const SHOWN = 20

export type Options = {
  bases: Bases
  store: Store
  fetch?: typeof fetch
  clock?: () => number
}

export function createApp(settings: Settings, options: Options) {
  for (const name of [
    'LIFE_API',
    'LIFE_CLIENT_ID',
    'LIFE_CLIENT_SECRET',
    'SESSION_SECRET',
  ] as const)
    if (!settings[name]) throw new Error(`Set ${name}`)

  const { bases, store, clock = Date.now } = options
  const sealer = createSealer(settings.SESSION_SECRET)
  const cloud = createCloud(store, bases, clock)
  /** Every way in. The page says which one it's using. */
  const providers: Record<string, Provider> = {
    direct: createDirect(sealer),
    life: createLifeProvider(
      {
        api: settings.LIFE_API,
        clientId: settings.LIFE_CLIENT_ID,
        clientSecret: settings.LIFE_CLIENT_SECRET,
        tokenUrl: settings.LIFE_TOKEN_URL || undefined,
        ...(options.fetch ? { fetch: options.fetch } : {}),
      },
      clock,
    ),
  }
  const providerOf = (name: unknown) =>
    typeof name === 'string' && Object.hasOwn(providers, name) ? providers[name] : undefined

  async function sessionOf(request: Request): Promise<Session> {
    const sealed = request.headers.get('authorization')?.replace(/^Bearer /, '') ?? ''
    const session = await sealer.open<Session>('session', sealed, clock())
    if (!session?.platform) throw new Refusal(401, 'signed_out')
    return session
  }

  /**
   * Everyone picks their own name for the leaderboard. One from a provider, such as Life, never
   * goes on it, because people didn't choose to show it here.
   */
  const whoIs = ({ player, platform }: Session, game: unknown, name?: unknown): Who => ({
    id: gameOf(player, game),
    platform,
    name: nameFrom(typeof name === 'string' ? name : ''),
  })

  /** Which of their games this is about. Pages from before there were several don't say. */
  function gameOf(player: Person, game: unknown = 1) {
    if (!NUMBERS.some((each) => each === game)) throw new Refusal(400, 'bad_request')
    return saveIdOf(player.id, Number(game))
  }

  const routes: Record<string, (request: Request) => Promise<unknown>> = {
    'POST /api/session': async (request): Promise<SignedIn> => {
      const { provider, platform, ...credentials } = await bodyOf(request)
      const now = clock()
      const through = providerOf(provider)
      if (!through) throw new Refusal(400, 'bad_request')
      const known = await through.signIn(credentials, now)
      const { player, grant, key, expiresAt } = known
      const session: Session = {
        provider: String(provider),
        platform: through.platforms.find((each) => each === platform) ?? through.platforms[0],
        grant,
        player,
      }
      const games = await cloud.games(player.id)
      return {
        session: await sealer.seal('session', session, expiresAt),
        ...(key ? { key } : {}),
        player,
        games,
        copy: games.find(({ game }) => game === 1),
        now,
        build: BUILD,
      }
    },

    /** Keep a copy of their game, and check their new photos for the leaderboard. */
    'POST /api/backup': async (request) => {
      const session = await sessionOf(request)
      const { name, game, base, build, ...body } = await bodyOf(request, LONGEST_BACKUP)
      const done = await cloud.backUp(whoIs(session, game, name), body as unknown as Backup)
      const latest = await bases.latest(FORMAT)
      // The page offers to load again if it's behind
      return { ...done, newer: build !== BUILD || base !== latest?.name }
    },

    'POST /api/restore': async (request) => {
      const session = await sessionOf(request)
      const { before, game } = await bodyOf(request)
      return cloud.restore(whoIs(session, game), typeof before === 'number' ? before : undefined)
    },

    'POST /api/delete': async (request) => {
      const { player } = await sessionOf(request)
      const { sure, game } = await bodyOf(request)
      if (sure !== true) throw new Refusal(400, 'bad_request')
      await cloud.remove(gameOf(player, game))
      return {}
    },

    /** Whether saves can be read. It says nothing about anyone's. */
    'GET /api/health': async () => {
      await store.glance('nobody')
      return { ok: true }
    },

    /**
     * Everyone's scores, wherever they play, with one line for each person: their best game. A provider with a leaderboard of its own gets theirs
     * too, and only ever the one that we've checked. Ours has it first, whatever happens there.
     */
    'POST /api/board': async (request): Promise<Board> => {
      const session = await sessionOf(request)
      const { name, game } = await bodyOf(request)
      const who = whoIs(session, game, name)
      const { name: chosen, score, checked } = await cloud.standingOf(who)
      const { top, you } = await cloud.ranking(who, SHOWN)
      const line = ({ player, ...rest }: Ranked): Line => ({
        ...rest,
        isYou: player === ownerOf(who.id),
      })
      const isBest = score >= (you?.score ?? 0)
      const scoreId = score && isBest ? await shared(session, score, checked.last) : undefined
      return {
        name: chosen,
        score,
        top: top.map(line),
        ...(you ? { you: line(you) } : {}),
        ...(scoreId ? { scoreId } : {}),
      }
    },
  }

  /** Send a score to their provider's own leaderboard, if it has one. */
  async function shared({ provider, grant }: Session, score: number, last: number) {
    const scores = providerOf(provider)?.scores
    if (!scores || !grant) return
    try {
      return (await scores.submit(grant, score, `far-afield-${last}-${score}`)).id
    } catch (error) {
      // They only have to sign in again. Anything else can wait for the next time they look
      if (error instanceof Refusal && error.status === 401) throw error
      console.error(error)
    }
  }

  /** The base data. It's the same for everyone, so Netlify keeps it and seldom has to ask us. */
  async function baseData(url: URL): Promise<Response | undefined> {
    const [, hash] = /^\/api\/base\/(\w+)$/.exec(url.pathname) ?? []
    if (hash) {
      const file = await bases.file(hash)
      if (file === undefined) throw new Refusal(404, 'not_found')
      return new Response(file, { headers: { ...JSON_TYPE, ...keepFor(FOR_EVER, 'immutable') } })
    }
    if (url.pathname !== '/api/base') return
    const release = await bases.latest(Number(url.searchParams.get('format')))
    if (!release) throw new Refusal(404, 'not_found')
    return new Response(JSON.stringify(release satisfies Release), {
      headers: { ...JSON_TYPE, ...keepFor(5 * 60, `stale-while-revalidate=${HOUR / 1000}`, 0) },
    })
  }

  return async function handle(request: Request): Promise<Response> {
    const url = new URL(request.url)
    const route = routes[`${request.method} ${url.pathname}`]
    try {
      if (!route) {
        const file = request.method === 'GET' ? await baseData(url) : undefined
        return file ?? answer(404, { error: 'not_found' })
      }
      return answer(200, await route(request))
    } catch (error) {
      if (error instanceof Refusal) return answer(error.status, { error: error.code })
      console.error(error)
      return answer(500, { error: 'server_error' })
    }
  }
}

const answer = (status: number, body: unknown) =>
  Response.json(body, { status, headers: { 'cache-control': 'no-store' } })

const JSON_TYPE = { 'content-type': 'application/json' }
const FOR_EVER = 365 * 24 * 3600
/** How long a host's own cache can keep an answer, and how long a browser can, in seconds */
const keepFor = (shared: number, how: string, browser = shared) => ({
  'cache-control': `public, max-age=${browser}, ${browser ? how : 'must-revalidate'}`,
  'netlify-cdn-cache-control': `public, durable, max-age=${shared}, ${how}`,
  'netlify-vary': 'query=format',
})

async function bodyOf(request: Request, longest = LONGEST_BODY): Promise<Record<string, unknown>> {
  const text = await textOf(request, longest)
  try {
    const body = JSON.parse(text)
    if (body && typeof body === 'object') return body
  } catch {}
  throw new Refusal(400, 'bad_request')
}

/** What was sent, unpacked if it was packed. It stops reading once it's too long. */
async function textOf({ body, headers }: Request, longest: number): Promise<string> {
  if (!body) return ''
  const packed = headers.get('x-packed') === 'gzip'
  const pieces = packed ? body.pipeThrough(new DecompressionStream('gzip')) : body
  const decoder = new TextDecoder()
  let [text, size] = ['', 0]
  const reader = pieces.getReader()
  for (;;) {
    const { done, value } = await reader.read().catch(() => {
      throw new Refusal(400, 'bad_request')
    })
    if (done) return text + decoder.decode()
    size += value.length
    if (size > longest) {
      void reader.cancel().catch(() => {})
      throw new Refusal(413, 'too_long')
    }
    text += decoder.decode(value, { stream: true })
  }
}
