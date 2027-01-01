import { connectToLife, isFramed } from '@life-games/life/frame'
import { createDirect } from './direct.ts'
import { createLifeProvider } from './life.ts'
import type { Provider } from './provider.ts'

/** Whoever's running the game here. Only Life may put it in a frame, and opened alone it's nobody. */
export const providerHere = (): Provider =>
  isFramed() ? createLifeProvider(connectToLife(__LIFE_ORIGIN__)) : createDirect()
