import { defineConfig } from 'vite'

/** Bundle the server into one file, with nothing left to install. */
export default defineConfig({
  publicDir: false,
  root: `${import.meta.dirname}/..`,
  build: {
    ssr: 'vercel/api.ts',
    outDir: 'dist/api',
    target: 'node22',
    rolldownOptions: { output: { entryFileNames: 'index.js' } },
  },
  ssr: { noExternal: true },
})
