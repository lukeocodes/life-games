import files from 'virtual:base-files'
import { letterings, page, wasm } from 'virtual:invite-parts'
import { createInvites } from './server.ts'

/** The invites as Netlify runs them, with everything they need inside. */
export const invites = createInvites({ files, letterings, page, wasm })
