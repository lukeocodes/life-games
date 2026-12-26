import { useCallback, useEffect, useRef, useState } from 'react'
import { canFinish, deal, finish, type Game, isWon, type Move, play } from '../game/klondike'
import type { Finished } from '../server/app'
import type { Api } from './api'
import { forget, load, onElsewhere, type SavedGame, save } from './saved'

type Playing = {
  saved: SavedGame
  /** Every position so far, so undo is one step back. */
  history: Game[]
}

export type Ending =
  { state: 'saving' } | { state: 'failed' } | { state: 'done'; result: Finished; board: number }

export function restore(saved: SavedGame): Playing | undefined {
  try {
    const history = [deal(saved.seed)]
    for (const move of saved.moves) {
      const next = play(history.at(-1) as Game, move)
      if (!next) return undefined
      history.push(next)
    }
    return { saved, history }
  } catch {
    return undefined
  }
}

const FINISHING_MS = 70

export function useGame(api: Api, playerId: string, found: SavedGame | undefined) {
  const [playing, setPlaying] = useState<Playing | undefined>(() => found && restore(found))
  const [ending, setEnding] = useState<Ending>()
  const [dealing, setDealing] = useState<'no' | 'yes' | 'failed'>('no')
  const [endedElsewhere, setEndedElsewhere] = useState(false)
  const games = useRef(0)

  const game = playing?.history.at(-1)
  const won = game !== undefined && isWon(game)
  const finishing = game !== undefined && canFinish(game)

  const newGame = useCallback(async () => {
    setDealing('yes')
    try {
      const { deal: note, seed } = await api.deal()
      const saved = { playerId, deal: note, seed, startedAt: Date.now(), moves: [] }
      save(saved)
      setPlaying({ saved, history: [deal(seed)] })
      setEnding(undefined)
      setEndedElsewhere(false)
      setDealing('no')
    } catch {
      setDealing('failed')
    }
  }, [api, playerId])

  const change = useCallback((next: (now: Playing) => Playing | undefined) => {
    setPlaying((now) => {
      const after = now && next(now)
      if (!after) return now
      save(after.saved)
      return after
    })
  }, [])

  const move = useCallback(
    (made: Move) =>
      change(({ saved, history }) => {
        const next = play(history.at(-1) as Game, made)
        return (
          next && {
            saved: { ...saved, moves: [...saved.moves, made] },
            history: [...history, next],
          }
        )
      }),
    [change],
  )

  const undo = useCallback(
    () =>
      change(({ saved, history }) =>
        history.length > 1
          ? { saved: { ...saved, moves: saved.moves.slice(0, -1) }, history: history.slice(0, -1) }
          : undefined,
      ),
    [change],
  )

  const saved = playing?.saved
  /** Send the moves to be scored. Safe to call again if it fails. */
  const end = useCallback(async () => {
    if (!saved) return
    setEnding({ state: 'saving' })
    try {
      const result = await api.finish(saved.deal, saved.moves)
      forget()
      games.current += 1
      setEnding({ state: 'done', result, board: games.current })
    } catch {
      setEnding({ state: 'failed' })
    }
  }, [api, saved])

  // Two tabs share one saved game, so they show the same one. Otherwise a tab left behind
  // would save a finished game again. A tab that is ending or playing out its game carries on.
  useEffect(() => {
    if (ending) return
    return onElsewhere(() => {
      const theirs = load(playerId)
      if (finishing && theirs?.deal === saved?.deal) return
      setPlaying(theirs && restore(theirs))
      setEndedElsewhere(!theirs && saved !== undefined)
    })
  }, [ending, finishing, playerId, saved])

  // Nothing is left to decide, so play the rest out.
  useEffect(() => {
    if (!game || !finishing || ending) return
    const next = finish(game)[0]
    if (!next) return
    const timer = setTimeout(() => move(next), FINISHING_MS)
    return () => clearTimeout(timer)
  }, [game, finishing, ending, move])

  useEffect(() => {
    if (won && !ending) end()
  }, [won, ending, end])

  return {
    game,
    startedAt: saved?.startedAt ?? 0,
    moves: saved?.moves.length ?? 0,
    locked: finishing || won || ending !== undefined,
    ending,
    dealing,
    endedElsewhere,
    newGame,
    move,
    undo,
    end,
  }
}
