import type { Plugin } from 'vite'
import { placeFile, readSeeds, type Seeds, worldFile } from './read.ts'

/** Every file the page can ask for, by its path. */
export function filesFrom(seeds: Seeds): Map<string, string> {
  const files = new Map([['seeds/world.json', JSON.stringify(worldFile(seeds))]])
  for (const { id = '' } of seeds.places)
    files.set(`seeds/${id}.json`, JSON.stringify(placeFile(seeds, id)))
  return files
}

/** Turns the seeds into files beside the page. */
export function seedFiles(): Plugin {
  return {
    name: 'seed-files',
    configureServer(server) {
      const files = filesFrom(readSeeds())
      server.middlewares.use((request, response, next) => {
        const file = files.get(request.url?.slice(1) ?? '')
        if (!file) return next()
        response.setHeader('content-type', 'application/json').end(file)
      })
    },
    generateBundle() {
      for (const [fileName, source] of filesFrom(readSeeds()))
        this.emitFile({ type: 'asset', fileName, source })
    },
  }
}
