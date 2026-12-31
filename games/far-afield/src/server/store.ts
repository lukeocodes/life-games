import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import type { Photo, Save } from '../play/save.ts'

/** A save, and a mark that changes whenever it does */
export type Kept = { save: Save; version: string }

export type Store = {
  load(player: string): Promise<Kept | undefined>
  /**
   * Keep a save, unless it has changed since it was loaded. Leave out `version` for a new one.
   * Gives the new version, or nothing if it wasn't kept.
   */
  keep(player: string, save: Save, version?: string): Promise<string | undefined>
  addPhotos(player: string, photos: Photo[]): Promise<void>
  /** Some of a player's photos, by number. Any that are missing are left out. */
  photos(player: string, numbers: number[]): Promise<Photo[]>
  remove(player: string): Promise<void>
}

/** Keeps everything in memory, and in a file too if it's given one. For development and tests. */
export function createMemoryStore(file?: string): Store {
  type Held = { version: number; save: string; photos: Record<number, Photo> }
  let players: Record<string, Held> = {}
  // Never the same twice, even for a game that's deleted and begun again
  let latest = Date.now()
  if (file)
    try {
      players = JSON.parse(readFileSync(file, 'utf8'))
    } catch {}
  const write = () => {
    if (!file) return
    mkdirSync(new URL('.', `file://${file}`).pathname, { recursive: true })
    writeFileSync(file, JSON.stringify(players))
  }
  return {
    async load(player) {
      const held = players[player]
      return held && { save: JSON.parse(held.save), version: String(held.version) }
    },
    async keep(player, save, version) {
      const held = players[player]
      if ((held ? String(held.version) : undefined) !== version) return
      players[player] = {
        version: ++latest,
        save: JSON.stringify(save),
        photos: held?.photos ?? {},
      }
      write()
      return String(latest)
    },
    async addPhotos(player, photos) {
      const held = players[player]
      if (held) for (const photo of photos) held.photos[photo.n] = photo
      write()
    },
    async photos(player, numbers) {
      return numbers.flatMap((n) => players[player]?.photos[n] ?? [])
    },
    async remove(player) {
      delete players[player]
      write()
    },
  }
}
