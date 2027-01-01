import { defineConfig, loadEnv } from 'vite'
import { inviteParts } from '../src/invite/plugin.ts'
import { buildName } from '../src/seeds/build.ts'
import { seedData } from '../src/seeds/plugin.ts'

const root = `${import.meta.dirname}/..`

/**
 * Netlify leaves other packages in the workspace out of a function, and they're TypeScript
 * that Node won't run from node_modules. So put the server and all it uses in one file, and the
 * invites in another, because what draws their pictures is big and nothing else needs it.
 */
export default defineConfig(({ mode }) => {
  const { LIFE_ORIGIN } = loadEnv(mode, root, 'LIFE_')
  if (!LIFE_ORIGIN) throw new Error('Set LIFE_ORIGIN, such as https://lifespace.social')
  return {
    root,
    publicDir: false as const,
    define: { __BUILD__: JSON.stringify(buildName()) },
    plugins: [seedData(), inviteParts(`${root}/dist/page/index.html`, new URL(LIFE_ORIGIN).origin)],
    ssr: { noExternal: true as const },
    build: {
      ssr: true,
      outDir: 'dist/server',
      rolldownOptions: {
        input: { app: 'src/server/netlify.ts', invites: 'src/invite/netlify.ts' },
        output: { entryFileNames: '[name].js' },
      },
    },
  }
})
