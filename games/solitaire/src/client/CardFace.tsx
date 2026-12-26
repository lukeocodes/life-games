import { type Card, isRed, rankLabel, type Suit, suitOf } from '../game/cards'

const SHAPES: Record<Suit, string> = {
  spades:
    'M12 2c2.6 4 8.5 6.8 8.5 12a4.4 4.4 0 0 1-7.2 3.4c.1 2 .9 3.4 2.4 4.6H8.3c1.5-1.2 2.3-2.6 2.4-4.6A4.4 4.4 0 0 1 3.500 14C3.500 8.800 9.400 6 12 2z',
  hearts:
    'M12 21.500C8.500 17.200 2.500 13.300 2.500 8.200A5 5 0 0 1 12 6a5 5 0 0 1 9.500 2.200c0 5.100-6 9-9.500 13.300z',
  clubs:
    'M12 2a4.600 4.600 0 0 1 3.900 7.100 4.600 4.600 0 1 1-2.600 8.200c.1 2 .9 3.500 2.400 4.700H8.300c1.500-1.200 2.300-2.700 2.400-4.700a4.600 4.600 0 1 1-2.600-8.200A4.600 4.600 0 0 1 12 2z',
  diamonds:
    'M12 2c2.200 3.800 4.800 7 8 10-3.200 3-5.800 6.200-8 10-2.200-3.800-4.800-7-8-10 3.200-3 5.800-6.200 8-10z',
}

export const SuitMark = ({ suit, className }: { suit: Suit; className?: string }) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <path d={SHAPES[suit]} fill="currentColor" />
  </svg>
)

export const CardFace = ({ card }: { card: Card }) => (
  <span className={isRed(card) ? 'face red' : 'face'}>
    <span className="corner">
      <span className={rankLabel(card) === '10' ? 'rank ten' : 'rank'}>{rankLabel(card)}</span>
      <SuitMark suit={suitOf(card)} />
    </span>
    <SuitMark suit={suitOf(card)} className="pip" />
  </span>
)
