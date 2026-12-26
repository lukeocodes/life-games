import { createApp } from '../../src/server/app.ts'

const { LIFE_API, LIFE_CLIENT_ID, LIFE_CLIENT_SECRET, LIFE_TOKEN_URL, SESSION_SECRET } = process.env

/** The whole server. Netlify calls it with a web Request, which is all it needs. */
export default createApp({
  LIFE_API: LIFE_API ?? '',
  LIFE_CLIENT_ID: LIFE_CLIENT_ID ?? '',
  LIFE_CLIENT_SECRET: LIFE_CLIENT_SECRET ?? '',
  SESSION_SECRET: SESSION_SECRET ?? '',
  LIFE_TOKEN_URL,
})

export const config = { path: '/api/*' }
