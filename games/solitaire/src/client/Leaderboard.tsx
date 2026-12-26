import type { LeaderboardEntry, Leaderboard as Scores } from '@life-games/life/server'
import { useEffect, useState } from 'react'
import type { Api } from './api'

function Picture({ name, url }: { name: string; url: string | null }) {
  const [broken, setBroken] = useState(false)
  if (url && !broken)
    return <img className="picture" src={url} alt="" onError={() => setBroken(true)} />
  return (
    <span className="picture" aria-hidden="true">
      {[...name][0]?.toUpperCase()}
    </span>
  )
}

const Row = ({ entry, you }: { entry: LeaderboardEntry; you: boolean }) => (
  <li className={you ? 'you' : ''}>
    <span className="place">{entry.rank}</span>
    <Picture name={entry.player.displayName} url={entry.player.avatarUrl} />
    <span className="who">
      <b>{you ? 'You' : entry.player.displayName}</b>
      <span>@{entry.player.username}</span>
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

  if (scores === 'loading') return <p className="quiet">Loading the leaderboard…</p>
  if (scores === 'failed') return <p className="quiet">The leaderboard can’t be loaded just now.</p>
  if (scores.entries.length === 0)
    return <p className="quiet">No scores yet. Yours can be first.</p>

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
