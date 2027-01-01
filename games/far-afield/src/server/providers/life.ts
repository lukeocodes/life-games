import { createLife, LifeError, type LifeSettings } from '@life-games/life/server'
import { Refusal } from '../refusal.ts'
import type { Provider } from './provider.ts'

/** Playing in Life's frame, as whoever they are on Life */
export function createLifeProvider(settings: LifeSettings, clock: () => number): Provider {
  const life = createLife(settings)
  return {
    async signIn({ code, codeVerifier }) {
      if (typeof code !== 'string' || typeof codeVerifier !== 'string')
        throw new Refusal(400, 'bad_request')
      const token = await asking(life.exchangeCode(code, codeVerifier))
      return {
        player: await asking(life.player(token.accessToken)),
        grant: token.accessToken,
        expiresAt: clock() + token.expiresInSeconds * 1000,
      }
    },
    scores: {
      submit: (grant, score, playthrough) => asking(life.submitScore(grant, score, playthrough)),
      board: (grant) => asking(life.leaderboard(grant, 20)),
    },
  }
}

/** Put Life's own problems in the game's words. */
async function asking<T>(answer: Promise<T>): Promise<T> {
  try {
    return await answer
  } catch (error) {
    if (!(error instanceof LifeError)) throw error
    // A code or token Life no longer takes: the page asks Life for a new one
    if ((error.status === 401 && error.code !== 'invalid_client') || error.code === 'invalid_grant')
      throw new Refusal(401, 'signed_out')
    if (error.status === 429) throw new Refusal(429, 'rate_limited')
    console.error(error.message)
    throw new Refusal(502, 'life_unavailable')
  }
}
