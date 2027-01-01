/** Somewhere to keep what's been looked up, so that going back a page doesn't ask for it again */
export type Keep<Kept> = {
  get: (id: string) => Promise<Kept | undefined>
  set: (id: string, kept: Kept) => Promise<void>
}

const SHELF = 'facts'

const done = <T>(request: IDBRequest<T>) =>
  new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })

/** The browser's own database. In a private window it might not be there, so nothing relies on it. */
export function browserKeep<Kept>(): Keep<Kept> {
  let opened: Promise<IDBDatabase> | undefined
  const shelf = async (mode: IDBTransactionMode) => {
    opened ??= Promise.resolve().then(() => {
      const request = indexedDB.open('far-afield-library', 1)
      request.onupgradeneeded = () => request.result.createObjectStore(SHELF)
      return done(request)
    })
    return (await opened).transaction(SHELF, mode).objectStore(SHELF)
  }
  return {
    async get(id) {
      try {
        return await done<Kept | undefined>((await shelf('readonly')).get(id))
      } catch {
        return
      }
    },
    async set(id, kept) {
      try {
        await done((await shelf('readwrite')).put(kept, id))
      } catch {
        // It's still kept until the page closes
      }
    },
  }
}
