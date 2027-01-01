import handler from '../handler.mjs'

/** Signing in, and sending a game or getting it back. Nobody needs to do any of them often. */
export default handler

export const config = {
  path: ['/api/session', '/api/backup', '/api/restore'],
  rateLimit: { windowLimit: 30, windowSize: 60, aggregateBy: ['ip', 'domain'] },
}
