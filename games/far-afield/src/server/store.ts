import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import type { Platform } from '../play/platform.ts'
import type { Photo, Save } from '../play/save.ts'
import type { Checked } from './check.ts'

/** A save, and a mark that changes whenever it does */
export type Kept = { save: Save; version: string }
/** What's known about a save without reading it: its mark, and which device it came from */
export type Glance = { version: string; device: string }

/** What counts on the leaderboard for one player, and the checks behind it */
export type Standing = {
  name: string
  /** Where they played last */
  platform: Platform
  score: number
  checked: Checked
}
export type Ranked = Omit<Standing, 'checked'> & { player: string; rank: number }

export type Store = {
  glance(player: string): Promise<Glance | undefined>
  load(player: string): Promise<Kept | undefined>
  /**
   * Keep a save, unless it has changed since it was loaded. Leave out `version` for a new one.
   * Gives the new version, or nothing if it wasn't kept. `device` is the one it came from.
   */
  keep(player: string, save: Save, version?: string, device?: string): Promise<string | undefined>
  addPhotos(player: string, photos: Photo[]): Promise<void>
  /** Some of a player's photos, by number. Any that are missing are left out. */
  photos(player: string, numbers: number[]): Promise<Photo[]>
  standing(player: string): Promise<Standing | undefined>
  setStanding(player: string, standing: Standing): Promise<void>
  /** The best scores of everyone, wherever they play, and this player's own */
  ranking(most: number, player: string): Promise<{ top: Ranked[]; you?: Ranked }>
  remove(player: string): Promise<void>
}

/** Put a few standings in order. People with the same score share a rank. */
export function rank(all: (Standing & { player: string })[], most: number, player: string) {
  const scored = all.filter(({ score }) => score > 0).sort((a, b) => b.score - a.score)
  const ranked = scored.map(({ player, name, platform, score }) => ({
    player,
    name,
    platform,
    score,
    rank: scored.findIndex((each) => each.score === score) + 1,
  }))
  const you = ranked.find((each) => each.player === player)
  return { top: ranked.slice(0, most), ...(you ? { you } : {}) }
}

/** Keeps everything in memory, and in a file too if it's given one. For development and tests. */
export function createMemoryStore(file?: string): Store {
  type Held = {
    version: number
    device: string
    save: string
    photos: Record<number, Photo>
  }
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
  // Checks can be kept before there's a save
  const standings = new Map<string, Standing>()
  return {
    async glance(player) {
      const held = players[player]
      return held && { version: String(held.version), device: held.device ?? '' }
    },
    async load(player) {
      const held = players[player]
      return held && { save: JSON.parse(held.save), version: String(held.version) }
    },
    async keep(player, save, version, device = '') {
      const held = players[player]
      if ((held ? String(held.version) : undefined) !== version) return
      players[player] = {
        version: ++latest,
        device,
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
    standing: async (player) => structuredClone(standings.get(player)),
    async setStanding(player, standing) {
      standings.set(player, structuredClone(standing))
    },
    async ranking(most, player) {
      const all = [...standings].map(([player, standing]) => ({ player, ...standing }))
      return rank(all, most, player)
    },
    async remove(player) {
      standings.delete(player)
      delete players[player]
      write()
    },
  }
}
