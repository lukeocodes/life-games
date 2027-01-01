/**
 * Where the game keeps things on someone's device: values under names, in order of their names. In
 * a browser it's IndexedDB. An app for a phone can give it SQLite instead, with one table of names
 * and values, and nothing else in the game has to change.
 */
export type Disk = {
  get<T>(name: string): Promise<T | undefined>
  /** Everything from one name to another, both included, from the last back if it's asked to */
  list<T>(from: string, to: string, most?: number, backwards?: boolean): Promise<[string, T][]>
  /**
   * Keep some things and drop others, all or nothing. With `only`, it happens if that thing still
   * has that version, or if there's no such thing and no version. Says whether it happened.
   */
  write(
    keep: Record<string, unknown>,
    drop?: string[],
    only?: { name: string; version: number | undefined },
  ): Promise<boolean>
}

/** For tests, and for a browser that won't keep anything. It's all gone when the page closes. */
export function memoryDisk(): Disk {
  const kept = new Map<string, string>()
  const read = (name: string) => {
    const text = kept.get(name)
    return text === undefined ? undefined : JSON.parse(text)
  }
  return {
    get: async (name) => read(name),
    async list(from, to, most = Number.POSITIVE_INFINITY, backwards = false) {
      const names = [...kept.keys()].filter((name) => name >= from && name <= to).sort()
      if (backwards) names.reverse()
      return names.slice(0, most).map((name) => [name, read(name)])
    },
    async write(keep, drop = [], only) {
      if (only && read(only.name)?.version !== only.version) return false
      for (const name of drop) kept.delete(name)
      for (const [name, value] of Object.entries(keep)) kept.set(name, JSON.stringify(value))
      return true
    },
  }
}

const SHELF = 'things'
const answerTo = <T>(request: IDBRequest<T>) =>
  new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })

/** The browser's own database. It fails to open if the browser won't keep anything for this page. */
export async function browserDisk(name = 'far-afield'): Promise<Disk> {
  const opening = indexedDB.open(name, 1)
  opening.onupgradeneeded = () => opening.result.createObjectStore(SHELF)
  const database = await answerTo(opening)
  // Another tab has a newer version of this, so don't stand in its way
  database.onversionchange = () => database.close()
  const shelf = () => database.transaction(SHELF).objectStore(SHELF)
  return {
    get: (key) => answerTo(shelf().get(key)),
    list<T>(from: string, to: string, most = Number.POSITIVE_INFINITY, backwards = false) {
      return new Promise<[string, T][]>((resolve, reject) => {
        const found: [string, T][] = []
        const range = IDBKeyRange.bound(from, to)
        const walking = shelf().openCursor(range, backwards ? 'prev' : 'next')
        walking.onerror = () => reject(walking.error)
        walking.onsuccess = () => {
          const at = walking.result
          if (!at || found.length >= most) return resolve(found)
          found.push([String(at.key), at.value])
          at.continue()
        }
      })
    },
    write(keep, drop = [], only) {
      return new Promise((resolve, reject) => {
        const work = database.transaction(SHELF, 'readwrite')
        const things = work.objectStore(SHELF)
        let ok = true
        const run = () => {
          for (const key of drop) things.delete(key)
          for (const [key, value] of Object.entries(keep)) things.put(value, key)
        }
        if (only) {
          const before = things.get(only.name)
          before.onsuccess = () => {
            ok = before.result?.version === only.version
            if (ok) run()
          }
        } else run()
        work.oncomplete = () => resolve(ok)
        work.onerror = () => reject(work.error)
        work.onabort = () => reject(work.error)
      })
    },
  }
}
