import type { LifeFrame } from '@life-games/life/frame'
import { useState } from 'react'
import type { Api } from './api'
import { Dialog } from './Dialog'
import { Leaderboard } from './Leaderboard'
import type { Ending } from './useGame'

const clock = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`

type Props = {
  life: LifeFrame
  api: Api
  ending: Ending
  dealing: 'no' | 'yes' | 'failed'
  onRetry: () => void
  onNewGame: () => void
}

export function Result({ life, api, ending, dealing, onRetry, onNewGame }: Props) {
  const [sharing, setSharing] = useState<'no' | 'open' | 'posted' | 'failed'>('no')

  const newGame = (
    <button
      type="button"
      className="button outline"
      disabled={dealing === 'yes'}
      onClick={onNewGame}
    >
      New game
    </button>
  )

  if (ending.state === 'saving') return <Dialog title="Saving your score…">{null}</Dialog>
  if (ending.state === 'failed')
    return (
      <Dialog title="Your score wasn’t saved">
        <p>Life didn’t answer. Your game is still here, so you can try again.</p>
        <div className="buttons">
          <button type="button" className="button" onClick={onRetry}>
            Try again
          </button>
          {newGame}
        </div>
      </Dialog>
    )

  const { score, won, seconds, saved } = ending.result
  const share = async () => {
    if (!saved) return
    setSharing('open')
    try {
      setSharing((await life.share(saved.id)) === 'posted' ? 'posted' : 'no')
    } catch {
      setSharing('failed')
    }
  }

  return (
    <Dialog title={saved?.isBest ? 'New high score' : won ? 'You won' : 'Game over'}>
      <p className="big">{score.toLocaleString()}</p>
      <p className="hint">
        {won && `Won in ${clock(seconds)}. `}
        {saved?.isBest
          ? saved.previousBest === null
            ? `Your first score puts you at number ${saved.rank}.`
            : `Up from ${saved.previousBest.toLocaleString()}. You’re number ${saved.rank}.`
          : saved && `Your best is still ${saved.best.toLocaleString()}.`}
      </p>
      <div className="buttons">
        {saved?.isBest && sharing !== 'posted' && (
          <button
            type="button"
            className="button main"
            disabled={sharing === 'open'}
            onClick={share}
          >
            Share on Life
          </button>
        )}
        {newGame}
      </div>
      <p className="hint status" role="status">
        {sharing === 'posted' && 'Shared on your profile.'}
        {sharing === 'failed' && 'Sharing didn’t work. Try again.'}
        {dealing === 'failed' && 'A new game couldn’t be dealt. Try again.'}
      </p>
      <Leaderboard api={api} key={ending.board} />
    </Dialog>
  )
}
