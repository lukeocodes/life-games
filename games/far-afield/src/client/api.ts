import type { LifeFrame } from '@life-games/life/frame'
import { withChanges } from '../play/changes.ts'
import type { Acted, Guest, Sent, SignedIn } from '../server/app.ts'
import type { Me, Playing } from '../server/play.ts'
import { keep } from './settings.ts'

const SCOPE = 'player:read scores:write'

export class ApiError extends Error {
  readonly code: string
  constructor(code: string) {
    super(code)
    this.code = code
  }
}

type Actions = Playing['actions']
export type Action = keyof Actions
/** What the server says back after each action */
export type Answer<Name extends Action> = Awaited<ReturnType<Actions[Name]>> & Acted

export type Api = ReturnType<typeof createApi>

/** Where a guest's key is kept. It's the only way back to their game. */
const KEY = 'far-afield-guest'
export const guestKey = {
  get: () => keep.get(KEY),
  set: (key: string) => keep.set(KEY, key),
  forget: () => keep.remove(KEY),
}

/**
 * Our own server, with a session that lives only as long as this page. Without Life, people play
 * as guests.
 */
export function createApi(
  life: LifeFrame | undefined,
  send: typeof fetch = (...args) => fetch(...args),
) {
  let session = ''
  /** Their game as the server last told it, and which version that was */
  let known: Me | null = null
  let rev = ''

  async function once<T>(name: string, body: unknown): Promise<T> {
    let response: Response
    try {
      response = await send(`/api/${name}`, {
        method: 'POST',
        headers: { authorization: `Bearer ${session}`, 'content-type': 'application/json' },
        body: JSON.stringify(body ?? {}),
      })
    } catch {
      throw new ApiError('offline')
    }
    const answer = await response.json().catch(() => ({}))
    if (!response.ok) throw new ApiError(String(answer.error ?? 'server_error'))
    return answer as T
  }

  async function signIn(): Promise<SignedIn> {
    let signedIn: SignedIn
    if (life) signedIn = await once<SignedIn>('session', await life.authorize(SCOPE))
    else {
      const guest = await once<Guest>('guest', { key: guestKey.get() })
      guestKey.set(guest.key)
      signedIn = guest
    }
    session = signedIn.session
    known = signedIn.me
    rev = signedIn.rev
    return signedIn
  }

  /** A session ends after a few hours, so sign in again and carry on. */
  async function call<T>(name: string, body?: unknown): Promise<T> {
    return again(() => once<T>(name, body))
  }

  async function again<T>(ask: () => Promise<T>): Promise<T> {
    try {
      return await ask()
    } catch (error) {
      if (!(error instanceof ApiError) || error.code !== 'signed_out') throw error
      await signIn()
      return ask()
    }
  }

  /** Do something in the game. Only what changed comes back, so put it together with the rest. */
  async function act(name: string, body?: object): Promise<Acted> {
    try {
      const sent = await again(() => once<Sent>(name, { ...body, rev }))
      if ('me' in sent) {
        known = sent.me
        rev = sent.rev
      } else if (known && sent.from === rev) {
        known = withChanges(known, sent.changes)
        rev = sent.rev
      }
      // Otherwise a later answer got here first, with these changes already in it
      if (!known) throw new ApiError('server_error')
      return { ...sent, me: { ...known } }
    } catch (error) {
      // Something may be shown that never happened, so ask for all of it next time
      rev = ''
      throw error
    }
  }

  return { signIn, call, act }
}

/** What went wrong, in words */
export const PROBLEMS: Record<string, string> = {
  offline: 'You seem to be offline. Try again in a moment.',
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
  got_away: 'It got away.',
  only_on_life: 'That’s only there when you play on Life.',
  new_list: 'The picture desk has just put up a new list, so the prices have changed.',
  too_soon: 'Give it a second.',
  life_unavailable: 'Life isn’t answering. Try again in a minute.',
  no_answer: 'Couldn’t look that up just now. Try again in a minute.',
  nothing_known: 'There’s nothing to read about this yet.',
  rate_limited: 'That was a lot at once. Try again in a minute.',
}
export const problemOf = (error: unknown) =>
  (error instanceof ApiError && PROBLEMS[error.code]) || 'Something went wrong. Try again.'
