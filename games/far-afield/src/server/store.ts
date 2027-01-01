import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { ownerOf } from '../play/games.ts'
import type { Platform } from '../play/platform.ts'
import type { Photo, Save } from '../play/save.ts'
import type { Checked } from './check.ts'

/** A save, and a mark that changes whenever it does */
export type Kept = { save: Save; version: string }
/** What's known about a save without reading it: its mark, and which device it came from */
export type Glance = { version: string; device: string }

/** Enough about a game to pick it from a list */
export type Listed = Glance & { player: string; at: number; coins: number; animals: number }
export const listed = (player: string, glance: Glance, at: number, save: Save): Listed => ({
  ...glance,
  player,
  at,
  coins: Number(save.coins) || 0,
  animals: Object.keys(save.best ?? {}).length,
})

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
  /** Which of these there are, without all that's in them */
  games(players: string[]): Promise<Listed[]>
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
  /** Give all of someone's games the same name on the leaderboard */
  rename(players: string[], name: string): Promise<void>
  /** The best scores of everyone, wherever they play, and this player's own. Each has one line */
  ranking(most: number, player: string): Promise<{ top: Ranked[]; you?: Ranked }>
  remove(player: string): Promise<void>
}

/** Put a few standings in order, each player's best only. People with the same score share a rank. */
export function rank(all: (Standing & { player: string })[], most: number, player: string) {
  const best = new Map<string, (typeof all)[number]>()
  for (const each of all) {
    const owner = ownerOf(each.player)
    if (each.score > (best.get(owner)?.score ?? 0)) best.set(owner, { ...each, player: owner })
  }
  const scored = [...best.values()].sort((a, b) => b.score - a.score)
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
    at?: number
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
    async games(wanted) {
      return wanted.flatMap((player) => {
        const held = players[player]
        if (!held) return []
        const { version, device = '', at = 0, save } = held
        return listed(player, { version: String(version), device }, at, JSON.parse(save))
      })
    },
    async keep(player, save, version, device = '') {
      const held = players[player]
      if ((held ? String(held.version) : undefined) !== version) return
      players[player] = {
        version: ++latest,
        device,
        at: Date.now(),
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
    async rename(players, name) {
      for (const player of players) {
        const standing = standings.get(player)
        if (standing) standing.name = name
      }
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
