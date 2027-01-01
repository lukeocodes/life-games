import { type Kept, startWorker, type Worker } from './worker.ts'

/** `kept.ts` puts the list here once everything else is built */
declare const __KEPT__: Kept

startWorker(self as unknown as Worker, __KEPT__, caches, (...args) => fetch(...args))
