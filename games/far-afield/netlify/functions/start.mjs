import handler from '../handler.mjs'

/** Making a guest and starting a game. Nobody needs to do either often. */
export default handler

export const config = {
  path: ['/api/guest', '/api/start'],
  rateLimit: { windowLimit: 20, windowSize: 60, aggregateBy: ['ip', 'domain'] },
}
