import data from 'virtual:game-data'
import { createApp, type Settings } from './app.ts'
import { createBlobStore } from './blobs.ts'

/** The server as Netlify runs it, with the seeds inside it and saves in Netlify Blobs. */
export const createNetlifyApp = (settings: Settings) =>
  createApp(settings, { data, store: createBlobStore() })
export { createApp } from './app.ts'
export { createMemoryStore } from './store.ts'
export { data }
