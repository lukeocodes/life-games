import { defineConfig } from 'vite'

/**
 * Netlify leaves other packages in the workspace out of a function, and they're TypeScript
 * that Node won't run from node_modules. So put the server and all it uses in one file.
 */
export default defineConfig({
  root: `${import.meta.dirname}/..`,
  publicDir: false,
  ssr: { noExternal: true },
  build: {
    ssr: 'src/server/app.ts',
    outDir: 'dist/server',
    rolldownOptions: { output: { entryFileNames: 'app.js' } },
  },
})
