import { Refusal } from '../play/refusal.ts'
import type { SignedIn } from '../server/app.ts'
import type { Provider } from './providers/provider.ts'

/** Something our server wouldn't do, or that never reached it */
export class ApiError extends Refusal {
  constructor(code: string) {
    super(0, code)
  }
}

export type Api = ReturnType<typeof createApi>

/** Everything that it can be asked. The game itself never asks it for anything else */
export type Asked = 'session' | 'backup' | 'restore' | 'delete' | 'board'

/** The most that a browser will still send once its page has closed */
const LAST_WORDS = 60_000
/** A bad connection can say nothing at all, and nobody has to sign in to play what's here */
const PATIENCE = 10_000

/**
 * Our own server, with a session that lives only as long as this page. The provider says who's
 * playing. The game doesn't need it: it's for copies of games, and for leaderboards.
 */
export function createApi(
  provider: Pick<Provider, 'id' | 'platform' | 'signIn' | 'keep'>,
  send: typeof fetch = (...args) => fetch(...args),
) {
  let session = ''

  async function once<T>(name: Asked, text: string, packed?: Blob): Promise<T> {
    let response: Response
    const body = packed ?? text
    try {
      response = await send(`/api/${name}`, {
        method: 'POST',
        signal: name === 'session' ? AbortSignal.timeout(PATIENCE) : null,
        // So that a last backup still arrives if the page is closing
        keepalive: name === 'backup' && (packed?.size ?? text.length) < LAST_WORDS,
        headers: {
          authorization: `Bearer ${session}`,
          'content-type': packed ? 'application/octet-stream' : 'application/json',
          ...(packed ? { 'x-packed': 'gzip' } : {}),
        },
        body,
      })
    } catch {
      throw new ApiError('offline')
    }
    const answer = await response.json().catch(() => ({}))
    if (!response.ok) throw new ApiError(String(answer.error ?? 'server_error'))
    return answer as T
  }

  async function signIn(): Promise<SignedIn> {
    const credentials = {
      ...(await provider.signIn()),
      provider: provider.id,
      platform: provider.platform,
    }
    const signedIn = await once<SignedIn>('session', JSON.stringify(credentials))
    if (signedIn.key) provider.keep?.(signedIn.key, signedIn.player.id)
    session = signedIn.session
    return signedIn
  }

  /** Ask for something. A session ends after a few hours, so sign in again and carry on. */
  async function call<T>(name: Asked, body: unknown = {}): Promise<T> {
    const text = JSON.stringify(body)
    const packed = name === 'backup' ? await squeezed(text) : undefined
    if (!session) await signIn()
    try {
      return await once<T>(name, text, packed)
    } catch (error) {
      if (!(error instanceof ApiError) || error.code !== 'signed_out') throw error
      await signIn()
      return once<T>(name, text, packed)
    }
  }

  return { signIn, call }
}

/** Some text in a lot less room, if this browser can */
async function squeezed(text: string): Promise<Blob | undefined> {
  if (typeof CompressionStream === 'undefined') return
  const pieces = new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'))
  return new Response(pieces).blob()
}

/** What went wrong, in words */
export const PROBLEMS: Record<string, string> = {
  offline: 'You seem to be offline. Try again in a moment.',
  no_save: 'There’s no game for that key.',
  bad_key: 'That isn’t a save key. It has 20 letters and numbers.',
  too_many_games: 'You have as many games as there’s room for. Delete one from its settings first.',
  newer_copy: 'You’ve played on another device since. Load the game again to choose which to keep.',
  busy: 'That clashed with another tab. Try again.',
  not_enough: 'You don’t have enough coins for that yet.',
  needs_passport: 'You need a passport to fly there. The passport office sells them.',
  needs_binoculars: 'You need binoculars to find small birds. The outdoor shop sells them.',
  needs_rod: 'You need a rod. The outdoor shop sells them.',
  no_film: 'You’re out of film. The camera shop sells rolls.',
  roll_finished: 'That roll is finished. Develop it at a picture desk first.',
  not_explored: 'The bus only goes to maps you’ve walked to before, or next to this one.',
  no_way: 'There’s no way there from here.',
  too_late: 'You’ve left the shop, so it can’t go back now.',
  have_it: 'You already have that.',
  nothing_there: 'Whatever it was has gone.',
  no_fish: 'The fish have moved on. Look for rings somewhere else.',
  got_away: 'It got away.',
  new_list: 'The picture desk has just put up a new list, so the prices have changed.',
  too_soon: 'Give it a second.',
  life_unavailable: 'Life isn’t answering. Try again in a minute.',
  no_answer: 'Couldn’t look that up just now. Try again in a minute.',
  nothing_known: 'There’s nothing to read about this yet.',
  rate_limited: 'That was a lot at once. Try again in a minute.',
}
export const problemOf = (error: unknown) =>
  (error instanceof Refusal && PROBLEMS[error.code]) || 'Something went wrong. Try again.'
