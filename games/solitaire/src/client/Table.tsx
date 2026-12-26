import type { LifeFrame } from '@life-games/life/frame'
import type { Player } from '@life-games/life/server'
import { type CSSProperties, useEffect, useState } from 'react'
import { hint, type Move } from '../game/klondike'
import type { Api } from './api'
import { Board } from './Board'
import { CardFace } from './CardFace'
import { Dialog } from './Dialog'
import { Leaderboard } from './Leaderboard'
import { Result } from './Result'
import type { SavedGame } from './saved'
import { useGame } from './useGame'

/** The king of spades, the queen of hearts and the jack of clubs. */
const HAND = [12, 24, 36]

function Clock({ startedAt, stopped }: { startedAt: number; stopped: boolean }) {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    if (stopped) return
    setNow(Date.now())
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [stopped])
  const seconds = Math.max(0, Math.floor((now - startedAt) / 1000))
  const [h, m, s] = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
  const two = (n: number) => String(n).padStart(2, '0')
  return <>{h > 0 ? `${h}:${two(m)}:${two(s)}` : `${m}:${two(s)}`}</>
}

type Props = { life: LifeFrame; api: Api; you: Player; found: SavedGame | undefined }

export function Table({ life, api, you, found }: Props) {
  const table = useGame(api, you.id, found)
  const { game, locked, ending, dealing } = table
  const [open, setOpen] = useState<'leaderboard' | 'end'>()
  const [help, setHelp] = useState<{ move: Move | undefined }>()

  // The game can go while a dialog is open, if another tab ends it.
  const playing = game !== undefined
  useEffect(() => {
    if (!playing) setOpen(undefined)
  }, [playing])

  const makeMove = (move: Move) => {
    setHelp(undefined)
    table.move(move)
  }
  const undo = () => {
    setHelp(undefined)
    table.undo()
  }
  const endGame = () => {
    setOpen(undefined)
    setHelp(undefined)
    table.end()
  }

  if (!game)
    return (
      <main className="start">
        <div className="hand" aria-hidden="true">
          {HAND.map((card, i) => (
            <span key={card} style={{ '--turn': i - 1 } as CSSProperties}>
              <CardFace card={card} />
            </span>
          ))}
        </div>
        <h1>Solitaire</h1>
        <p>
          Sort the pack into four suits, ace to king. You score for every card you place, and a
          quick win scores most.
        </p>
        <button
          type="button"
          className="button main"
          disabled={dealing === 'yes'}
          onClick={table.newGame}
        >
          Deal
        </button>
        {table.endedElsewhere && <p role="status">That game ended in another tab.</p>}
        {dealing === 'failed' && <p role="status">The cards couldn’t be dealt. Try again.</p>}
        <section className="panel">
          <h2>Leaderboard</h2>
          <Leaderboard api={api} />
        </section>
      </main>
    )

  return (
    <main className="table">
      <header>
        <dl>
          <div>
            <dt>Score</dt>
            <dd>{game.points}</dd>
          </div>
          <div>
            <dt>Time</dt>
            <dd>
              <Clock startedAt={table.startedAt} stopped={ending !== undefined} />
            </dd>
          </div>
        </dl>
        <nav>
          <button
            type="button"
            className="button outline"
            disabled={locked || table.moves === 0}
            onClick={undo}
          >
            Undo
          </button>
          <button
            type="button"
            className="button outline"
            disabled={locked}
            onClick={() => setHelp({ move: hint(game) })}
          >
            Hint
          </button>
          <button type="button" className="button outline" onClick={() => setOpen('leaderboard')}>
            Leaderboard
          </button>
          <button
            type="button"
            className="button outline"
            disabled={locked}
            onClick={() => setOpen('end')}
          >
            End game
          </button>
        </nav>
      </header>

      <Board game={game} locked={locked} hinted={help?.move} onMove={makeMove} />
      <p className="notice" role="status">
        {help && !help.move && 'No good moves left. Undo a few, or end the game.'}
      </p>

      {open === 'leaderboard' && (
        <Dialog title="Leaderboard" onClose={() => setOpen(undefined)}>
          <Leaderboard api={api} />
          <div className="buttons">
            <button type="button" className="button" onClick={() => setOpen(undefined)}>
              Back to the game
            </button>
          </div>
        </Dialog>
      )}
      {open === 'end' && (
        <Dialog title="End this game?" onClose={() => setOpen(undefined)}>
          <p>Your score of {game.points} will count, and you can deal a new game.</p>
          <div className="buttons">
            <button type="button" className="button" onClick={() => setOpen(undefined)}>
              Keep playing
            </button>
            <button type="button" className="button outline" onClick={endGame}>
              End game
            </button>
          </div>
        </Dialog>
      )}
      {ending && (
        <Result
          life={life}
          api={api}
          ending={ending}
          dealing={dealing}
          onRetry={table.end}
          onNewGame={table.newGame}
        />
      )}
    </main>
  )
}
