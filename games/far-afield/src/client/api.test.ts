import { describe, expect, it } from 'vitest'
import { createApi } from './api.ts'

type Reply = { status?: number; [name: string]: unknown }
const alone = { id: 'direct', signIn: async () => ({ key: 'k' }) }
/** An api whose server gives these answers in turn, and what it was asked */
function withReplies(...replies: Reply[]) {
  const asked: { name: string; rev?: string }[] = []
  const api = createApi(alone, async (url, init) => {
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

describe('photos that are waiting', () => {
  /** Holds photos as the game does, and gives them up once they've been dealt with */
  function holding(api: ReturnType<typeof createApi>, ...photos: object[]) {
    api.carry({ collect: () => [...photos], sent: (many) => photos.splice(0, many) })
    return photos
  }
  const done = (rev: string) => ({ rev, me: { coins: 1, met: [] } })

  it('go along with whatever is asked next, once', async () => {
    const { api, asked } = withReplies(guest, done('2'), done('3'))
    await api.signIn()
    const photos = holding(api, { at: 1 }, { at: 2 })
    await api.act('find')
    await api.act('find')
    expect(photos).toEqual([])
    expect(asked.map((each) => (each as { photos?: object[] }).photos?.length)).toEqual([
      undefined,
      2,
      undefined,
    ])
  })

  it('arrive before anything done after them, and before the album is read', async () => {
    const { api, asked } = withReplies(guest, done('2'), done('3'), done('4'), { photos: [] })
    await api.signIn()
    const photos = holding(api, { at: 1 })
    await Promise.all([api.act('find'), api.act('go')])
    // The second waited, so it already knew what the first one changed
    expect(asked.map(({ name, rev }) => [name, rev]).slice(1)).toEqual([
      ['find', '1'],
      ['go', '2'],
    ])
    photos.push({ at: 2 })
    await api.call('photos')
    expect(asked.map(({ name }) => name).slice(3)).toEqual(['keep', 'photos'])
  })

  it('are tried again if they may not have arrived, but not if they never will', async () => {
    const { api } = withReplies(
      guest,
      { status: 500, error: 'server_error' },
      { status: 409, error: 'busy' },
      { status: 409, error: 'no_save' },
    )
    await api.signIn()
    const photos = holding(api, { at: 1 })
    await expect(api.act('keep')).rejects.toThrow('server_error')
    await expect(api.act('keep')).rejects.toThrow('busy')
    expect(photos).toHaveLength(1)
    await expect(api.act('keep')).rejects.toThrow('no_save')
    expect(photos).toEqual([])
  })
})
