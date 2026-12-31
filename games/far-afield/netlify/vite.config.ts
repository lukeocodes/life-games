import { defineConfig } from 'vite'
import { buildName } from '../src/seeds/build.ts'
import { seedData } from '../src/seeds/plugin.ts'

/**
 * Netlify leaves other packages in the workspace out of a function, and they're TypeScript
 * that Node won't run from node_modules. So put the server and all it uses in one file.
 */
export default defineConfig({
  root: `${import.meta.dirname}/..`,
  publicDir: false,
  define: { __BUILD__: JSON.stringify(buildName()) },
  plugins: [seedData()],
  ssr: { noExternal: true },
  build: {
    ssr: 'src/server/netlify.ts',
    outDir: 'dist/server',
    rolldownOptions: { output: { entryFileNames: 'app.js' } },
  },
})
