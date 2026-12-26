import { Back, Court } from '@life-games/art/cards'
import { type Card, isRed, rankLabel, rankOf, type Suit, suitOf } from '../game/cards'
import { SHAPES } from './suits'

export const SuitMark = ({ suit, className }: { suit: Suit; className?: string }) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <path d={SHAPES[suit]} fill="currentColor" />
  </svg>
)

const COURT = { 11: 'jack', 12: 'queen', 13: 'king' } as const

export function CardFace({ card }: { card: Card }) {
  const court = COURT[rankOf(card) as keyof typeof COURT]
  return (
    <span className={isRed(card) ? 'face red' : 'face'}>
      <span className="corner">
        <span className={rankLabel(card) === '10' ? 'rank ten' : 'rank'}>{rankLabel(card)}</span>
        <SuitMark suit={suitOf(card)} />
      </span>
      {rankOf(card) > 10 ? (
        <Court className="court" rank={court} suit={suitOf(card)} shape={SHAPES[suitOf(card)]} />
      ) : (
        <SuitMark suit={suitOf(card)} className="pip" />
      )}
    </span>
  )
}

export const CardBack = () => (
  <span className="back">
    <Back />
  </span>
)
