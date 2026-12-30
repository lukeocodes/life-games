import { pretendLife } from '@life-games/dev/pretend-life'
import { challengeFor } from '@life-games/life/frame'
import { beforeEach, expect, it } from 'vitest'
import { createApp } from './app'

const SETTINGS = {
  LIFE_API: 'https://api.life.test',
  LIFE_CLIENT_ID: 'far-afield',
  LIFE_CLIENT_SECRET: 'shh: %40',
  SESSION_SECRET: 'a secret that is at least 32 characters',
}
const VERIFIER = 'a-verifier-that-is-long-enough-for-the-standard'

const newLife = () =>
  pretendLife({
    slug: 'far-afield',
    name: 'Far Afield',
    url: 'https://far-afield.test',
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

const signIn = (body: string) =>
  app(new Request('https://far-afield.test/api/session', { method: 'POST', body }))

it('signs a player in with Life, and keeps their token sealed', async () => {
  const allowed = await life.handle(
    new Request('https://life.test/pretend/authorize', {
      method: 'POST',
      body: JSON.stringify({
        scope: 'player:read',
        codeChallenge: await challengeFor(VERIFIER),
        codeChallengeMethod: 'S256',
        allowed: true,
      }),
    }),
  )
  const { code } = await allowed.json()
  const response = await signIn(JSON.stringify({ code, codeVerifier: VERIFIER }))
  expect(response.status).toBe(200)
  const body = await response.json()
  expect(body.player.displayName).toBeTruthy()
  expect(Object.keys(body)).toEqual(['session', 'player'])
  expect(body.session).not.toContain(SETTINGS.LIFE_CLIENT_SECRET)

  // A code only works once
  const again = await signIn(JSON.stringify({ code, codeVerifier: VERIFIER }))
  expect(again.status).toBe(401)
})

it('turns away anything else', async () => {
  expect((await signIn('not json')).status).toBe(400)
  expect((await signIn('{"code":1}')).status).toBe(400)
  expect((await signIn('x'.repeat(5_000))).status).toBe(413)
  const wrong = JSON.stringify({ code: 'made-up', codeVerifier: VERIFIER })
  expect((await signIn(wrong)).status).toBe(401)
  expect((await app(new Request('https://far-afield.test/api/maps/FR'))).status).toBe(404)
})
