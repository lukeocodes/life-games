import { type Files, FORMAT, hashOf, type Release } from '../base.ts'
import type { Disk } from './disk.ts'

/**
 * The base data on this device. Each time the game loads it asks which release is the latest, gets
 * only the files that have changed, and moves to them all at once. Without a connection it plays
 * with what it has.
 */

const KEPT = 'base'
const fileName = (hash: string) => `file/${hash}`
/** How long to wait to hear about a new release, if there's one here to play with already */
const PATIENCE = 6000

export type Watch = {
  /** There's this much to get. `isNew` is false if it's an update to what's here */
  start: (bytes: number, isNew: boolean) => void
  came: (bytes: number) => void
}

export async function latestBase(
  disk: Disk,
  { start, came }: Watch,
  get: typeof fetch = (...args) => fetch(...args),
): Promise<{ name: string; files: Files }> {
  const here = await disk.get<Release>(KEPT)
  const old = here && (await readAll(disk, here))
  try {
    const signal = old ? AbortSignal.timeout(PATIENCE) : null
    const asked = await get(`/api/base?format=${FORMAT}`, { signal })
    if (!asked.ok) throw new Error('No base data')
    const release = (await asked.json()) as Release
    if (old && here.name === release.name) return { name: here.name, files: old }

    const had = new Map(
      Object.entries(old ? here.files : {}).map(([name, { hash }]) => [hash, old?.[name] ?? '']),
    )
    const lacking = Object.values(release.files).filter(({ hash }) => !had.has(hash))
    start(
      lacking.reduce((sum, { bytes }) => sum + bytes, 0),
      !old,
    )
    await Promise.all(
      lacking.map(async ({ hash }) => had.set(hash, await getFile(get, hash, came))),
    )
    const now = new Set(Object.values(release.files).map(({ hash }) => hash))
    await disk
      .write(
        {
          [KEPT]: release,
          ...Object.fromEntries(lacking.map(({ hash }) => [fileName(hash), had.get(hash)])),
        },
        Object.values(here?.files ?? {}).flatMap(({ hash }) =>
          now.has(hash) ? [] : [fileName(hash)],
        ),
      )
      // There's no room for it, so it's only for this time
      .catch(() => {})
    const files = Object.entries(release.files).map(([name, { hash }]) => [name, had.get(hash)])
    return { name: release.name, files: Object.fromEntries(files) }
  } catch (error) {
    if (!old) throw error
    return { name: here.name, files: old }
  }
}

/** Every file of a release, or nothing if any are missing */
async function readAll(disk: Disk, { files }: Release): Promise<Files | undefined> {
  const found = await Promise.all(
    Object.entries(files).map(
      async ([name, { hash }]) => [name, await disk.get<string>(fileName(hash))] as const,
    ),
  )
  return found.every(([, text]) => text !== undefined)
    ? (Object.fromEntries(found) as Files)
    : undefined
}

/** Get a file, hearing about each piece as it lands, and make sure that it's all there. */
async function getFile(get: typeof fetch, hash: string, came: Watch['came']): Promise<string> {
  const response = await get(`/api/base/${hash}`)
  if (!response.ok || !response.body) throw new Error(`Couldn't get ${hash}`)
  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let text = ''
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    came(value.length)
    text += decoder.decode(value, { stream: true })
  }
  text += decoder.decode()
  if ((await hashOf(text)) !== hash) throw new Error(`${hash} came out wrong`)
  return text
}
