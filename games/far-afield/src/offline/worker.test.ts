import { createHash } from 'node:crypto'
import { describe, expect, it, vi } from 'vitest'
import { isKept } from './kept.ts'
import { type Kept, startWorker } from './worker.ts'

const hashOf = (text: string) => createHash('sha256').update(text).digest('hex')
const HERE = 'https://game.test'

/** As much of a browser's cache as the worker uses */
function makeStore() {
  const all = new Map<string, Map<string, Response>>()
  const open = async (name: string) => {
    const held = all.get(name) ?? new Map<string, Response>()
    all.set(name, held)
    return { put: async (key: string, answer: Response) => void held.set(key, answer.clone()) }
  }
  const match = async (key: string, { ignoreSearch = false } = {}) => {
    for (const held of all.values())
      for (const [each, answer] of held)
        if (each === key || (ignoreSearch && each.split('?')[0] === key)) return answer.clone()
    return
  }
  const store = {
    open,
    match,
    has: async (name: string) => all.has(name),
    keys: async () => [...all.keys()],
    delete: async (name: string) => all.delete(name),
  }
  return store as unknown as CacheStorage
}

/** A release, and what it takes to run its worker */
function release(name: string, site: Record<string, string>, store: CacheStorage) {
  const { '/outlines.json': outlines = '{}', ...files } = site
  const kept: Kept = {
    name,
    files: Object.fromEntries(Object.entries(files).map(([path, text]) => [path, hashOf(text)])),
    outlines: hashOf(outlines),
    start: '/assets/start.js',
  }
  const live: Record<string, string> = { '/outlines.json': outlines, ...files }
  const get = vi.fn(async (asked: string | Request) => {
    const path = typeof asked === 'string' ? asked : new URL(asked.url).pathname
    const text = live[path]
    return text === undefined ? new Response('', { status: 404 }) : new Response(text)
  })
  // biome-ignore lint/suspicious/noExplicitAny: each event has its own shape
  const runs: Record<string, (event: any) => void> = {}
  const sw = {
    addEventListener: (type: string, run: () => void) => {
      runs[type] = run
    },
    skipWaiting: async () => {},
    clients: { claim: async () => {} },
    location: new URL(HERE),
  }
  startWorker(sw as never, kept, store, get as unknown as typeof fetch)
  const wait = (type: string) =>
    new Promise((done, fail) =>
      runs[type]?.({ waitUntil: (until: Promise<unknown>) => until.then(done, fail) }),
    )
  return {
    get,
    live,
    install: () => wait('install'),
    activate: () => wait('activate'),
    /** What it gives a page, or nothing if it leaves it to the browser */
    ask(path: string, method = 'GET') {
      let answer: Promise<Response> | undefined
      const respondWith = (given: Promise<Response>) => {
        answer = given
      }
      runs.fetch?.({ request: new Request(HERE + path, { method }), respondWith })
      return answer?.then((each) => each.text())
    },
  }
}

const SITE = {
  '/': '<script src="/assets/start.js">',
  '/assets/start.js': 'go()',
  '/icon.svg': '<svg/>',
  '/outlines.json': JSON.stringify({ '/seeds/FR.json': '{"id":"FR"}' }),
}

describe('playing without a connection', () => {
  it('keeps everything, and asks the network for none of it again', async () => {
    const one = release('one', SITE, makeStore())
    await one.install()
    await one.activate()
    one.get.mockClear()
    expect(await one.ask('/')).toBe(SITE['/'])
    expect(await one.ask('/assets/start.js')).toBe('go()')
    expect(await one.ask('/seeds/FR.json')).toBe('{"id":"FR"}')
    expect(one.get).not.toHaveBeenCalled()
  })

  it('leaves the server, and anything sent to it, alone', async () => {
    const one = release('one', SITE, makeStore())
    await one.install()
    expect(one.ask('/api/base?format=2')).toBeUndefined()
    expect(one.ask('/', 'POST')).toBeUndefined()
    expect(one.ask('/site.webmanifest')).toBeUndefined()
  })

  it('gets only what changed, and keeps one release back for pages still open', async () => {
    const store = makeStore()
    const one = release('one', { ...SITE, '/assets/old.webp': 'old' }, store)
    await one.install()
    const two = release('two', { ...SITE, '/assets/new.webp': 'new' }, store)
    await two.install()
    await two.activate()
    expect(two.get.mock.calls.map(([path]) => path)).toEqual(['/assets/new.webp'])
    expect(await two.ask('/assets/old.webp')).toBe('old')
    const three = release('three', SITE, store)
    await three.install()
    await three.activate()
    expect(await store.keys()).toEqual(['far-afield-two', 'far-afield-three'])
    expect(await three.ask('/assets/start.js')).toBe('go()')
  })

  it('won’t keep a login page or a broken file, and picks up where it stopped', async () => {
    for (const path of ['/', '/icon.svg']) {
      const one = release('one', SITE, makeStore())
      const right = one.live[path] ?? ''
      one.live[path] = 'Welcome to our Wi-Fi'
      await expect(one.install()).rejects.toThrow(path)
      await new Promise((done) => setTimeout(done, 20))
      one.live[path] = right
      one.get.mockClear()
      await one.install()
      expect(one.get.mock.calls.map(([each]) => each)).toEqual([path])
    }
  })

  it('leaves out what only shops and installers ask for', () => {
    for (const name of ['_headers', 'sw.js', 'icons/web-app-512.png', 'screenshots/a.png'])
      expect(isKept(name)).toBe(false)
    for (const name of ['index.html', 'name.svg', 'assets/badge-a1.webp'])
      expect(isKept(name)).toBe(true)
  })
})
