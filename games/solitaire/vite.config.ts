import { gameApi, pretendLifePlugin } from '@life-games/dev/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

const PRETEND_PORT = 4400

/** Enough to play inside pretend Life. A `.env` file replaces any of these. */
const PRETEND = {
  LIFE_ORIGIN: `http://localhost:${PRETEND_PORT}`,
  LIFE_API: `http://localhost:${PRETEND_PORT}`,
  LIFE_CLIENT_ID: 'solitaire',
  LIFE_CLIENT_SECRET: 'pretend-secret',
  SESSION_SECRET: 'only-for-development-on-your-own-machine',
}

export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, import.meta.dirname, ['LIFE_', 'SESSION_'])
  const settings = command === 'serve' ? { ...PRETEND, ...env } : env
  if (!settings.LIFE_ORIGIN) throw new Error('Set LIFE_ORIGIN, such as https://lifespace.social')

  return {
    // The page needs to know which site may frame it. Nothing else here reaches the browser.
    define: { __LIFE_ORIGIN__: JSON.stringify(new URL(settings.LIFE_ORIGIN).origin) },
    // The page's security policy allows files, not data in the styles, so inline nothing.
    build: { outDir: 'dist/page', assetsInlineLimit: 0 },
    server: { port: 5180, strictPort: true },
    plugins: [
      react(),
      gameApi(async (load) => {
        const { createApp } = (await load(
          '/src/server/app.ts',
        )) as typeof import('./src/server/app.ts')
        return createApp(settings as Parameters<typeof createApp>[0])
      }),
      settings.LIFE_ORIGIN === PRETEND.LIFE_ORIGIN &&
        pretendLifePlugin(PRETEND_PORT, {
          slug: 'solitaire',
          name: 'Solitaire',
          url: 'http://localhost:5180',
          clientId: PRETEND.LIFE_CLIENT_ID,
          clientSecret: PRETEND.LIFE_CLIENT_SECRET,
        }),
    ],
  }
})
