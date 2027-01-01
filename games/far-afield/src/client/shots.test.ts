// @vitest-environment node
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { guideTo, landAt, type Where, whereIs } from '../play/data.ts'
import { boxAt, membersOf } from '../play/meet.ts'
import { type Spot, spotsOn } from '../play/spots.ts'
import { gameData, readSeeds } from '../seeds/read.ts'
import { createApp } from '../server/app.ts'
import { createMemoryStore } from '../server/store.ts'
import { momentAt } from '../world/clock.ts'
import { createApi } from './api.ts'
import type { Context } from './context.ts'
import { createDirect } from './providers/direct.ts'
import { Shots } from './shots.ts'

const data = gameData(readSeeds())
const guide = guideTo(data)
const MAP = 'GB-ENG-07'
const where = whereIs(guide, MAP) as Where
const land = landAt(guide, where)
const hidden = { now: () => {} }

beforeEach(() => {
  vi.useFakeTimers({ now: Date.UTC(2026, 5, 1, 12) })
  vi.stubGlobal('window', globalThis)
  vi.stubGlobal('document', {
    visibilityState: 'hidden',
    addEventListener: (_: string, run: () => void) => {
      hidden.now = run
    },
  })
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

/** The page's side of the game, with a real server to talk to */
async function playing() {
  const settings = {
    LIFE_API: 'https://api.life.test',
    LIFE_CLIENT_ID: 'x',
    LIFE_CLIENT_SECRET: 'x',
    SESSION_SECRET: 'a secret that is at least 32 characters',
  }
  const app = createApp(settings, { data, store: createMemoryStore() })
  const asked: string[] = []
  const api = createApi(createDirect(), async (url, init) => {
    asked.push(String(url).slice(5))
    return app(new Request(`https://game.test${url}`, init))
  })
  const { player } = await api.signIn()
  const context = { api, guide, now: () => Date.now() } as unknown as Context
  const shots = new Shots(context)
  api.carry(shots)
  // As main.ts does it
  context.act = async (name, body) => {
    const answer = await api.act(name, body)
    context.me = shots.on(answer.me)
    return answer as never
  }
  await context.act('start' as never, { town: 'GB-ENG-T1', looks: {} })
  await context.act('go', { by: 'walk', to: MAP })
  const spot = spotsOn(where, land)[0] as Spot
  vi.advanceTimersByTime(60_000)
  const found = await context.act('find', { spot: spot.i, x: spot.x - 60, y: spot.y })
  const animal = guide.animals.get(found?.animal ?? '')
  if (!found || !animal) throw new Error('Nothing there')
  const [member] = membersOf(animal, spot, found.seed, land)
  if (!member) throw new Error('Nobody there')
  const [left, top, right, bottom] = boxAt(member, animal.colours)
  const take = (mm: number) => {
    vi.advanceTimersByTime(1000)
    const aim = {
      x: spot.x - 60,
      y: spot.y,
      cx: (left + right) / 2,
      cy: (top + bottom) / 2,
      away: 60,
      mm,
      portrait: false,
    }
    const minutes = guide.world.minutesPerGameDay
    const moment = momentAt(Date.now(), context.me.waited, minutes, where.at)
    const subject = { animal, spot, seed: found.seed, note: found.note }
    return shots.take({ aim, found: [subject] }, { where, land, moment })
  }
  asked.length = 0
  return { api, context, asked, take, player, animal }
}

it('sends a new species at once, holds a better photo of it, and never counts it twice', async () => {
  const { context, asked, take, animal, api } = await playing()
  const first = await take(28)
  expect(first).toMatchObject({ isNew: [animal.id] })
  expect(asked).toEqual(['photo'])

  const better = await take(50)
  expect(better).toMatchObject({ again: 'better', isNew: [] })
  expect(asked).toEqual(['photo'])
  expect(context.me.counts.photos).toBe(2)
  // The same again is known without asking, even while the last one's waiting
  expect(await take(50)).toMatchObject({ photo: null, again: 'same' })
  expect(asked).toEqual(['photo'])

  const shown = context.me
  const answer = await context.act('signs')
  expect(asked).toEqual(['photo', 'signs'])
  expect(answer?.missed).toBeUndefined()
  // What the page showed is what the server says
  expect({ ...context.me, spot: 0, quest: 0 }).toEqual({ ...shown, spot: 0, quest: 0 })
  expect(context.me.best[animal.id]?.times).toBe(1)
  expect(context.me.unsold).toHaveLength(1)
  const { photos } = await api.call<{ photos: { n: number }[] }>('photos')
  expect(photos.map(({ n }) => n)).toEqual([2, 1])
})

it('sends them by themselves after a while, when the page is hidden, and before the album', async () => {
  for (const [then, sent] of [
    [async () => vi.advanceTimersByTimeAsync(46_000), ['photo', 'keep']],
    [async () => hidden.now(), ['photo', 'keep']],
    [async (api) => api.call('photos'), ['photo', 'keep', 'photos']],
  ] as [(api: ReturnType<typeof createApi>) => Promise<unknown>, string[]][]) {
    const { api, asked, take, context } = await playing()
    await take(28)
    expect(await take(50)).toMatchObject({ again: 'better' })
    expect(asked).toEqual(['photo'])
    await then(api)
    await vi.advanceTimersByTimeAsync(10)
    expect(asked).toEqual(sent)
    // They only go once
    await context.act('signs')
    expect(context.me.counts.photos).toBe(2)
  }
})
