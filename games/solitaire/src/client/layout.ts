import type { Card } from '../game/cards'
import { foundationTop, type Game, type Source, type Target } from '../game/klondike'

/** Where a card is on the table. x is in columns, y in card heights. */
export type Place = {
  card: Card
  x: number
  y: number
  z: number
  faceUp: boolean
  /** What moves when you pick this card up, if you can. */
  source?: Source
  label: string
}

/** Where the piles along the top sit, by column. */
export const STOCK_X = 0
export const WASTE_X = 1
export const FOUNDATION_X = 3

const TOP_ROW = 1.12
const DOWN_STEP = 0.1
const UP_STEP = 0.3
/** How far the top card of a column may sit below the first, before its cards bunch up. */
const LONGEST = 2.1

export function columnSteps(down: number, up: number): number {
  if (up < 2) return UP_STEP
  return Math.min(UP_STEP, (LONGEST - down * DOWN_STEP) / (up - 1))
}

export function layout(game: Game): Place[] {
  const places: Place[] = []

  game.stock.forEach((card, z) => {
    places.push({ card, x: STOCK_X, y: 0, z, faceUp: false, label: 'stock' })
  })
  game.waste.forEach((card, z) => {
    const top = z === game.waste.length - 1
    places.push({
      card,
      x: WASTE_X,
      y: 0,
      z,
      faceUp: true,
      label: 'waste',
      ...(top ? { source: { pile: 'waste' } } : {}),
    })
  })
  game.foundations.forEach((count, suit) => {
    for (let i = 0; i < count; i++) {
      const card = suit * 13 + i
      const top = card === foundationTop(game, suit)
      places.push({
        card,
        x: FOUNDATION_X + suit,
        y: 0,
        z: i,
        faceUp: true,
        label: 'foundation',
        ...(top ? { source: { pile: 'foundation', suit } } : {}),
      })
    }
  })
  game.columns.forEach(({ down, up }, x) => {
    const label = `column ${x + 1}`
    down.forEach((card, z) => {
      places.push({ card, x, y: TOP_ROW + z * DOWN_STEP, z, faceUp: false, label })
    })
    const step = columnSteps(down.length, up.length)
    up.forEach((card, i) => {
      places.push({
        card,
        x,
        y: TOP_ROW + down.length * DOWN_STEP + i * step,
        z: down.length + i,
        faceUp: true,
        label,
        source: { pile: 'column', column: x, count: up.length - i },
      })
    })
  })
  // In card order, so an element stays put in the page and only its position changes.
  return places.sort((a, b) => a.card - b.card)
}

/** The cards that travel with this one, itself first. */
export function carried(places: Place[], source: Source): Card[] {
  if (source.pile !== 'column')
    return places.filter((p) => p.source && samePile(p.source, source)).map((p) => p.card)
  return places
    .filter((p) => p.source?.pile === 'column' && samePile(p.source, source))
    .filter((p) => (p.source as { count: number }).count <= source.count)
    .sort((a, b) => a.z - b.z)
    .map((p) => p.card)
}

const samePile = (a: Source, b: Source) =>
  a.pile === b.pile &&
  (a.pile !== 'column' || a.column === (b as { column: number }).column) &&
  (a.pile !== 'foundation' || a.suit === (b as { suit: number }).suit)

/** Where a card dropped here would go, nearest first. Both are in the units of Place. */
export function targetsNear(game: Game, x: number, y: number): Target[] {
  const spots: { target: Target; x: number; y: number }[] = game.columns.map((column, i) => {
    const length = column.down.length + column.up.length
    const last = TOP_ROW + Math.min(LONGEST, Math.max(0, length - 1) * UP_STEP)
    // Anywhere beside the column counts, not only its last card.
    return { target: { pile: 'column', column: i }, x: i, y: Math.min(Math.max(y, TOP_ROW), last) }
  })
  for (let suit = 0; suit < 4; suit++)
    spots.push({ target: { pile: 'foundation' }, x: FOUNDATION_X + suit, y: 0 })
  return spots
    .map((spot) => ({ ...spot, across: Math.abs(spot.x - x), away: Math.abs(spot.y - y) }))
    .filter(({ across, away }) => across < 0.8 && away < 0.8)
    .sort((a, b) => a.across + a.away - (b.across + b.away))
    .map(({ target }) => target)
}
