import { existsSync, readFileSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import { extname } from 'node:path'
import { type Handler, onNode } from '@life-games/dev/node'
import type { Store } from '../src/server/store.ts'

const output = `${import.meta.dirname}/../dist/page`

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.json': 'application/json',
  '.woff2': 'font/woff2',
}

/** Stands in for Wikipedia and GBIF, so the test needs neither. The first answer is a refusal. */
let looked = 0
const look: typeof fetch = async (input) => {
  const { host, pathname, searchParams } = new URL(String(input))
  if (host !== 'en.wikipedia.org')
    return Response.json(
      pathname.endsWith('/match') ? { usageKey: 1, rank: 'SPECIES' } : { category: 'VULNERABLE' },
    )
  if (!looked++) return new Response('Too many requests', { status: 429 })
  const title = searchParams.get('titles') ?? ''
  const words = `This is a pretend article about ${title}, with just enough words in it to read. `
  const extract = `${words.repeat(3)}\n\n\n== Habitat ==\n${words.repeat(2)}\n\n\n== References ==\n${words}`
  return Response.json({ query: { pages: [{ title, extract }] } })
}

/** Serve the finished build as Netlify would, headers and all. */
export async function serveOutput(port: number): Promise<{ server: Server; store: Store }> {
  const headers = readFileSync(`${output}/_headers`, 'utf8')
    .split('\n')
    .flatMap((line): [string, string][] => {
      const [, name, value] = /^ {2}([^:]+): (.*)$/.exec(line) ?? []
      return name && value ? [[name, value]] : []
    })
  // The build Netlify runs, but with saves in memory. By a name TypeScript can't follow
  const { createApp, createMemoryStore, data } = await import(`${output}/../server/app.js`)
  const store = createMemoryStore()
  const api: Handler = createApp(process.env, { data, store, look })

  const handle: Handler = async (request) => {
    const { pathname } = new URL(request.url)
    if (pathname.startsWith('/api/')) return api(request)
    const file = `${output}${pathname === '/' ? '/index.html' : pathname}`
    if (!existsSync(file)) return new Response('Not found', { status: 404, headers })
    const type = TYPES[extname(file)] ?? 'application/octet-stream'
    return new Response(readFileSync(file), { headers: [...headers, ['content-type', type]] })
  }

  return new Promise((resolve) => {
    const server = createServer(onNode(handle))
    server.listen(port, () => resolve({ server, store }))
  })
}
