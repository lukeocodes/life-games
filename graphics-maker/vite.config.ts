import { readFileSync } from 'node:fs'
import { defineConfig, type Plugin } from 'vite'
import { readSeeds } from '../games/far-afield/src/seeds/read.ts'
import { headersFor } from '../games/far-afield/src/server/headers.ts'
import { everythingAlive } from './src/alive.ts'

const GAME = `${import.meta.dirname}/../games/far-afield`
// Nobody else's page needs to show this one in a frame
const HEADERS = headersFor("'none'")

export default defineConfig({
  // The game's icon, and its font's licence
  publicDir: `${GAME}/public`,
  // The page's security policy allows files, not data in the styles, so inline nothing.
  build: { assetsInlineLimit: 0 },
  server: { port: 5183, strictPort: true },
  preview: { port: 5193, strictPort: true, headers: HEADERS },
  plugins: [files()],
})

/** What the page asks for, made from the game's seeds, and the headers for Netlify */
function files(): Plugin {
  const make = () => ({
    'drawings.json': readFileSync(`${GAME}/seeds/base/drawings.json`, 'utf8'),
    'alive.json': JSON.stringify(everythingAlive(readSeeds())),
  })
  return {
    name: 'maker-files',
    configureServer(server) {
      const made: Record<string, string> = make()
      server.middlewares.use((request, response, next) => {
        const file = made[request.url?.slice(1) ?? '']
        if (!file) return next()
        response.setHeader('content-type', 'application/json').end(file)
      })
    },
    generateBundle() {
      for (const [fileName, source] of Object.entries(make()))
        this.emitFile({ type: 'asset', fileName, source })
      const lines = Object.entries(HEADERS).map(([name, value]) => `  ${name}: ${value}`)
      this.emitFile({ type: 'asset', fileName: '_headers', source: `/*\n${lines.join('\n')}\n` })
    },
  }
}
