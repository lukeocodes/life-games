// @vitest-environment node
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { idOf, makeKey } from '../../play/key.ts'
import type { Api } from '../api.ts'
import { profile } from '../profile.ts'
import { createDirect, moveTo } from './direct.ts'
import type { Games } from './provider.ts'

let kept: Map<string, string>
beforeEach(() => {
  kept = new Map()
  vi.stubGlobal('localStorage', {
    getItem: (name: string) => kept.get(name) ?? null,
    setItem: (name: string, value: string) => kept.set(name, value),
    removeItem: (name: string) => kept.delete(name),
  })
  vi.stubGlobal('location', { reload: vi.fn() })
  profile.forget()
})
afterEach(() => vi.unstubAllGlobals())

/** A page that's just loaded */
function load() {
  profile.use('')
  const direct = createDirect()
  return { direct, games: direct.games as Games }
}
async function begin({ direct, games }: ReturnType<typeof load>, name: string) {
  profile.name = name
  const { id = '' } = (await direct.whoHere?.()) ?? {}
  await games.begun()
  return { id, key: games.key() }
}
const names = async ({ games }: ReturnType<typeof load>) =>
  (await games.list()).map(({ name }) => name).sort()

it('keeps the key to every game, and opens the last one played', async () => {
  const sam = await begin(load(), 'Sam')
  const page = load()
  page.games.fresh()
  // Until there's a game behind it, the one before is still the one to open
  await page.direct.signIn()
  page.direct.keep?.(page.games.key(), await idOf(page.games.key()))
  expect(load().games.key()).toBe(sam.key)
  const robin = await begin(page, 'Robin')
  expect(robin.id).not.toBe(sam.id)
  expect(load().games.key()).toBe(robin.key)
  expect(profile.name).toBe('Robin')
  expect(await names(load())).toEqual(['Robin', 'Sam'])

  const back = load()
  back.games.use(sam.id)
  expect(back.games.key()).toBe(sam.key)
  expect(profile.name).toBe('Sam')
  profile.name = 'Sam Fox'
  await back.games.begun()
  expect(await names(load())).toEqual(['Robin', 'Sam Fox'])
})

it('remembers a new name for the game it was given to, whatever another tab has open', async () => {
  const sam = await begin(load(), 'Sam')
  const page = load()
  page.games.fresh()
  await begin(page, 'Robin')
  const other = load()
  other.games.use(sam.id)
  await other.games.begun()
  profile.name = 'Samuel'
  expect(await names(load())).toEqual(['Robin', 'Samuel'])
})

it('knows about a game from when there was only one', async () => {
  const key = makeKey()
  kept.set('far-afield-guest', key)
  kept.set('far-afield-profile', '{"name":"Ash"}')
  const direct = createDirect()
  const games = direct.games as Games
  expect(await games.list()).toEqual([{ id: await idOf(key), name: 'Ash', isNew: true }])
  // They start another without ever having opened the first since
  games.fresh()
  await begin({ direct, games }, 'Robin')
  const page = load()
  expect(await names(page)).toEqual(['Ash', 'Robin'])
  page.games.use(await idOf(key))
  expect(page.games.key()).toBe(key)
})

it('adds a game from another device to the ones here, and lets go of one that’s deleted', async () => {
  const sam = await begin(load(), 'Sam')
  const key = makeKey()
  const id = await idOf(key)
  const call = vi.fn(async () => ({ copy: {}, key, player: { id } }))
  await moveTo({ call } as never as Api, key)
  expect(location.reload).toHaveBeenCalled()
  const page = load()
  expect(page.games.key()).toBe(key)
  expect(await names(page)).toEqual(['', 'Sam'])
  await page.direct.whoHere?.()
  page.games.forget()
  const next = load()
  expect(next.games.key()).toBe(sam.key)
  expect(await names(next)).toEqual(['Sam'])
})

/** An iPhone, in its browser or opened from the Home Screen. Its cookies are all that the two share */
function iPhone(cookies: Map<string, string>, standalone: boolean) {
  const page = {}
  vi.stubGlobal('window', Object.assign(page, { parent: page }))
  vi.stubGlobal('navigator', { userAgent: 'Mozilla/5.0 (iPhone)', standalone })
  vi.stubGlobal('document', {
    get cookie() {
      return [...cookies].map(([name, value]) => `${name}=${value}`).join('; ')
    },
    set cookie(text: string) {
      const [, name = '', value = '', age] = /^([^=]+)=([^;]*); Max-Age=(\d+)/.exec(text) ?? []
      if (Number(age)) cookies.set(name, value)
      else cookies.delete(name)
    },
  })
}

it('brings every game along when it’s added to the Home Screen, but only once', async () => {
  const cookies = new Map<string, string>()
  iPhone(cookies, false)
  const sam = await begin(load(), 'Sam')
  const page = load()
  page.games.fresh()
  await begin(page, 'Zoë; fox')
  const back = load()
  back.games.use(sam.id)
  await back.games.begun()

  kept.clear()
  iPhone(cookies, true)
  const added = load()
  expect(added.games.key()).toBe(sam.key)
  expect(await names(added)).toEqual(['Sam', 'Zoë; fox'])
  expect(cookies.size).toBe(0)

  // Deleted there, so it stays deleted
  await added.direct.whoHere?.()
  added.games.forget()
  expect(await names(load())).toEqual(['Zoë; fox'])
})

it('packs no more than a cookie can hold, and the last game played first', async () => {
  const cookies = new Map<string, string>()
  const mine = Array.from({ length: 60 }, (_, i) => ({
    id: `guest-${i}`,
    key: makeKey(),
    name: '',
  }))
  kept.set('far-afield-guests', JSON.stringify(mine))
  kept.set('far-afield-guest', mine[59]?.key ?? '')
  iPhone(cookies, false)
  load()
  const packed = cookies.get('far-afield-luggage') ?? ''
  expect(packed.length).toBeLessThan(3600)
  expect(JSON.parse(decodeURIComponent(packed))[0]).toEqual(mine[59])
})

it('leaves no keys in a cookie anywhere else', async () => {
  const cookies = new Map<string, string>()
  iPhone(cookies, false)
  vi.stubGlobal('navigator', { userAgent: 'Mozilla/5.0 (Macintosh)' })
  await begin(load(), 'Sam')
  expect(cookies.size).toBe(0)
})
