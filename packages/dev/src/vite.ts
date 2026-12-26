import type { Plugin } from 'vite'
import { type Handler, onNode } from './node.ts'
import { type PretendGame, pretendLife } from './pretend-life.ts'

/** Serve a game's own API from Vite's dev server. `load` runs again after each edit. */
export function gameApi(load: (load: (path: string) => Promise<unknown>) => Promise<Handler>) {
  return {
    name: 'life-game-api',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        if (!request.url?.startsWith('/api/')) return next()
        const handler: Handler = async (webRequest) =>
          (await load((path) => server.ssrLoadModule(path)))(webRequest)
        onNode(handler)(request, response)
      })
    },
  } satisfies Plugin
}

/** Run pretend Life beside Vite, and say where to open the game. */
export function pretendLifePlugin(port: number, game: PretendGame) {
  return {
    name: 'pretend-life',
    apply: 'serve',
    async configureServer(server) {
      const life = await pretendLife(game).listen(port)
      server.httpServer?.once('close', () => life.close())
      server.config.logger.info(
        `\n  Play it inside pretend Life: http://localhost:${port}/games/${game.slug}\n`,
      )
    },
  } satisfies Plugin
}
