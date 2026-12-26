import { expect, it } from 'vitest'
import { deal, type Game, play } from '../game/klondike'
import { carried, layout, targetsNear } from './layout'

const game = deal('00112233445566778899aabbccddeeff')

it('places every card once, and lets you pick up only the ones you may', () => {
  const places = layout(game)
  expect(new Set(places.map((p) => p.card)).size).toBe(52)
  expect(places.filter((p) => p.source)).toHaveLength(7)
  const turned = layout(play(play(game, 'd') as Game, 'd') as Game)
  expect(turned.filter((p) => p.source?.pile === 'waste')).toHaveLength(1)
})

it('carries a card with everything on top of it', () => {
  const run: Game = {
    ...game,
    columns: game.columns.map((c, i) => (i === 2 ? { down: [], up: [12, 24, 10] } : c)),
  }
  const places = layout(run)
  expect(carried(places, { pile: 'column', column: 2, count: 2 })).toEqual([24, 10])
  expect(carried(places, { pile: 'column', column: 2, count: 3 })).toEqual([12, 24, 10])
})

it('keeps the longest column on the table', () => {
  const up = Array.from({ length: 13 }, (_, i) => 12 - i)
  const long: Game = {
    ...game,
    columns: game.columns.map((c, i) => (i === 6 ? { down: c.down, up } : c)),
  }
  expect(Math.max(...layout(long).map((p) => p.y))).toBeLessThan(3.23)
})

it('finds the pile a card was dropped on', () => {
  expect(targetsNear(game, 3.3, 1.5)[0]).toEqual({ pile: 'column', column: 3 })
  expect(targetsNear(game, 3.1, 0.1)[0]).toEqual({ pile: 'foundation' })
  expect(targetsNear(game, 9, 9)).toEqual([])
})
