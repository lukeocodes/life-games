import { gameApi, pretendLifePlugin } from '@life-games/dev/vite'
import { defineConfig, loadEnv, type Plugin } from 'vite'
import { headersFor } from './src/server/headers.ts'

const PRETEND_PORT = 4401

/** Enough to play inside pretend Life. A `.env` file replaces any of these. */
const PRETEND = {
  LIFE_ORIGIN: `http://localhost:${PRETEND_PORT}`,
  LIFE_API: `http://localhost:${PRETEND_PORT}`,
  LIFE_CLIENT_ID: 'endless-scroll',
  LIFE_CLIENT_SECRET: 'pretend-secret',
  SESSION_SECRET: 'only-for-development-on-your-own-machine',
}

export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, import.meta.dirname, ['LIFE_', 'SESSION_'])
  const settings = command === 'serve' ? { ...PRETEND, ...env } : env
  if (!settings.LIFE_ORIGIN) throw new Error('Set LIFE_ORIGIN, such as https://lifespace.social')
  const lifeOrigin = new URL(settings.LIFE_ORIGIN).origin

  return {
    // The page needs to know which site may frame it. Nothing else here reaches the browser.
    define: { __LIFE_ORIGIN__: JSON.stringify(lifeOrigin) },
    // The page's security policy allows files, not data in the styles, so inline nothing.
    build: { outDir: 'dist/page', assetsInlineLimit: 0 },
    server: { port: 5181, strictPort: true },
    plugins: [
      netlifyHeaders(lifeOrigin),
      gameApi(async (load) => {
        const { createApp } = (await load(
          '/src/server/app.ts',
        )) as typeof import('./src/server/app.ts')
        return createApp(settings as Parameters<typeof createApp>[0])
      }),
      settings.LIFE_ORIGIN === PRETEND.LIFE_ORIGIN &&
        pretendLifePlugin(PRETEND_PORT, {
          slug: 'endless-scroll',
          name: 'Dot and the Endless Scroll',
          url: 'http://localhost:5181',
          clientId: PRETEND.LIFE_CLIENT_ID,
          clientSecret: PRETEND.LIFE_CLIENT_SECRET,
        }),
    ],
  }
})

/** Netlify reads a page's headers from a file called `_headers` beside it. */
function netlifyHeaders(lifeOrigin: string): Plugin {
  return {
    name: 'netlify-headers',
    apply: 'build',
    generateBundle() {
      const lines = Object.entries(headersFor(lifeOrigin)).map(
        ([name, value]) => `  ${name}: ${value}`,
      )
      this.emitFile({ type: 'asset', fileName: '_headers', source: `/*\n${lines.join('\n')}\n` })
    },
  }
}
