import { createApp, type Settings } from '../src/server/app'

/** The Vercel Function: Vercel calls `fetch` with a web Request. */
export default { fetch: createApp(process.env as Settings) }
