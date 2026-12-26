/** The run being played: its state, and the list of actions the server will play again. */
import { type Action, act, type Event, newRun, type Run, replay } from '../game/rules.ts'
import type { MapId } from './maps.ts'

export type Place = { map: MapId; x: number; y: number }
/** What the server gave us to play with. `note` is sealed: we only hand it back. */
export type Ticket = { note: string; seed: string }
type Saved = { playerId: string; ticket: Ticket; actions: Action[]; place: Place }

const KEY = 'endless-scroll:run'

export class Play {
  run: Run
  place: Place

  private constructor(
    readonly playerId: string,
    readonly ticket: Ticket,
    readonly actions: Action[],
    run: Run,
    place: Place,
  ) {
    this.run = run
    this.place = place
  }

  static begin(playerId: string, ticket: Ticket, place: Place): Play {
    const play = new Play(playerId, ticket, [], newRun(ticket.seed), place)
    play.save()
    return play
  }

  /** The run this browser was in the middle of, if it's this player's. */
  static load(playerId: string): Play | undefined {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Saved | null
      if (saved?.playerId !== playerId) return undefined
      const run = replay(saved.ticket.seed, saved.actions)
      return run && new Play(playerId, saved.ticket, saved.actions, run, saved.place)
    } catch {
      return undefined
    }
  }

  static forget(): void {
    try {
      localStorage.removeItem(KEY)
    } catch {}
  }

  do(action: Action): Event[] {
    const { run, events } = act(this.run, action)
    this.run = run
    this.actions.push(action)
    this.save()
    return events
  }

  // A browser may refuse a frame any storage. The game works without it.
  save(): void {
    const { playerId, ticket, actions, place } = this
    try {
      localStorage.setItem(
        KEY,
        JSON.stringify({ playerId, ticket, actions, place } satisfies Saved),
      )
    } catch {}
  }
}
