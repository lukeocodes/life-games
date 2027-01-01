import type { Drawings } from './art/beasts.ts'
import { type GameData, type Guide, guideTo } from './play/data.ts'
import type { Article, PlaceFile, WorldFile } from './seeds/types.ts'

/**
 * The base data: everything about the world that's the same for every player. The cloud database
 * has each release of it. A device keeps the latest, and gets only the files that have changed.
 */

/** How the files are laid out. Raise it if older code couldn't read them, and it keeps the last it can. */
export const FORMAT = 2

/** What's in each file */
export type Base = {
  world: WorldFile
  drawings: Drawings
  articles: Record<string, Article>
  /** The open places, by their ids */
  places: Record<string, PlaceFile>
}

/** One release: a name for it, and where to find each file that it's made of */
export type Release = {
  name: string
  files: Record<string, { hash: string; bytes: number }>
}
export type Files = Record<string, string>

const PLACE = 'place-'
export const placeFileName = (id: string) => `${PLACE}${id}`

/** A name for some text, which is different if the text is */
export async function hashOf(text: string): Promise<string> {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return Array.from(new Uint8Array(hash).slice(0, 12), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('')
}

export async function releaseOf(files: Files): Promise<Release> {
  const listed = await Promise.all(
    Object.entries(files)
      .sort(([a], [b]) => (a < b ? -1 : 1))
      .map(async ([name, text]) => {
        const bytes = new TextEncoder().encode(text).length
        return [name, { hash: await hashOf(text), bytes }] as const
      }),
  )
  const all = listed.map(([name, { hash }]) => `${name} ${hash}`).join('\n')
  return {
    name: (await hashOf(`${FORMAT}\n${all}`)).slice(0, 12),
    files: Object.fromEntries(listed),
  }
}

export function openBase(files: Files): Base {
  const read = (name: string) => {
    const text = files[name]
    if (text === undefined) throw new Error(`The base data has no ${name}`)
    return JSON.parse(text)
  }
  return {
    world: read('world'),
    drawings: read('drawings'),
    articles: read('articles'),
    places: Object.fromEntries(
      Object.keys(files)
        .filter((name) => name.startsWith(PLACE))
        .map((name) => [name.slice(PLACE.length), read(name)]),
    ),
  }
}

/** The parts of it that the rules need */
export function dataOf({ world, places }: Pick<Base, 'world' | 'places'>): GameData {
  return {
    world,
    places: Object.fromEntries(
      Object.entries(places).flatMap(([id, file]) =>
        file.open
          ? [
              [
                id,
                {
                  maps: file.maps,
                  before: file.before ?? [],
                  animals: file.animals,
                  plants: file.plants,
                },
              ] as const,
            ]
          : [],
      ),
    ),
  }
}
export const guideOf = (base: Pick<Base, 'world' | 'places'>): Guide => guideTo(dataOf(base))
