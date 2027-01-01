import { createSealer } from '@life-games/life/seal'
import { BUILD } from '../build.ts'
import { type Changes, changesTo } from '../play/changes.ts'
import type { GameData } from '../play/data.ts'
import type { News, Photo, Save } from '../play/save.ts'
import { createPlay, type Me, type Turn } from './play.ts'
import { createDirect } from './providers/direct.ts'
import { createLifeProvider } from './providers/life.ts'
import type { Person, Provider } from './providers/provider.ts'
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

/** Who signed them in, and what it gave us to act for them, if anything */
type Session = { provider: string; grant?: string | undefined; player: Person }

/** `me` is null until they've made a character. */
export type SignedIn = { session: string; player: Person; now: number; key?: string } & Latest
/** Their game, and which version of it this is. The page says which one it has when it asks again. */
type Latest = { me: Me | null; rev: string }
/** What every action answers with, besides its own news */
export type Acted = {
  me: Me
  now: number
  build: string
  news?: News[]
  /** Why the action itself couldn't happen, when the photos that came with it did */
  refused?: string
  /** How many of those photos couldn't be kept */
  missed?: number
}
/** How that's sent: only what changed, if the page has the version from just before */
export type Sent = Omit<Acted, 'me'> & {
  rev: string
} & ({ me: Me } | { from: string; changes: Changes })

const LONGEST_BODY = 8_000
/** With photos in it as well, which bring a note for each animal */
const WITH_PHOTOS = 40_000
/** The most photos to bring at once, and how long ago they can be from */
const MOST_PHOTOS = 12
const LATE = 30 * 60_000
const PAGE = 24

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
    if (!session?.provider) throw new Refusal(401, 'signed_out')
    return session
  }

  /**
   * Take the photos that the page has been holding on to, in order, as if each had come when it was
   * taken. Every rule holds, so one that breaks any is left out, and the rest still count.
   */
  async function catchUp(player: string, save: Save, held: Record<string, unknown>[], now: number) {
    const done = { save, news: [] as News[], photos: [] as Photo[], missed: 0 }
    for (const body of held) {
      const at = typeof body.at === 'number' && Number.isFinite(body.at) ? body.at : now
      const turn: Turn = {
        player,
        save: structuredClone(done.save),
        body,
        now: Math.min(now, Math.max(now - LATE, at)),
        photos: [],
      }
      try {
        const { news } = await play.actions.photo(turn)
        done.save = turn.save
        done.news.push(...news)
        done.photos.push(...turn.photos)
      } catch (error) {
        if (!(error instanceof Refusal)) throw error
        done.missed++
      }
    }
    return done
  }

  /**
   * Load a save, do one thing to it, and keep it. Nothing is kept if anything goes wrong, except
   * photos that came with it.
   */
  async function act(
    player: string,
    action: string,
    run: (turn: Turn) => Promise<object>,
    body: Record<string, unknown>,
  ): Promise<Sent> {
    const held = Array.isArray(body.photos)
      ? body.photos.filter((each) => each && typeof each === 'object').slice(0, MOST_PHOTOS)
      : []
    // If another tab got in first, start again from what it left
    for (let tries = 0; tries < 3; tries++) {
      const kept = await store.load(player)
      if (!kept) throw new Refusal(409, 'no_save')
      const before = JSON.stringify(kept.save)
      const now = clock()
      play.ready(kept.save, player, now, action)
      const early = await catchUp(player, kept.save, held, now)
      let turn: Turn = { player, save: early.save, body, now, photos: [] }
      let answer: { news?: News[]; refused?: string } = {}
      if (held.length) turn.save = structuredClone(early.save)
      try {
        answer = await run(turn)
      } catch (error) {
        if (!held.length || !(error instanceof Refusal)) throw error
        turn = { ...turn, save: early.save, photos: [] }
        answer = { refused: error.code }
      }
      const photos = [...early.photos, ...turn.photos]
      const news = [...early.news, ...(answer.news ?? [])]
      const changed = JSON.stringify(turn.save) !== before
      const rev = changed ? await store.keep(player, turn.save, kept.version) : kept.version
      if (!rev) continue
      if (photos.length) await store.addPhotos(player, photos)
      const me = play.view(turn.save)
      const from = kept.version
      return {
        ...answer,
        ...(news.length || answer.news ? { news } : {}),
        ...(early.missed ? { missed: early.missed } : {}),
        now,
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

  async function signIn(name: unknown, credentials: Record<string, unknown>): Promise<SignedIn> {
    const provider = providerOf(name)
    if (!provider) throw new Refusal(400, 'bad_request')
    const { player, grant, key, expiresAt } = await provider.signIn(credentials, clock())
    const session: Session = { provider: String(name), grant, player }
    return {
      session: await sealer.seal('session', session, expiresAt),
      player,
      ...(key ? { key } : {}),
      ...(await gameOf(player.id)),
      now: clock(),
    }
  }

  const routes: Record<string, (request: Request) => Promise<unknown>> = {
    'POST /api/session': async (request) => {
      // Pages from before there were providers don't say, and only Life signed in here
      const { provider = 'life', ...credentials } = await bodyOf(request)
      return signIn(provider, credentials)
    },

    /** How those pages sign in without Life */
    'POST /api/guest': async (request) => signIn('direct', await bodyOf(request)),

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
      const { player, provider, grant } = await sessionOf(request)
      const scores = providerOf(provider)?.scores
      if (!scores || !grant) throw new Refusal(403, 'no_board')
      const kept = await store.load(player.id)
      const score = kept?.save.score ?? 0
      const saved = score
        ? await scores.submit(grant, score, `far-afield-${kept?.save.began}-${score}`)
        : undefined
      return { board: await scores.board(grant), scoreId: saved?.id }
    },
  }
  for (const [name, run] of Object.entries(play.actions))
    routes[`POST /api/${name}`] = async (request) => {
      const { player } = await sessionOf(request)
      return act(player.id, name, run, await bodyOf(request, WITH_PHOTOS))
    }

  return async function handle(request: Request): Promise<Response> {
    const route = routes[`${request.method} ${new URL(request.url).pathname}`]
    if (!route) return answer(404, { error: 'not_found' })
    try {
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

async function bodyOf(request: Request, longest = LONGEST_BODY): Promise<Record<string, unknown>> {
  const text = await request.text()
  if (text.length > longest) throw new Refusal(413, 'too_long')
  try {
    const body = JSON.parse(text)
    if (body && typeof body === 'object') return body
  } catch {}
  throw new Refusal(400, 'bad_request')
}
