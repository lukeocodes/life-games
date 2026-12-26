import { type Card, isRed, rankOf, suitIndex } from './cards.ts'
import { shuffle } from './shuffle.ts'

/**
 * Klondike, turning one card at a time. This file has no browser or server code in it:
 * the page plays with it, and the server replays the same moves with it before it
 * believes a score.
 */

export type Column = {
  /** Face down, bottom first. */
  down: readonly Card[]
  /** Face up, bottom first. */
  up: readonly Card[]
}

export type Game = {
  /** Face down. The next card to turn is last. */
  stock: readonly Card[]
  /** Face up. The card you can play is last. */
  waste: readonly Card[]
  /** How many cards are on each suit's pile, in the order of SUITS. */
  foundations: readonly number[]
  columns: readonly Column[]
  /** Points for moves. The time bonus is added at the end, by finalScore(). */
  points: number
}

/**
 * A move is a short string, so a whole game is a small list to send:
 *   d       turn a card from the stock
 *   r       turn the waste back over into the stock
 *   w>f     waste to its foundation
 *   w>3     waste to column 3
 *   2>f     top card of column 2 to its foundation
 *   2>5:4   the last 4 cards of column 2 to column 5
 *   f1>5    top of foundation 1 back to column 5
 * Columns run from 0 to 6, foundations from 0 to 3.
 */
export type Move = string

export const POINTS = {
  toFoundation: 10,
  wasteToColumn: 5,
  turnOver: 5,
  fromFoundation: -15,
  recycle: -100,
} as const

export function deal(seed: string): Game {
  const pack = shuffle(seed)
  const columns: Column[] = []
  for (let i = 0; i < 7; i++) {
    const cards = pack.splice(0, i + 1)
    columns.push({ down: cards.slice(0, -1), up: cards.slice(-1) })
  }
  return { stock: pack, waste: [], foundations: [0, 0, 0, 0], columns, points: 0 }
}

export const isWon = (game: Game) => game.foundations.every((count) => count === 13)

/** The card on top of a foundation, or undefined when it's empty. */
export function foundationTop(game: Game, suit: number): Card | undefined {
  const count = game.foundations[suit] ?? 0
  return count > 0 ? suit * 13 + count - 1 : undefined
}

const fitsFoundation = (game: Game, card: Card) =>
  game.foundations[suitIndex(card)] === rankOf(card) - 1

function fitsColumn(column: Column, card: Card): boolean {
  const top = column.up.at(-1)
  if (top === undefined) return column.down.length === 0 && rankOf(card) === 13
  return isRed(top) !== isRed(card) && rankOf(top) === rankOf(card) + 1
}

const score = (game: Game, change: number) => Math.max(0, game.points + change)

const withColumn = (game: Game, index: number, column: Column) =>
  game.columns.map((old, i) => (i === index ? column : old))

const withFoundation = (game: Game, card: Card, by: number) =>
  game.foundations.map((count, suit) => (suit === suitIndex(card) ? count + by : count))

/** Take cards off a column, and turn over the card they were covering. */
function take(column: Column, count: number): { column: Column; turned: boolean } {
  const up = column.up.slice(0, -count)
  const next = column.down.at(-1)
  if (up.length > 0 || next === undefined) return { column: { ...column, up }, turned: false }
  return { column: { down: column.down.slice(0, -1), up: [next] }, turned: true }
}

const MOVE = /^(?:d|r|w>(?:f|[0-6])|[0-6]>f|[0-6]>[0-6]:(?:[1-9]|1[0-3])|f[0-3]>[0-6])$/

/** The game after a move, or undefined when the rules don't allow it. */
export function play(game: Game, move: Move): Game | undefined {
  if (!MOVE.test(move)) return undefined

  if (move === 'd') {
    const card = game.stock.at(-1)
    if (card === undefined) return undefined
    return { ...game, stock: game.stock.slice(0, -1), waste: [...game.waste, card] }
  }

  if (move === 'r') {
    if (game.stock.length > 0 || game.waste.length === 0) return undefined
    return {
      ...game,
      stock: [...game.waste].reverse(),
      waste: [],
      points: score(game, POINTS.recycle),
    }
  }

  const [from, to] = move.split('>') as [string, string]

  if (from === 'w') {
    const card = game.waste.at(-1)
    if (card === undefined) return undefined
    const waste = game.waste.slice(0, -1)
    if (to === 'f') {
      if (!fitsFoundation(game, card)) return undefined
      return {
        ...game,
        waste,
        foundations: withFoundation(game, card, 1),
        points: score(game, POINTS.toFoundation),
      }
    }
    const column = game.columns[Number(to)] as Column
    if (!fitsColumn(column, card)) return undefined
    return {
      ...game,
      waste,
      columns: withColumn(game, Number(to), { ...column, up: [...column.up, card] }),
      points: score(game, POINTS.wasteToColumn),
    }
  }

  if (from.startsWith('f')) {
    const card = foundationTop(game, Number(from.slice(1)))
    const column = game.columns[Number(to)] as Column
    if (card === undefined || !fitsColumn(column, card)) return undefined
    return {
      ...game,
      foundations: withFoundation(game, card, -1),
      columns: withColumn(game, Number(to), { ...column, up: [...column.up, card] }),
      points: score(game, POINTS.fromFoundation),
    }
  }

  const source = game.columns[Number(from)] as Column

  if (to === 'f') {
    const card = source.up.at(-1)
    if (card === undefined || !fitsFoundation(game, card)) return undefined
    const { column, turned } = take(source, 1)
    return {
      ...game,
      foundations: withFoundation(game, card, 1),
      columns: withColumn(game, Number(from), column),
      points: score(game, POINTS.toFoundation + (turned ? POINTS.turnOver : 0)),
    }
  }

  const [target, count] = to.split(':').map(Number) as [number, number]
  if (target === Number(from) || count > source.up.length) return undefined
  const cards = source.up.slice(-count)
  const destination = game.columns[target] as Column
  if (!fitsColumn(destination, cards[0] as Card)) return undefined
  const { column, turned } = take(source, count)
  const moved = {
    ...game,
    columns: withColumn(game, Number(from), column),
    points: score(game, turned ? POINTS.turnOver : 0),
  }
  return {
    ...moved,
    columns: withColumn(moved, target, { ...destination, up: [...destination.up, ...cards] }),
  }
}

/** Play a whole game from its seed. Undefined when any move breaks the rules. */
export function replay(seed: string, moves: readonly Move[]): Game | undefined {
  let game: Game | undefined = deal(seed)
  for (const move of moves) {
    game = play(game, move)
    if (!game) return undefined
  }
  return game
}

/** A faster win than this earns no more, so there's nothing to gain from a script. */
export const FASTEST_WIN_SECONDS = 60

/** Points for moves, and for a win a bonus of 700,000 shared out over the seconds it took. */
export function finalScore(game: Game, seconds: number): number {
  if (!isWon(game)) return game.points
  return game.points + Math.floor(700_000 / Math.max(FASTEST_WIN_SECONDS, seconds))
}

export type Source = { pile: 'waste' } | { pile: 'foundation'; suit: number } | ColumnSource
type ColumnSource = { pile: 'column'; column: number; count: number }
export type Target = { pile: 'foundation' } | { pile: 'column'; column: number }

/** The move that takes cards from one place to another. It may not be allowed. */
export function moveBetween(from: Source, to: Target): Move {
  const target = to.pile === 'foundation' ? 'f' : String(to.column)
  if (from.pile === 'waste') return `w>${target}`
  if (from.pile === 'foundation') return `f${from.suit}>${target}`
  if (to.pile === 'column') return `${from.column}>${target}:${from.count}`
  // Only one card at a time goes to a foundation.
  return from.count === 1 ? `${from.column}>f` : ''
}

/** Where a tapped card goes: its foundation if it fits, or else the best column. */
export function bestMove(game: Game, from: Source): Move | undefined {
  const allowed = (move: Move) => play(game, move) !== undefined
  if (from.pile !== 'foundation') {
    const up = moveBetween(from, { pile: 'foundation' })
    if (allowed(up)) return up
  }
  const columns = game.columns
    .map((column, index) => ({ column, index }))
    // A column with cards first, so a king doesn't take an empty one from another empty one.
    .sort((a, b) => Number(b.column.up.length > 0) - Number(a.column.up.length > 0))
  for (const { index } of columns) {
    const move = moveBetween(from, { pile: 'column', column: index })
    if (allowed(move) && !isPointless(game, move)) return move
  }
  return undefined
}

/** A king that already sits on an empty column gains nothing from another one. */
function isPointless(game: Game, move: Move): boolean {
  const parts = /^(\d)>(\d):(\d+)$/.exec(move)
  if (!parts) return false
  const source = game.columns[Number(parts[1])] as Column
  const target = game.columns[Number(parts[2])] as Column
  return target.up.length === 0 && source.down.length === 0 && source.up.length === Number(parts[3])
}

/** A move worth trying, or undefined when only undoing or dealing again is left. */
export function hint(game: Game): Move | undefined {
  const allowed = (move: Move) => play(game, move) !== undefined

  const toFoundation = ['w>f', ...game.columns.map((_, i) => `${i}>f`)].find(allowed)
  if (toFoundation) return toFoundation

  // Moves that turn a card over or empty a column.
  for (const [i, column] of game.columns.entries()) {
    if (column.up.length === 0) continue
    const move = bestMove(game, { pile: 'column', column: i, count: column.up.length })
    if (move) return move
  }

  const fromWaste = bestMove(game, { pile: 'waste' })
  if (fromWaste) return fromWaste

  // Turning cards only helps if one of them can be played somewhere.
  const hidden = [...game.stock, ...game.waste.slice(0, -1)]
  const useful = hidden.some(
    (card) => fitsFoundation(game, card) || game.columns.some((column) => fitsColumn(column, card)),
  )
  if (!useful) return undefined
  return game.stock.length > 0 ? 'd' : 'r'
}

/** With every card face up and the stock used, the rest is only tidying: finish it. */
export const canFinish = (game: Game) =>
  !isWon(game) &&
  game.stock.length === 0 &&
  game.waste.length <= 1 &&
  game.columns.every((column) => column.down.length === 0)

/** The moves that finish a game canFinish() says yes to. */
export function finish(game: Game): Move[] {
  const moves: Move[] = []
  let now = game
  while (!isWon(now)) {
    const move = ['w>f', ...now.columns.map((_, i) => `${i}>f`)].find((m) => play(now, m))
    if (!move) break
    now = play(now, move) as Game
    moves.push(move)
  }
  return moves
}
