import data from 'virtual:game-data'
import { neon } from '@neondatabase/serverless'
import { createApp, type Settings } from './app.ts'
import { createBlobStore } from './blobs.ts'
import { createMovingStore } from './moving.ts'
import { createPostgresStore } from './postgres.ts'
import type { Store } from './store.ts'

/** Saves in Postgres if there's a database for them, and in Netlify Blobs if there isn't. */
function storeOf(database: string | undefined): Store {
  const blobs = createBlobStore()
  if (!database) return blobs
  const sql = neon(database)
  return createMovingStore(
    blobs,
    createPostgresStore((text, values) => sql.query(text, values)),
  )
}

/** The server as Netlify runs it, with the seeds inside it. */
export const createNetlifyApp = (settings: Settings, database?: string) =>
  createApp(settings, { data, store: storeOf(database) })
export { createApp } from './app.ts'
export { createMemoryStore } from './store.ts'
export { data }
