import files from 'virtual:base-files'
import { neon } from '@neondatabase/serverless'
import schema from '../../schema.sql?raw'
import { createApp, type Settings } from './app.ts'
import { bundledBases, postgresBases } from './bases.ts'
import { createBlobStore } from './blobs.ts'
import { createMovingStore } from './moving.ts'
import { createPostgresStore, makingTables } from './postgres.ts'

/**
 * The server as Netlify runs it, with the base data inside it. Everything's in Postgres if there's
 * a database, and in Netlify Blobs if there isn't.
 */
export function createNetlifyApp(settings: Settings, database?: string) {
  const blobs = createBlobStore()
  if (!database) return createApp(settings, { bases: bundledBases(files), store: blobs })
  const sql = neon(database)
  const query = makingTables((text, values) => sql.query(text, values), schema)
  return createApp(settings, {
    bases: postgresBases(query, files),
    store: createMovingStore(blobs, createPostgresStore(query)),
  })
}
export { createApp } from './app.ts'
export { bundledBases } from './bases.ts'
export { createMemoryStore } from './store.ts'
export { files }
