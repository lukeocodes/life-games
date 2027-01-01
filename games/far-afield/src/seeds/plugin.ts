import { readFileSync } from 'node:fs'
import type { Plugin } from 'vite'
import { type Files, placeFileName } from '../base.ts'
import { articlesFile, placeFile, readSeeds, type Seeds, worldFile } from './read.ts'

/** Files that sit beside the page: the outlines of places that aren't open, for the globe. */
export function filesFrom(seeds: Seeds): Map<string, string> {
  return new Map(
    seeds.places.flatMap(({ id = '' }) => {
      const file = placeFile(seeds, id)
      return file.open ? [] : [[`seeds/${id}.json`, JSON.stringify(file)] as const]
    }),
  )
}

/** The base data, which goes in the database. See `src/base.ts`. */
export function baseFiles(seeds: Seeds): Files {
  const open = seeds.places.flatMap(({ id = '' }) => {
    const file = placeFile(seeds, id)
    return file.open ? [[placeFileName(id), JSON.stringify(file)] as const] : []
  })
  return {
    world: JSON.stringify(worldFile(seeds)),
    drawings: readFileSync(`${import.meta.dirname}/../../seeds/base/drawings.json`, 'utf8'),
    articles: JSON.stringify(articlesFile(seeds)),
    ...Object.fromEntries(open),
  }
}

/** Lets the server import the base data as `virtual:base-files`, so a build has it inside. */
export function seedData(): Plugin {
  const id = 'virtual:base-files'
  return {
    name: 'seed-data',
    resolveId: (name) => (name === id ? `\0${id}` : undefined),
    load: (name) =>
      name === `\0${id}`
        ? `export default JSON.parse(${JSON.stringify(JSON.stringify(baseFiles(readSeeds())))})`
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
