import { createHash } from 'node:crypto'
import { readdirSync, readFileSync } from 'node:fs'

/** A short name for everything that goes into the game, the same for the page and the server. */
export function buildName(): string {
  const root = `${import.meta.dirname}/../..`
  const hash = createHash('sha256')
  for (const folder of ['src', 'seeds/base'])
    for (const name of readdirSync(`${root}/${folder}`, {
      recursive: true,
      encoding: 'utf8',
    }).sort())
      if (/\.\w+$/.test(name) && !name.endsWith('.test.ts'))
        hash.update(name).update(readFileSync(`${root}/${folder}/${name}`))
  return hash.digest('hex').slice(0, 7)
}
