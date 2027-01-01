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
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.webmanifest': 'application/manifest+json',
  '.json': 'application/json',
  '.woff2': 'font/woff2',
}

/** Serve the finished build as Netlify would, headers and all. */
export async function serveOutput(
  port: number,
): Promise<{ server: Server; store: Store; changed: Map<string, string> }> {
  const headers = readFileSync(`${output}/_headers`, 'utf8')
    .split('\n')
    .flatMap((line): [string, string][] => {
      const [, name, value] = /^ {2}([^:]+): (.*)$/.exec(line) ?? []
      return name && value ? [[name, value]] : []
    })
  // The build Netlify runs, but with saves in memory. By a name TypeScript can't follow
  const { bundledBases, createApp, createMemoryStore, files } = await import(
    `${output}/../server/app.js`
  )
  const { invites } = await import(`${output}/../server/invites.js`)
  const store = createMemoryStore()
  /** What to send for a path instead of what's in the build, as a newer release would */
  const changed = new Map<string, string>()
  const api: Handler = createApp(process.env, { bases: bundledBases(files), store })

  const handle: Handler = async (request) => {
    const { pathname } = new URL(request.url)
    if (pathname.startsWith('/api/')) return api(request)
    if (pathname.startsWith('/caught/')) return invites(request)
    const file = `${output}${pathname === '/' ? '/index.html' : pathname}`
    if (!existsSync(file)) return new Response('Not found', { status: 404, headers })
    const type = TYPES[extname(file)] ?? 'application/octet-stream'
    return new Response(changed.get(pathname) ?? readFileSync(file), {
      headers: [...headers, ['content-type', type]],
    })
  }

  return new Promise((resolve) => {
    const server = createServer(onNode(handle))
    server.listen(port, () => resolve({ server, store, changed }))
  })
}
