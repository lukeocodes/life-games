import type { Platform } from '../../play/platform.ts'

/**
 * Wherever someone is playing, and how the game finds out who they are. The server has its own half
 * of each in `src/server/providers`, under the same id.
 */
export type Provider = {
  id: string
  /** Where this is, for the leaderboard to show */
  platform: Platform
  /** Shown while it signs them in */
  signingIn: string
  /** Shown if they turn that down */
  denied?: string
  /** What to send the server to prove who they are */
  signIn(): Promise<object>
  /** Keep what the server gave them to sign in with next time */
  keep?: (key: string, id: string) => void
  /** Who they are without asking anyone, if it knows. Then they can play without a connection */
  whoHere?: () => Promise<{ id: string; displayName: string } | undefined>
  /** Open another site, if the game can't do it alone */
  open?: (url: string) => Promise<unknown>
  /** Only if it has a leaderboard as well as ours */
  scores?: {
    /** What players call the place the scores are kept */
    at: string
    share(scoreId: string): Promise<unknown>
  }
}
