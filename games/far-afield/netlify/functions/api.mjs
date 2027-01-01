import handler from '../handler.mjs'

/** Everything but people's games, which have their own, stricter limit. Netlify calls it. */
export default handler

export const config = {
  path: '/api/*',
  excludedPath: ['/api/session', '/api/backup', '/api/restore'],
  // Far more than anyone needs to play, and far less than it takes to do harm
  rateLimit: { windowLimit: 120, windowSize: 60, aggregateBy: ['ip', 'domain'] },
}
