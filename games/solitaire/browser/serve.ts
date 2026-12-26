import { existsSync, readFileSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import { extname } from 'node:path'
import { type Handler, onNode } from '@life-games/dev/node'

const output = `${import.meta.dirname}/../.vercel/output`

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
}

type Route = { src?: string; dest?: string; headers?: Record<string, string>; continue?: boolean }

/** Serve the finished build as Vercel would, so the test runs what a deploy runs. */
export async function serveOutput(port: number): Promise<Server> {
  const { routes } = JSON.parse(readFileSync(`${output}/config.json`, 'utf8')) as {
    routes: Route[]
  }
  const config = JSON.parse(
    readFileSync(`${output}/functions/api.func/.vc-config.json`, 'utf8'),
  ) as { handler: string }
  const api = (await import(`${output}/functions/api.func/${config.handler}`)) as {
    default: { fetch: Handler }
  }

  const handle: Handler = async (request) => {
    const { pathname } = new URL(request.url)
    const headers = new Headers()
    let toApi = false
    for (const route of routes) {
      if (!route.src || !new RegExp(`^(?:${route.src})$`).test(pathname)) continue
      for (const [name, value] of Object.entries(route.headers ?? {})) headers.set(name, value)
      if (route.dest === '/api') toApi = true
      if (!route.continue) break
    }
    if (toApi) {
      const response = await api.default.fetch(request)
      for (const [name, value] of headers) response.headers.set(name, value)
      return response
    }
    const file = `${output}/static${pathname === '/' ? '/index.html' : pathname}`
    if (!existsSync(file)) return new Response('Not found', { status: 404, headers })
    headers.set('content-type', TYPES[extname(file)] ?? 'application/octet-stream')
    return new Response(readFileSync(file), { headers })
  }

  return new Promise((resolve) => {
    const server = createServer(onNode(handle))
    server.listen(port, () => resolve(server))
  })
}
