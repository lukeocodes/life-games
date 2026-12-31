import { createSealer } from '@life-games/life/seal'
import { createLife, LifeError, type Player } from '@life-games/life/server'
import { BUILD } from '../build.ts'
import { type Changes, changesTo } from '../play/changes.ts'
import type { GameData } from '../play/data.ts'
import type { News, Photo } from '../play/save.ts'
import { createPlay, type Me, type Turn } from './play.ts'
import { Refusal } from './refusal.ts'
import type { Store } from './store.ts'

/**
 * The game's server: a function from a web Request to a web Response, so it runs on any
 * host. A session is a sealed note that the page carries. Everything a player has is in the
 * store, and only the rules in `play.ts` can change it.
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

/** A guest has no `accessToken`, so nothing they do can reach Life. */
type Session = { accessToken?: string; player: Player }

/** `me` is null until they've made a character. */
export type SignedIn = { session: string; player: Player; now: number } & Latest
/** Their game, and which version of it this is. The page says which one it has when it asks again. */
type Latest = { me: Me | null; rev: string }
/** For playing without Life. The key is all that brings them back to their save. */
export type Guest = SignedIn & { key: string }
/** What every action answers with, besides its own news */
export type Acted = { me: Me; now: number; build: string; news?: News[] }
/** How that's sent: only what changed, if the page has the version from just before */
export type Sent = Omit<Acted, 'me'> & { rev: string } & (
    | { me: Me }
    | { from: string; changes: Changes }
  )

const LONGEST_BODY = 8_000
const PAGE = 24
const HOUR = 3_600_000
/** How long a guest's key is good for after they last played */
const KEY_LASTS = 2 * 365 * 24 * HOUR

export type Options = {
  data: GameData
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

  const { data, store, clock = Date.now } = options
  const sealer = createSealer(settings.SESSION_SECRET)
  const play = createPlay(data, sealer, settings.SESSION_SECRET)
  const life = createLife({
    api: settings.LIFE_API,
    clientId: settings.LIFE_CLIENT_ID,
    clientSecret: settings.LIFE_CLIENT_SECRET,
    tokenUrl: settings.LIFE_TOKEN_URL || undefined,
    ...(options.fetch ? { fetch: options.fetch } : {}),
  })

  async function sessionOf(request: Request): Promise<Session> {
    const sealed = request.headers.get('authorization')?.replace(/^Bearer /, '') ?? ''
    const session = await sealer.open<Session>('session', sealed, clock())
    if (!session) throw new Refusal(401, 'signed_out')
    return session
  }

  /** Load a save, do one thing to it, and keep it. Nothing is kept if anything goes wrong. */
  async function act(
    player: string,
    action: string,
    run: (turn: Turn) => Promise<object>,
    body: Record<string, unknown>,
  ): Promise<Sent> {
    // If another tab got in first, start again from what it left
    for (let tries = 0; tries < 3; tries++) {
      const kept = await store.load(player)
      if (!kept) throw new Refusal(409, 'no_save')
      const before = JSON.stringify(kept.save)
      const turn: Turn = { player, save: kept.save, body, now: clock(), photos: [] }
      play.ready(turn.save, player, turn.now, action)
      const answer = await run(turn)
      const changed = JSON.stringify(turn.save) !== before
      const rev = changed ? await store.keep(player, turn.save, kept.version) : kept.version
      if (!rev) continue
      if (turn.photos.length) await store.addPhotos(player, turn.photos)
      const me = play.view(turn.save)
      const from = kept.version
      return {
        ...answer,
        now: turn.now,
        build: BUILD,
        rev,
        ...(body.rev === from
          ? { from, changes: changesTo(play.view(JSON.parse(before)), me) }
          : { me }),
      }
    }
    throw new Refusal(409, 'busy')
  }

  /** Their game as the page sees it, or null before they've made a character */
  async function gameOf(player: string): Promise<Latest> {
    const kept = await store.load(player)
    if (!kept) return { me: null, rev: '' }
    const before = JSON.stringify(kept.save)
    play.ready(kept.save, player, clock())
    // What getting it ready changed isn't kept yet, so the page has no version of it to name
    const rev = JSON.stringify(kept.save) === before ? kept.version : ''
    return { me: play.view(kept.save), rev }
  }

  const routes: Record<string, (request: Request) => Promise<unknown>> = {
    'POST /api/session': async (request): Promise<SignedIn> => {
      const { code, codeVerifier } = await bodyOf(request)
      if (typeof code !== 'string' || typeof codeVerifier !== 'string')
        throw new Refusal(400, 'bad_request')
      const token = await life.exchangeCode(code, codeVerifier)
      const player = await life.player(token.accessToken)
      const session: Session = { accessToken: token.accessToken, player }
      const expiresAt = clock() + token.expiresInSeconds * 1000
      return {
        session: await sealer.seal('session', session, expiresAt),
        player,
        ...(await gameOf(player.id)),
        now: clock(),
      }
    },

    /** Play without Life: carry on with a key from last time, or start afresh with a new one. */
    'POST /api/guest': async (request): Promise<Guest> => {
      const { key } = await bodyOf(request)
      const now = clock()
      const known = typeof key === 'string' ? await sealer.open<string>('guest', key, now) : ''
      // Never the shape of an id from Life, so one can't be mistaken for the other
      const id = known || `guest-${crypto.randomUUID()}`
      const player: Player = { id, displayName: 'Guest' } as Player
      const session: Session = { player }
      return {
        session: await sealer.seal('session', session, now + 12 * HOUR),
        key: await sealer.seal('guest', id, now + KEY_LASTS),
        player,
        ...(await gameOf(id)),
        now,
      }
    },

    'POST /api/start': async (request): Promise<Sent> => {
      const { player } = await sessionOf(request)
      const now = clock()
      const save = play.begin(await bodyOf(request), player.id, now)
      const rev = await store.keep(player.id, save)
      if (!rev) throw new Refusal(409, 'have_save')
      return { me: play.view(save), rev, now, build: BUILD }
    },

    'POST /api/delete': async (request) => {
      const { player } = await sessionOf(request)
      if ((await bodyOf(request)).sure !== true) throw new Refusal(400, 'bad_request')
      await store.remove(player.id)
      return {}
    },

    /** Whether saves can be read. It says nothing about anyone's. */
    'GET /api/health': async () => {
      await store.load('nobody')
      return { ok: true }
    },

    /** A page of the album, from the newest back */
    'POST /api/photos': async (request): Promise<{ photos: Photo[]; more: boolean }> => {
      const { player } = await sessionOf(request)
      const { before, only } = await bodyOf(request)
      const kept = await store.load(player.id)
      if (!kept) throw new Refusal(409, 'no_save')
      const most = kept.save.counts.photos
      if (typeof only === 'number')
        return { photos: await store.photos(player.id, [Math.trunc(only)]), more: false }
      const from = typeof before === 'number' ? Math.min(most, Math.trunc(before) - 1) : most
      const waiting = new Set(kept.save.film.shots.map(({ n }) => n))
      const numbers: number[] = []
      let n = from
      for (; n > 0 && numbers.length < PAGE; n--) if (!waiting.has(n)) numbers.push(n)
      return { photos: await store.photos(player.id, numbers), more: n > 0 }
    },

    /** Everyone's scores. It sends ours first, so that the board is never behind. */
    'POST /api/board': async (request) => {
      const { player, accessToken } = await sessionOf(request)
      if (!accessToken) throw new Refusal(403, 'only_on_life')
      const kept = await store.load(player.id)
      const score = kept?.save.score ?? 0
      const saved = score
        ? await life.submitScore(accessToken, score, `far-afield-${kept?.save.began}-${score}`)
        : undefined
      return { board: await life.leaderboard(accessToken, 20), scoreId: saved?.id }
    },
  }
  for (const [name, run] of Object.entries(play.actions))
    routes[`POST /api/${name}`] = async (request) => {
      const { player } = await sessionOf(request)
      return act(player.id, name, run, await bodyOf(request))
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
