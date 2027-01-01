import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import type { Plugin } from 'vite'
import { filesFrom } from '../seeds/plugin.ts'
import { readSeeds } from '../seeds/read.ts'
import type { Kept } from './worker.ts'

/** Only shops, other sites and whoever installs it ask for these, so a player never needs a copy */
const NOT_KEPT =
  /^(_headers|sw\.js|outlines\.json|favicon\.ico|touch-icon\.png|site\.webmanifest|link-preview\..*|.*\.txt|(icons|screenshots|seeds)\/.*)$/

export const isKept = (name: string) => !NOT_KEPT.test(name)

/**
 * Tells the worker what the page is made of, once it's all there. The outlines of every place are
 * hundreds of small files, so they also go in one, and it asks for that instead.
 */
export function keptFiles(): Plugin {
  let out = ''
  return {
    name: 'kept-files',
    apply: 'build',
    configResolved(config) {
      out = `${config.root}/${config.build.outDir}`
    },
    generateBundle() {
      const outlines = Object.fromEntries(
        [...filesFrom(readSeeds())].map(([name, text]) => [`/${name}`, text]),
      )
      this.emitFile({ type: 'asset', fileName: 'outlines.json', source: JSON.stringify(outlines) })
    },
    writeBundle() {
      const hashOf = (name: string) =>
        createHash('sha256')
          .update(readFileSync(`${out}/${name}`))
          .digest('hex')
      const names = readdirSync(out, { recursive: true, encoding: 'utf8', withFileTypes: true })
        .filter((each) => each.isFile())
        .map((each) => `${each.parentPath}/${each.name}`.slice(out.length + 1))
        .filter(isKept)
        .sort()
      const files = Object.fromEntries(
        names.map((name) => [name === 'index.html' ? '/' : `/${name}`, hashOf(name)]),
      )
      const start = /src="(\/assets\/[^"]+\.js)"/.exec(readFileSync(`${out}/index.html`, 'utf8'))
      if (!start?.[1]) throw new Error('Nothing in the page starts the game')
      const outlines = hashOf('outlines.json')
      const name = createHash('sha256')
        .update(JSON.stringify([files, outlines]))
        .digest('hex')
        .slice(0, 12)
      const kept: Kept = { name, files, outlines, start: start[1] }
      const worker = readFileSync(`${out}/sw.js`, 'utf8')
      if (worker.split('__KEPT__').length !== 2) throw new Error('The worker needs one list')
      writeFileSync(
        `${out}/sw.js`,
        worker.replace('__KEPT__', () => JSON.stringify(kept)),
      )
    },
  }
}
