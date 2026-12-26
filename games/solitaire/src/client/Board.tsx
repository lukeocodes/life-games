import {
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  useMemo,
  useRef,
  useState,
} from 'react'
import { type Card, cardName, SUITS } from '../game/cards'
import {
  bestMove,
  type Game,
  type Move,
  moveBetween,
  play,
  type Source,
  type Target,
} from '../game/klondike'
import { CardBack, CardFace, SuitMark } from './CardFace'
import { carried, FOUNDATION_X, layout, type Place, STOCK_X, targetsNear, WASTE_X } from './layout'

type Drag = {
  source: Source
  place: Place
  cards: Card[]
  startX: number
  startY: number
  dx: number
  dy: number
  /** A press only becomes a drag once it has moved a little. */
  moving: boolean
}

const at = (x: number, y: number) => ({ '--x': x, '--y': y }) as CSSProperties
const FAR_ENOUGH = 6

type Props = {
  game: Game
  locked: boolean
  /** Cards to point at for a hint. */
  hinted: Move | undefined
  onMove: (move: Move) => void
}

/** The cards a hint is about, or 'stock'. */
function hintedCards(places: Place[], move: Move | undefined): Card[] | 'stock' {
  if (!move) return []
  if (move === 'd' || move === 'r') return 'stock'
  const from = move[0] as string
  const count = Number(move.split(':')[1] ?? 1)
  const source: Source =
    from === 'w' ? { pile: 'waste' } : { pile: 'column', column: Number(from), count }
  return carried(places, source)
}

export function Board({ game, locked, hinted, onMove }: Props) {
  const board = useRef<HTMLElement>(null)
  const [drag, setDrag] = useState<Drag>()
  const [refused, setRefused] = useState<Card>()
  const places = useMemo(() => layout(game), [game])
  const pointed = hintedCards(places, hinted)

  const stockMove: Move = game.stock.length > 0 ? 'd' : 'r'
  const canTurn = !locked && (game.stock.length > 0 || game.waste.length > 0)

  /** Play the first of these that the rules allow. */
  const tryMoves = (source: Source, targets: Target[]) => {
    const move = targets.map((to) => moveBetween(source, to)).find((m) => play(game, m))
    if (move) onMove(move)
    return move !== undefined
  }

  const tap = (place: Place) => {
    if (locked || !place.source) return
    const move = bestMove(game, place.source)
    if (move) onMove(move)
    else setRefused(place.card)
  }

  const pickUp = (event: PointerEvent, place: Place) => {
    if (locked || !place.source || event.button !== 0 || drag) return
    event.currentTarget.setPointerCapture(event.pointerId)
    setDrag({
      source: place.source,
      place,
      cards: carried(places, place.source),
      startX: event.clientX,
      startY: event.clientY,
      dx: 0,
      dy: 0,
      moving: false,
    })
  }

  const carry = (event: PointerEvent) => {
    if (!drag) return
    const dx = event.clientX - drag.startX
    const dy = event.clientY - drag.startY
    setDrag({ ...drag, dx, dy, moving: drag.moving || Math.hypot(dx, dy) > FAR_ENOUGH })
  }

  const putDown = () => {
    if (!drag) return
    setDrag(undefined)
    if (!drag.moving) return tap(drag.place)
    const card = board.current?.querySelector<HTMLElement>('.card')
    const across = board.current?.querySelector<HTMLElement>('.measure')
    if (!card || !across) return
    const x = drag.place.x + drag.dx / across.offsetWidth
    const y = drag.place.y + drag.dy / card.offsetHeight
    const { source } = drag
    const targets = targetsNear(game, x, y).filter(
      (to) => !(source.pile === 'column' && to.pile === 'column' && to.column === source.column),
    )
    tryMoves(source, targets)
  }

  // Enter plays the best move for a card. A column's number or F says where to put it.
  const press = (event: KeyboardEvent, place: Place) => {
    if (locked || !place.source || event.ctrlKey || event.metaKey || event.altKey) return
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      tap(place)
    } else if (event.key.toLowerCase() === 'f') {
      tryMoves(place.source, [{ pile: 'foundation' }])
    } else if (/^[1-7]$/.test(event.key)) {
      tryMoves(place.source, [{ pile: 'column', column: Number(event.key) - 1 }])
    }
  }

  return (
    <section className="board" ref={board} aria-label="Cards">
      <span className="measure" aria-hidden="true" />
      <button
        type="button"
        className={pointed === 'stock' ? 'slot stock hinted' : 'slot stock'}
        style={at(STOCK_X, 0)}
        disabled={!canTurn}
        onClick={() => onMove(stockMove)}
        aria-label={
          game.stock.length > 0 ? `Turn a card. ${game.stock.length} left` : 'Turn the pile over'
        }
      >
        {game.stock.length === 0 && (
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path
              d="M19 12a7 7 0 1 1-2-5m2.500-3v4h-4"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        )}
      </button>
      <span className="slot" style={at(WASTE_X, 0)} />
      {SUITS.map((suit, i) => (
        <span className="slot" key={suit} style={at(FOUNDATION_X + i, 0)}>
          <SuitMark suit={suit} />
        </span>
      ))}
      {game.columns.map((_, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: a column is its place on the table
        <span className="slot" key={i} style={at(i, 1.12)} />
      ))}

      {places.map((place) => {
        const { card, faceUp, source } = place
        const held = drag?.moving && drag.cards.includes(card)
        const className = [
          'card',
          faceUp ? 'up' : 'down',
          held && 'held',
          source && !locked && 'playable',
          refused === card && 'refused',
          Array.isArray(pointed) && pointed.includes(card) && 'hinted',
        ]
          .filter(Boolean)
          .join(' ')
        const style = {
          ...at(place.x, place.y),
          zIndex: place.z + (held ? 200 : 1),
          ...(held ? { '--dx': `${drag.dx}px`, '--dy': `${drag.dy}px` } : {}),
        } as CSSProperties
        if (!source) {
          return (
            <span key={card} className={className} style={style} aria-hidden="true">
              <span className="sides">
                <CardBack />
                {faceUp && <CardFace card={card} />}
              </span>
            </span>
          )
        }
        return (
          <button
            key={card}
            type="button"
            className={className}
            style={style}
            aria-label={`${cardName(card)}, ${place.label}`}
            aria-disabled={locked}
            onPointerDown={(event) => pickUp(event, place)}
            onPointerMove={carry}
            onPointerUp={putDown}
            onPointerCancel={() => setDrag(undefined)}
            onKeyDown={(event) => press(event, place)}
            onAnimationEnd={() => setRefused(undefined)}
          >
            <span className="sides">
              <CardBack />
              <CardFace card={card} />
            </span>
          </button>
        )
      })}
    </section>
  )
}
