import handler from '../handler.mjs'

/** Everything but starting a game, which has its own, stricter limit. Netlify calls it. */
export default handler

export const config = {
  path: '/api/*',
  excludedPath: ['/api/guest', '/api/start'],
  // Far more than anyone needs to play, and far less than it takes to do harm
  rateLimit: { windowLimit: 300, windowSize: 60, aggregateBy: ['ip', 'domain'] },
}
