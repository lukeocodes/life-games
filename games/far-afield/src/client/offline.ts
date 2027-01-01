import { isAdded } from './full-screen.ts'

/** How often to look for a new version, for a page that's left open */
const EVERY = 30 * 60_000
/** How long to wait for one that we know is there */
const PATIENCE = 10_000

/**
 * Keep the game on this device, so that it opens without a connection. Each time it opens, and now
 * and then after that, the browser looks for a new version and gets it all before anything uses it.
 */
export function keepHere(onNew: () => void) {
  // Inside Life it can't open without Life, and while it's being made nothing should be kept
  const workers =
    import.meta.env.PROD && window.parent === window ? navigator.serviceWorker : undefined
  let ours: ServiceWorkerRegistration | undefined
  let looked = Date.now()
  // The first time, this page is already as new as what's being kept
  let had = Boolean(workers?.controller)

  const look = () => {
    if (document.visibilityState !== 'visible' || Date.now() - looked < EVERY) return
    looked = Date.now()
    void ours?.update().catch(() => {})
  }
  workers?.addEventListener('controllerchange', () => {
    if (had) onNew()
    had = true
  })
  document.addEventListener('visibilitychange', look)
  addEventListener('online', look)

  return {
    /** Once there's nothing else to wait for. It gets everything, so it would slow the start */
    async begin() {
      // An installed app is somewhere people expect things to stay
      if (isAdded()) void navigator.storage?.persist?.().catch(() => {})
      try {
        ours = await workers?.register('/sw.js', { updateViaCache: 'none' })
      } catch {
        // A private window may not allow it, and the game plays without
      }
    },
    /** Get the new version, if there is one, so that loading the page again opens it. */
    async renew() {
      if (!ours) return
      await Promise.race([
        new Promise((done) => setTimeout(done, PATIENCE)),
        ours
          .update()
          .then(async () => {
            const coming = ours?.installing ?? ours?.waiting
            if (!coming) return
            await new Promise<void>((done) => {
              const check = () => /activated|redundant/.test(coming.state) && done()
              coming.addEventListener('statechange', check)
              check()
            })
          })
          .catch(() => {}),
      ])
    },
  }
}
