import { existsSync, readFileSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import { extname } from 'node:path'
import { type Handler, onNode } from '@life-games/dev/node'

const output = `${import.meta.dirname}/../dist/page`

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.json': 'application/json',
}

/** Serve the finished build as Netlify would, headers and all. */
export async function serveOutput(port: number): Promise<Server> {
  const headers = readFileSync(`${output}/_headers`, 'utf8')
    .split('\n')
    .flatMap((line): [string, string][] => {
      const [, name, value] = /^ {2}([^:]+): (.*)$/.exec(line) ?? []
      return name && value ? [[name, value]] : []
    })
  // By a name TypeScript can't follow, as it's plain JavaScript
  const { default: api, config } = (await import(
    `${import.meta.dirname}/../netlify/functions/api.mjs`
  )) as { default: Handler; config: { path: string } }
  const toApi = config.path.replace('*', '')

  const handle: Handler = async (request) => {
    const { pathname } = new URL(request.url)
    if (pathname.startsWith(toApi)) return api(request)
    const file = `${output}${pathname === '/' ? '/index.html' : pathname}`
    if (!existsSync(file)) return new Response('Not found', { status: 404, headers })
    const type = TYPES[extname(file)] ?? 'application/octet-stream'
    return new Response(readFileSync(file), { headers: [...headers, ['content-type', type]] })
  }

  return new Promise((resolve) => {
    const server = createServer(onNode(handle))
    server.listen(port, () => resolve(server))
  })
}
