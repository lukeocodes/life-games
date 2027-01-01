import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import type { Plugin } from 'vite'
import { headersFor } from '../server/headers.ts'
import { readLetterings } from './lettering.ts'

/**
 * Puts what the invites need inside the server: the lettering, what makes a PNG, and the page,
 * which has to be built first.
 */
export function inviteParts(page: string, lifeOrigin: string): Plugin {
  const id = 'virtual:invite-parts'
  return {
    name: 'invite-parts',
    resolveId: (name) => (name === id ? `\0${id}` : undefined),
    load(name) {
      if (name !== `\0${id}`) return
      const wasm = createRequire(import.meta.url).resolve('@resvg/resvg-wasm/index_bg.wasm')
      const parts = {
        letterings: readLetterings(),
        page: { html: readFileSync(page, 'utf8'), headers: headersFor(lifeOrigin) },
      }
      return [
        `export const { letterings, page } = JSON.parse(${JSON.stringify(JSON.stringify(parts))})`,
        `export const wasm = Buffer.from('${readFileSync(wasm, 'base64')}', 'base64')`,
      ].join('\n')
    },
  }
}
