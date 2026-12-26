/**
 * Lay the two builds out the way Vercel reads them, its Build Output API:
 * https://vercel.com/docs/build-output-api. Everything about Vercel is in this folder and
 * vercel.json, so another host needs only its own version of these.
 */
import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { headersFor } from '../src/server/headers.ts'

const root = `${import.meta.dirname}/..`
const output = `${root}/.vercel/output`
const lifeOrigin = new URL(process.env.LIFE_ORIGIN ?? '').origin
const write = (file: string, value: unknown) =>
  writeFileSync(`${output}/${file}`, `${JSON.stringify(value, null, 2)}\n`)

rmSync(output, { recursive: true, force: true })
mkdirSync(`${output}/functions/api.func`, { recursive: true })
cpSync(`${root}/dist/page`, `${output}/static`, { recursive: true })
cpSync(`${root}/dist/api`, `${output}/functions/api.func`, { recursive: true })

write('functions/api.func/package.json', { type: 'module' })
write('functions/api.func/.vc-config.json', {
  runtime: 'nodejs24.x',
  handler: 'index.js',
  launcherType: 'Nodejs',
  // Signing in makes two calls to Life, which may each take 30 seconds.
  maxDuration: 90,
})
write('config.json', {
  version: 3,
  routes: [
    { src: '/.*', headers: headersFor(lifeOrigin), continue: true },
    {
      src: '/assets/.*',
      headers: { 'cache-control': 'public, max-age=31536000, immutable' },
      continue: true,
    },
    { src: '/api/.*', dest: '/api' },
    { handle: 'filesystem' },
  ],
})
