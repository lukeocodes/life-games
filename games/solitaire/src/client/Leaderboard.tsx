import type { LeaderboardEntry, Player, Leaderboard as Scores } from '@life-games/life/server'
import { useEffect, useState } from 'react'
import type { Api } from './api'
import { hueOf } from './hue'

function Picture({ player }: { player: Player }) {
  const { displayName: name, username, avatarUrl: url } = player
  const [broken, setBroken] = useState(false)
  if (url && !broken)
    return <img className="picture" src={url} alt="" onError={() => setBroken(true)} />
  return (
    <span className={`picture hue-${hueOf(username)}`} aria-hidden="true">
      {[...name][0]?.toUpperCase()}
    </span>
  )
}

const Row = ({ entry, you }: { entry: LeaderboardEntry; you: boolean }) => (
  <li className={you ? 'you' : ''}>
    <span className="place">{entry.rank}</span>
    <Picture player={entry.player} />
    <span className="who">
      <span className="name">{you ? 'You' : entry.player.displayName}</span>
      <span className="handle">@{entry.player.username}</span>
    </span>
    <span className="points">{entry.score.toLocaleString()}</span>
  </li>
)

export function Leaderboard({ api }: { api: Api }) {
  const [scores, setScores] = useState<Scores | 'loading' | 'failed'>('loading')

  useEffect(() => {
    let gone = false
    api.leaderboard().then(
      (found) => !gone && setScores(found),
      () => !gone && setScores('failed'),
    )
    return () => {
      gone = true
    }
  }, [api])

  if (scores === 'loading') return <p className="hint">Loading the leaderboard…</p>
  if (scores === 'failed') return <p className="hint">The leaderboard can’t be loaded just now.</p>
  if (scores.entries.length === 0) return <p className="hint">No scores yet. Yours can be first.</p>

  const you = scores.you
  const shown = scores.entries.some(({ player }) => player.id === you?.player.id)
  return (
    <ol className="leaderboard">
      {scores.entries.map((entry) => (
        <Row key={entry.player.id} entry={entry} you={entry.player.id === you?.player.id} />
      ))}
      {you && !shown && <Row entry={you} you />}
    </ol>
  )
}
