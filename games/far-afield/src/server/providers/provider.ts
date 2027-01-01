import type { Player } from '@life-games/life/server'
import type { Platform } from '../../play/platform.ts'

/** Who's playing. A name is empty if the page should ask for one. */
export type Person = Pick<Player, 'id' | 'displayName'>

/** What a provider knows about someone once they've signed in */
export type Known = {
  /**
   * Their save belongs to this id. Life's ids are as Life gives them, and someone playing on their
   * own has `guest-`. Any other provider must put its own name in front, so that two can never
   * give the same one.
   */
  player: Person
  /** What the provider needs to act for them later. The page can carry it, but not read it. */
  grant?: string
  /** For the page to keep, and sign in with next time */
  key?: string
  /** When they have to sign in again */
  expiresAt: number
}

/** A way for the server to find out who's playing. The page has its own half in `src/client`. */
export type Provider = {
  /**
   * Where people play through it, the usual place first. If there's more than one the page says
   * which, so that's only a label.
   */
  platforms: [Platform, ...Platform[]]
  /** Check what the page sent. Throws a `Refusal` if it proves nothing. */
  signIn(credentials: Record<string, unknown>, now: number): Promise<Known>
  /** Only if the provider has a leaderboard of its own. Scores go there as well as on ours */
  scores?: {
    /** Send a score. The same `playthrough` twice only counts once. */
    submit(grant: string, score: number, playthrough: string): Promise<{ id: string }>
  }
}
