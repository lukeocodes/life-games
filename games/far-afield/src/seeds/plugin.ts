import { readFileSync } from 'node:fs'
import type { Plugin } from 'vite'
import { articlesFile, gameData, placeFile, readSeeds, type Seeds, worldFile } from './read.ts'

/** Every file the page can ask for, by its path. */
export function filesFrom(seeds: Seeds): Map<string, string> {
  const files = new Map([['seeds/world.json', JSON.stringify(worldFile(seeds))]])
  files.set('seeds/articles.json', JSON.stringify(articlesFile(seeds)))
  for (const { id = '' } of seeds.places)
    files.set(`seeds/${id}.json`, JSON.stringify(placeFile(seeds, id)))
  files.set(
    'seeds/drawings.json',
    readFileSync(`${import.meta.dirname}/../../seeds/base/drawings.json`, 'utf8'),
  )
  return files
}

/** What the page needs before anyone can play */
const FIRST = ['world', 'drawings', 'GB', 'KE']

/** How many bytes that is, so the page can show how much of it has come. */
export function bytesFirst(): number {
  const files = filesFrom(readSeeds())
  return FIRST.reduce((sum, id) => sum + Buffer.byteLength(files.get(`seeds/${id}.json`) ?? ''), 0)
}

/** Lets the server import the seeds as `virtual:game-data`, so a build has them inside it. */
export function seedData(): Plugin {
  const id = 'virtual:game-data'
  return {
    name: 'seed-data',
    resolveId: (name) => (name === id ? `\0${id}` : undefined),
    load: (name) =>
      name === `\0${id}`
        ? `export default JSON.parse(${JSON.stringify(JSON.stringify(gameData(readSeeds())))})`
        : undefined,
  }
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
