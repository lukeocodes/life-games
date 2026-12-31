// The build makes this file. See netlify/vite.config.ts.
import { createNetlifyApp } from '../dist/server/app.js'

const { LIFE_API, LIFE_CLIENT_ID, LIFE_CLIENT_SECRET, LIFE_TOKEN_URL, SESSION_SECRET } = process.env
const { DATABASE_URL, WIKI_CONTACT } = process.env

/** The whole server. Each function calls it with a web Request, which is all it needs. */
export default createNetlifyApp(
  {
    LIFE_API,
    LIFE_CLIENT_ID,
    LIFE_CLIENT_SECRET,
    LIFE_TOKEN_URL,
    SESSION_SECRET,
    WIKI_CONTACT,
  },
  DATABASE_URL,
)
