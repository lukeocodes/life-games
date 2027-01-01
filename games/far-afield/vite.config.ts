import { gameApi, pretendLifePlugin } from '@life-games/dev/vite'
import { defineConfig, loadEnv, type Plugin } from 'vite'
import { keptFiles } from './src/offline/kept.ts'
import { buildName } from './src/seeds/build.ts'
import { baseFiles, seedData, seedFiles } from './src/seeds/plugin.ts'
import { readSeeds } from './src/seeds/read.ts'
import { headersFor } from './src/server/headers.ts'

const PRETEND_PORT = 4402

/** Enough to play inside pretend Life. A `.env` file replaces any of these. */
const PRETEND = {
  LIFE_ORIGIN: `http://localhost:${PRETEND_PORT}`,
  LIFE_API: `http://localhost:${PRETEND_PORT}`,
  LIFE_CLIENT_ID: 'far-afield',
  LIFE_CLIENT_SECRET: 'pretend-secret',
  SESSION_SECRET: 'only-for-development-on-your-own-machine',
}

export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, import.meta.dirname, ['LIFE_', 'SESSION_'])
  const settings = command === 'serve' ? { ...PRETEND, ...env } : env
  if (!settings.LIFE_ORIGIN) throw new Error('Set LIFE_ORIGIN, such as https://lifespace.social')
  const lifeOrigin = new URL(settings.LIFE_ORIGIN).origin

  return {
    // The page needs to know which site may frame it, and which build it is. Nothing else here
    // reaches the browser.
    define: {
      __LIFE_ORIGIN__: JSON.stringify(lifeOrigin),
      __BUILD__: JSON.stringify(buildName()),
    },
    // The page's security policy allows files, not data in the styles, so inline nothing.
    build: {
      outDir: 'dist/page',
      assetsInlineLimit: 0,
      rolldownOptions: {
        input: { index: 'index.html', sw: 'src/offline/sw.ts' },
        // Browsers look for a new one where they found the last, so its name can't change
        output: {
          entryFileNames: ({ name }) => (name === 'sw' ? 'sw.js' : 'assets/[name]-[hash].js'),
        },
      },
    },
    server: { port: 5182, strictPort: true },
    plugins: [
      netlifyHeaders(lifeOrigin),
      siteAddress(),
      seedFiles(),
      seedData(),
      keptFiles(),
      gameApi(async (load) => {
        const { createApp } = (await load(
          '/src/server/app.ts',
        )) as typeof import('./src/server/app.ts')
        const { createMemoryStore } = (await load(
          '/src/server/store.ts',
        )) as typeof import('./src/server/store.ts')
        const { bundledBases } = (await load(
          '/src/server/bases.ts',
        )) as typeof import('./src/server/bases.ts')
        // Kept in a file, so that saves last from one day to the next
        const store = createMemoryStore(`${import.meta.dirname}/.saves/players.json`)
        return createApp(settings as Parameters<typeof createApp>[0], {
          bases: bundledBases(baseFiles(readSeeds())),
          store,
        })
      }),
      settings.LIFE_ORIGIN === PRETEND.LIFE_ORIGIN &&
        pretendLifePlugin(PRETEND_PORT, {
          slug: 'far-afield',
          name: 'Far Afield',
          url: 'http://localhost:5182',
          clientId: PRETEND.LIFE_CLIENT_ID,
          clientSecret: PRETEND.LIFE_CLIENT_SECRET,
        }),
    ],
  }
})

/** Link previews need the page's whole address. Netlify says what it is when it builds. */
function siteAddress(): Plugin {
  const site = process.env.URL ?? 'http://localhost:5182'
  return {
    name: 'site-address',
    transformIndexHtml: (html) => html.replaceAll('%SITE%', site),
  }
}

/** Netlify reads a page's headers from a file called `_headers` beside it. */
function netlifyHeaders(lifeOrigin: string): Plugin {
  return {
    name: 'netlify-headers',
    apply: 'build',
    generateBundle() {
      const lines = Object.entries(headersFor(lifeOrigin)).map(
        ([name, value]) => `  ${name}: ${value}`,
      )
      // Everything in there is named after what's in it, so it never has to be asked for again
      const assets = '/assets/*\n  cache-control: public, max-age=31536000, immutable\n'
      const source = `/*\n${lines.join('\n')}\n${assets}`
      this.emitFile({ type: 'asset', fileName: '_headers', source })
    },
  }
}
