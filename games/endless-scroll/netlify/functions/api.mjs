// The build makes this file. See netlify/vite.config.ts.
import { createApp } from '../../dist/server/app.js'

const { LIFE_API, LIFE_CLIENT_ID, LIFE_CLIENT_SECRET, LIFE_TOKEN_URL, SESSION_SECRET } = process.env

/** The whole server. Netlify calls it with a web Request, which is all it needs. */
export default createApp({
  LIFE_API,
  LIFE_CLIENT_ID,
  LIFE_CLIENT_SECRET,
  LIFE_TOKEN_URL,
  SESSION_SECRET,
})

export const config = { path: '/api/*' }
