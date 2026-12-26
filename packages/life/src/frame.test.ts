import { expect, it } from 'vitest'
import { challengeFor, connectToLife, isFramed } from './frame'

const LIFE = 'https://life.test'

/** A page in a frame, and Life around it. `answer` is what Life posts back. */
function frame(answer: (message: Record<string, unknown>) => Partial<MessageEvent>[]) {
  const events = new EventTarget()
  const asked: { message: Record<string, unknown>; to: string }[] = []
  const parent = {
    postMessage(message: Record<string, unknown>, to: string) {
      asked.push({ message, to })
      for (const event of answer(message))
        queueMicrotask(() =>
          events.dispatchEvent(
            Object.assign(new Event('message'), { origin: LIFE, source: parent, ...event }),
          ),
        )
    },
  }
  const page = Object.assign(events, { parent }) as unknown as Window
  return { page, asked, life: connectToLife(LIFE, page) }
}

const result = (message: Record<string, unknown>, rest: object) => ({
  data: { life: 1, id: message.id, type: 'result', ...rest },
})

it('asks Life alone for a code, with a challenge that matches the verifier', async () => {
  const { life, asked } = frame((m) => [
    result(m, { ok: true, data: { code: 'abc', state: m.state } }),
  ])
  const { code, codeVerifier } = await life.authorize('player:read')
  expect(code).toBe('abc')
  expect(asked[0]?.to).toBe(LIFE)
  expect(asked[0]?.message).toMatchObject({
    type: 'authorize',
    scope: 'player:read',
    codeChallenge: await challengeFor(codeVerifier),
    codeChallengeMethod: 'S256',
  })
})

it('makes the challenge the way RFC 7636 does in its example', async () => {
  expect(await challengeFor('dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk')).toBe(
    'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM',
  )
})

it('ignores answers from anyone but the page around it', async () => {
  const { life } = frame((m) => {
    const fake = result(m, { ok: true, data: { outcome: 'posted' } })
    return [
      { ...fake, origin: 'https://evil.test' },
      { ...fake, source: null },
      result({ id: 'another' }, { ok: true, data: { outcome: 'posted' } }),
      result(m, { ok: true, data: { outcome: 'cancelled' } }),
    ]
  })
  expect(await life.share('score')).toBe('cancelled')
})

it('asks Life to open another site', async () => {
  const url = 'https://pay.test/checkout'
  const { life, asked } = frame((m) => [result(m, { ok: true, data: { outcome: 'opened' } })])
  expect(await life.open(url)).toBe('opened')
  expect(asked[0]?.message).toMatchObject({ type: 'open', url })
})

it('refuses a code with someone else’s state', async () => {
  const { life } = frame((m) => [result(m, { ok: true, data: { code: 'abc', state: 'other' } })])
  await expect(life.authorize('player:read')).rejects.toMatchObject({ code: 'invalid_response' })
})

it('passes on Life’s own error', async () => {
  const { life } = frame((m) => [result(m, { ok: false, error: 'access_denied' })])
  await expect(life.authorize('player:read')).rejects.toMatchObject({ code: 'access_denied' })
})

it('knows whether it is in a frame', () => {
  expect(isFramed(frame(() => []).page)).toBe(true)
  const top = {} as { parent: unknown }
  top.parent = top
  expect(isFramed(top as Window)).toBe(false)
})
