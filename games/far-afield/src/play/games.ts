/**
 * Someone who signs in can have several games. Each has a number, and a save of its own under the
 * player's id and that number. The first is under the id alone, as it was when there was only one.
 * Someone playing directly has a key for each game instead, so theirs are all number 1.
 */
export const MOST_GAMES = 6

/** Every number a game can have */
export const NUMBERS = Array.from({ length: MOST_GAMES }, (_, i) => i + 1)

/** What a game is kept under. `schema.sql` and the leaderboard take a player's id to end at the ~ */
export const saveIdOf = (player: string, game: number) => (game > 1 ? `${player}~${game}` : player)
export const ownerOf = (id: string) => id.split('~')[0] ?? id
