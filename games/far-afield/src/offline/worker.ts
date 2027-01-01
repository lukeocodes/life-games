/**
 * Keeps the whole game on the device, so that it opens without a connection. A browser runs this
 * beside the page, and asks it for each of the page's files. What's in a game and the base data are
 * kept by the page itself, in `src/device`. Anything under `/api` always goes to the server.
 */

/** What a build is made of. The build fills it in: see `kept.ts`. */
export type Kept = {
  name: string
  /** Each path, and the hash of what's there */
  files: Record<string, string>
  /** The hash of one file with every place's outline in it, by path */
  outlines: string
  /** The script that the page starts with */
  start: string
}

/** TypeScript can't describe a page and a worker in the same project, so this is as much as it needs */
type Waiting = Event & { waitUntil: (until: Promise<unknown>) => void }
type Asking = Event & { request: Request; respondWith: (answer: Promise<Response>) => void }
export type Worker = {
  addEventListener(name: 'install' | 'activate', run: (event: Waiting) => void): void
  addEventListener(name: 'fetch', run: (event: Asking) => void): void
  skipWaiting(): Promise<void>
  clients: { claim(): Promise<void> }
  location: Location
}

const OURS = 'far-afield-'
const OUTLINES = '/outlines.json'
/** How many files to ask for at once */
const AT_ONCE = 6

export function startWorker(
  sw: Worker,
  { name, files, outlines, start }: Kept,
  store: CacheStorage,
  get: typeof fetch,
) {
  const keyOf = (path: string, hash: string) => `${path}?${hash}`
  const all = { ...files, [OUTLINES]: outlines }

  /** Whether it's what the build made, and not a Wi-Fi login page or half of a release */
  async function isRight(path: string, hash: string, answer: Response) {
    // Netlify adds a script of its own to the page, so the hash can't match
    if (path === '/') return (await answer.text()).includes(start)
    const digest = await crypto.subtle.digest('SHA-256', await answer.arrayBuffer())
    return [...new Uint8Array(digest)].map((n) => n.toString(16).padStart(2, '0')).join('') === hash
  }

  /** Get whatever's changed. Anything that came before it was interrupted doesn't have to again. */
  async function fill() {
    const cache = await store.open(OURS + name)
    const left = Object.entries(all)
    const next = async (): Promise<void> => {
      const [path, hash] = left.pop() ?? []
      if (!path || !hash) return
      const key = keyOf(path, hash)
      const here = await store.match(key)
      if (here) await cache.put(key, here)
      else {
        const answer = await get(path, { cache: 'no-cache' })
        if (!answer.ok || answer.redirected || !(await isRight(path, hash, answer.clone())))
          throw new Error(`Couldn't keep ${path}`)
        await cache.put(key, answer)
      }
      return next()
    }
    await Promise.all(Array.from({ length: AT_ONCE }, next))
  }

  /** Keep this build and the one before, as a page that's still open may be made of that. */
  async function tidy() {
    const mine = OURS + name
    const old = (await store.keys()).filter((each) => each.startsWith(OURS) && each !== mine)
    await Promise.all(old.slice(0, -1).map((each) => store.delete(each)))
  }

  let places: Promise<Record<string, string>> | undefined
  async function outlineOf(path: string): Promise<Response | undefined> {
    places ??= store.match(keyOf(OUTLINES, outlines)).then((found) => found?.json() ?? {})
    const text = (await places)[path]
    if (text) return new Response(text, { headers: { 'content-type': 'application/json' } })
    places = undefined
    return
  }

  async function answer(request: Request, path: string): Promise<Response> {
    const hash = Object.hasOwn(files, path) ? files[path] : undefined
    const here = hash
      ? await store.match(keyOf(path, hash))
      : path.startsWith('/seeds/')
        ? await outlineOf(path)
        : // Something from the build before, for a page that's still open
          await store.match(path, { ignoreSearch: true })
    return here ?? get(request)
  }

  sw.addEventListener('install', (event) => {
    event.waitUntil(fill().then(() => sw.skipWaiting()))
  })
  sw.addEventListener('activate', (event) => {
    event.waitUntil(tidy().then(() => sw.clients.claim()))
  })
  sw.addEventListener('fetch', (event) => {
    const { request } = event
    const { origin, pathname } = new URL(request.url)
    if (request.method !== 'GET' || origin !== sw.location.origin) return
    if (pathname !== '/' && !/^\/(assets|seeds)\//.test(pathname) && !(pathname in files)) return
    event.respondWith(answer(request, pathname))
  })
}
