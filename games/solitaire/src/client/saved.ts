import type { Move } from '../game/klondike'

/** A game in progress, kept in the browser so a reload doesn't lose it. */
export type SavedGame = {
  playerId: string
  deal: string
  seed: string
  /** When it was dealt, by this device's clock. */
  startedAt: number
  moves: Move[]
}

const KEY = 'solitaire'

// A browser may refuse a frame any storage. The game works without it.
export function save(game: SavedGame): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(game))
  } catch {}
}

export function forget(): void {
  try {
    localStorage.removeItem(KEY)
  } catch {}
}

/** Runs when another tab saves or forgets the game. */
export function onElsewhere(run: () => void): () => void {
  const listen = (event: StorageEvent) => {
    if (event.key === KEY || event.key === null) run()
  }
  window.addEventListener('storage', listen)
  return () => window.removeEventListener('storage', listen)
}

export function load(playerId: string): SavedGame | undefined {
  try {
    const game = JSON.parse(localStorage.getItem(KEY) ?? 'null') as SavedGame | null
    return game?.playerId === playerId ? game : undefined
  } catch {
    return undefined
  }
}
