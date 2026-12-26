import { FrameError, type LifeFrame } from '@life-games/life/frame'
import type { Player } from '@life-games/life/server'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { Api } from './api'
import { Message } from './Message'
import { load } from './saved'
import { Table } from './Table'

type Entry = { state: 'waiting' } | { state: 'refused'; why: string } | { state: 'in'; you: Player }

const WHY: Record<string, { title: string; text: string }> = {
  access_denied: {
    title: 'Solitaire needs your permission',
    text: 'It uses your Life name and picture for the leaderboard, and saves your scores.',
  },
  login_required: { title: 'Sign in to Life to play', text: 'Then come back to this page.' },
}
const PROBLEM = { title: 'Solitaire can’t reach Life', text: 'Try again in a moment.' }

export function App({ life, api }: { life: LifeFrame; api: Api }) {
  const [entry, setEntry] = useState<Entry>({ state: 'waiting' })
  const started = useRef(false)

  const enter = useCallback(async () => {
    setEntry({ state: 'waiting' })
    try {
      setEntry({ state: 'in', you: await api.signIn() })
    } catch (error) {
      setEntry({ state: 'refused', why: error instanceof FrameError ? error.code : 'problem' })
    }
  }, [api])

  useEffect(() => {
    if (started.current) return
    started.current = true
    enter()
  }, [enter])

  if (entry.state === 'waiting') return <Message title="Shuffling…" />
  if (entry.state === 'refused') {
    const { title, text } = WHY[entry.why] ?? PROBLEM
    return (
      <Message title={title}>
        <p className="hint">{text}</p>
        <button type="button" className="button" onClick={enter}>
          Try again
        </button>
      </Message>
    )
  }
  return <Table life={life} api={api} you={entry.you} found={load(entry.you.id)} />
}
