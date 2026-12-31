import { expect, it } from 'vitest'
import { createApi } from './api.ts'

type Reply = { status?: number; [name: string]: unknown }
/** An api whose server gives these answers in turn, and what it was asked */
function withReplies(...replies: Reply[]) {
  const asked: { name: string; rev?: string }[] = []
  const api = createApi(undefined, async (url, init) => {
    asked.push({ name: String(url).slice(5), ...JSON.parse(String(init?.body)) })
    const { status = 200, ...reply } = replies.shift() ?? {}
    return Response.json(reply, { status })
  })
  return { api, asked }
}
const guest = { session: 's', key: 'k', now: 0, rev: '1', me: { coins: 1, met: ['fox'] } }

it('puts the changes together with what it has, and asks for all of it after a problem', async () => {
  const { api, asked } = withReplies(
    guest,
    { from: '1', rev: '2', changes: { met: { add: ['owl'] } } },
    { status: 400, error: 'too_far' },
    { rev: '3', me: { coins: 9, met: [] } },
    { from: '3', rev: '4', changes: { coins: { is: 8 } } },
  )
  await api.signIn()
  const { me } = await api.act('find')
  expect(me).toEqual({ coins: 1, met: ['fox', 'owl'] })
  me.coins = 500
  await expect(api.act('find')).rejects.toThrow('too_far')
  expect((await api.act('find')).me).toEqual({ coins: 9, met: [] })
  expect((await api.act('find')).me).toEqual({ coins: 8, met: [] })
  expect(asked.map(({ rev }) => rev)).toEqual([undefined, '1', '2', '', '3'])
})

it('takes no notice of changes that arrive after a later answer', async () => {
  const { api } = withReplies(
    guest,
    { rev: '3', me: { coins: 3, met: [] } },
    { from: '1', rev: '2', changes: { coins: { is: 2 } } },
    { from: '3', rev: '4', changes: { coins: { is: 4 } } },
  )
  await api.signIn()
  await api.act('photo')
  expect((await api.act('find')).me.coins).toBe(3)
  expect((await api.act('find')).me.coins).toBe(4)
})

it('signs in again when the session ends, and carries on from there', async () => {
  const { api, asked } = withReplies(
    guest,
    { status: 401, error: 'signed_out' },
    { ...guest, rev: '7' },
    { from: '7', rev: '8', changes: { coins: { is: 2 } } },
  )
  await api.signIn()
  expect((await api.act('wait')).me.coins).toBe(2)
  expect(asked.at(-1)?.rev).toBe('7')
})
