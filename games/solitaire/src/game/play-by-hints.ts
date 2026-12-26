import { canFinish, deal, finish, type Game, hint, isWon, type Move, play } from './klondike.ts'

/** For tests: play by the hints, giving up when they run out or go round in circles. */
export function playByHints(seed: string): { game: Game; moves: Move[] } {
  let game = deal(seed)
  const moves: Move[] = []
  while (!isWon(game) && moves.length < 600) {
    const next = canFinish(game) ? finish(game) : [hint(game)]
    if (next[0] === undefined) break
    for (const move of next as Move[]) {
      const after = play(game, move)
      if (!after) throw new Error(`The hint ${move} breaks the rules`)
      game = after
      moves.push(move)
    }
  }
  return { game, moves }
}
