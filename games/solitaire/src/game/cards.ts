export const SUITS = ['spades', 'hearts', 'clubs', 'diamonds'] as const
export type Suit = (typeof SUITS)[number]

/** A card is a number from 0 to 51: suit × 13 + rank, where rank 0 is the ace. */
export type Card = number

export const suitIndex = (card: Card) => Math.floor(card / 13)
export const suitOf = (card: Card): Suit => SUITS[suitIndex(card)] as Suit
/** 1 for an ace, up to 13 for a king. */
export const rankOf = (card: Card) => (card % 13) + 1
export const isRed = (card: Card) => suitIndex(card) % 2 === 1

const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K']
const RANK_NAMES: Record<string, string> = { A: 'Ace', J: 'Jack', Q: 'Queen', K: 'King' }

export const rankLabel = (card: Card) => RANKS[card % 13] as string
export const cardName = (card: Card) => {
  const label = rankLabel(card)
  return `${RANK_NAMES[label] ?? label} of ${suitOf(card)}`
}
