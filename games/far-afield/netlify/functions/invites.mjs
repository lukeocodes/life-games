// The build makes this file. See netlify/vite.config.ts.
import { invites } from '../../dist/server/invites.js'

/** What someone opens when a player shares what they caught, and the picture that goes with it */
export default invites

export const config = {
  path: '/caught/*',
  rateLimit: { windowLimit: 60, windowSize: 60, aggregateBy: ['ip', 'domain'] },
}
