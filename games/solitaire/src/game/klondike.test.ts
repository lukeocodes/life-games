import { describe, expect, it } from 'vitest'
import { cardName, isRed, rankOf } from './cards'
import {
  bestMove,
  canFinish,
  deal,
  finalScore,
  finish,
  type Game,
  hint,
  isWon,
  type Move,
  moveBetween,
  play,
  replay,
} from './klondike'
import { shuffle } from './shuffle'

const SEED = '00112233445566778899aabbccddeeff'
const S = 0
const H = 13
const C = 26
const D = 39
/** ace is 1, king is 13 */
const card = (suit: number, rank: number) => suit + rank - 1

const empty: Game = {
  stock: [],
  waste: [],
  foundations: [0, 0, 0, 0],
  columns: Array.from({ length: 7 }, () => ({ down: [], up: [] })),
  points: 0,
}
const table = (change: Partial<Game>, columns: Partial<Game['columns'][number]>[] = []): Game => ({
  ...empty,
  ...change,
  columns: empty.columns.map((column, i) => ({ ...column, ...columns[i] })),
})

const cardsIn = (game: Game) => [
  ...game.stock,
  ...game.waste,
  ...game.columns.flatMap((column) => [...column.down, ...column.up]),
  ...game.foundations.flatMap((count, suit) =>
    Array.from({ length: count }, (_, i) => suit * 13 + i),
  ),
]

describe('shuffling and dealing', () => {
  it('deals a full pack, the same way for the same seed', () => {
    const game = deal(SEED)
    expect(cardsIn(game).sort((a, b) => a - b)).toEqual(Array.from({ length: 52 }, (_, i) => i))
    expect(game.columns.map((c) => c.down.length)).toEqual([0, 1, 2, 3, 4, 5, 6])
    expect(game.columns.every((c) => c.up.length === 1)).toBe(true)
    expect(game.stock).toHaveLength(24)
    expect(deal(SEED)).toEqual(game)
  })

  it('never changes what a seed deals, or a game in progress would break on a deploy', () => {
    expect(shuffle(SEED).slice(0, 8)).toMatchInlineSnapshot(`
      [
        31,
        10,
        9,
        28,
        13,
        19,
        32,
        37,
      ]
    `)
  })

  it('puts each card in each place about equally often', () => {
    const first = new Array<number>(52).fill(0)
    for (let i = 0; i < 5200; i++) {
      const top = shuffle(i.toString(16).padStart(32, '0'))[0] as number
      first[top] = (first[top] ?? 0) + 1
    }
    expect(Math.min(...first)).toBeGreaterThan(50)
    expect(Math.max(...first)).toBeLessThan(150)
  })

  it('refuses a seed that is not one', () => {
    expect(() => shuffle('hello')).toThrow()
  })

  it('names cards', () => {
    expect(cardName(card(H, 1))).toBe('Ace of hearts')
    expect(cardName(card(C, 10))).toBe('10 of clubs')
    expect(isRed(card(D, 5))).toBe(true)
    expect(isRed(card(S, 5))).toBe(false)
  })
})

describe('moves', () => {
  it('turns the stock, and turns the waste back over in the same order for 100 points', () => {
    let game: Game = { ...deal(SEED), points: 130 }
    const stock = game.stock
    expect(play(game, 'r')).toBeUndefined()
    for (let i = 0; i < 24; i++) game = play(game, 'd') as Game
    expect(play(game, 'd')).toBeUndefined()
    game = play(game, 'r') as Game
    expect(game.stock).toEqual(stock)
    expect(game.points).toBe(30)
  })

  it('never goes below nothing', () => {
    expect(play(table({ waste: [card(S, 4)], points: 40 }), 'r')?.points).toBe(0)
  })

  it('builds columns down in alternating colours', () => {
    const game = table({ waste: [card(H, 6)] }, [
      { up: [card(S, 7)] },
      { up: [card(D, 7)] },
      { up: [card(C, 8)] },
      {},
    ])
    expect(play(game, 'w>0')?.points).toBe(5)
    expect(play(game, 'w>1')).toBeUndefined()
    expect(play(game, 'w>2')).toBeUndefined()
    expect(play(game, 'w>3')).toBeUndefined()
  })

  it('lets only a king into an empty column', () => {
    expect(play(table({ waste: [card(H, 13)] }), 'w>0')).toBeDefined()
    expect(play(table({ waste: [card(H, 12)] }), 'w>0')).toBeUndefined()
  })

  it('moves a run, and turns over the card beneath it', () => {
    const game = table({}, [
      { down: [card(D, 2)], up: [card(S, 7), card(H, 6), card(C, 5)] },
      { up: [card(H, 8)] },
      { up: [card(C, 7)] },
    ])
    const whole = play(game, '0>1:3') as Game
    expect(whole.columns[0]).toEqual({ down: [], up: [card(D, 2)] })
    expect(whole.columns[1]?.up).toHaveLength(4)
    expect(whole.points).toBe(5)

    const part = play(game, '0>2:2') as Game
    expect(part.columns[0]?.up).toEqual([card(S, 7)])
    expect(part.points).toBe(0)
    expect(play(game, '0>1:4')).toBeUndefined()
    expect(play(game, '0>0:1')).toBeUndefined()
  })

  it('builds foundations up from the ace, and takes a card back for 15 points', () => {
    const game = table({ waste: [card(H, 2)], foundations: [0, 1, 0, 0], points: 20 }, [
      { up: [card(S, 3)] },
    ])
    const up = play(game, 'w>f') as Game
    expect(up.foundations).toEqual([0, 2, 0, 0])
    expect(up.points).toBe(30)
    const back = play(up, 'f1>0') as Game
    expect(back.columns[0]?.up).toEqual([card(S, 3), card(H, 2)])
    expect(back.points).toBe(15)
    expect(play(game, '0>f')).toBeUndefined()
  })

  it('refuses anything that is not a move', () => {
    const game = deal(SEED)
    for (const move of ['', 'x', 'w>7', '0>1', '0>1:0', '0>1:14', 'f4>0', 'd ', '__proto__'])
      expect(play(game, move), move).toBeUndefined()
  })
})

/** Plays by the hints, giving up when they run out or go round in circles. */
function playByHints(seed: string): { game: Game; moves: Move[] } {
  let game = deal(seed)
  const moves: Move[] = []
  while (!isWon(game) && moves.length < 600) {
    const next = canFinish(game) ? finish(game) : [hint(game)]
    if (next[0] === undefined) break
    for (const move of next as Move[]) {
      const after = play(game, move)
      if (!after) throw new Error(`The hint ${move} breaks the rules`)
      game = after
      moves.push(move)
    }
  }
  return { game, moves }
}

describe('whole games', () => {
  const games = Array.from({ length: 200 }, (_, i) => {
    const seed = (i * 7919).toString(16).padStart(32, '0')
    return { seed, ...playByHints(seed) }
  })

  it('keeps all 52 cards, every column in order, and gives only moves the rules allow', () => {
    for (const { game } of games) {
      expect(new Set(cardsIn(game)).size).toBe(52)
      for (const { up } of game.columns)
        for (let i = 1; i < up.length; i++) {
          expect(rankOf(up[i] as number)).toBe(rankOf(up[i - 1] as number) - 1)
          expect(isRed(up[i] as number)).not.toBe(isRed(up[i - 1] as number))
        }
    }
  })

  it('can be won, and replays to the same score', () => {
    const won = games.filter(({ game }) => isWon(game))
    expect(won.length).toBeGreaterThan(20)
    for (const { seed, moves, game } of won) expect(replay(seed, moves)).toEqual(game)
  })

  it('does not replay on another deal, or with a move missing', () => {
    const { moves } = games.find(({ game }) => isWon(game)) as (typeof games)[number]
    expect(replay(SEED, moves)).toBeUndefined()
    const without = replay(games[0]?.seed as string, moves.slice(0, -1))
    expect(without === undefined || !isWon(without)).toBe(true)
  })
})

describe('scores', () => {
  const won: Game = { ...empty, foundations: [13, 13, 13, 13], points: 600 }

  it('adds a bonus for speed to a win only', () => {
    expect(finalScore(won, 200)).toBe(600 + 3500)
    expect(finalScore({ ...empty, points: 75 }, 200)).toBe(75)
  })

  it('stops growing at a minute', () => {
    expect(finalScore(won, 1)).toBe(finalScore(won, 60))
  })
})

describe('help', () => {
  it('sends a tapped card to its foundation first, then to a column', () => {
    const columns = [{ up: [card(C, 3)] }]
    const waste = [card(H, 2)]
    expect(bestMove(table({ waste, foundations: [0, 1, 0, 0] }, columns), { pile: 'waste' })).toBe(
      'w>f',
    )
    expect(bestMove(table({ waste }, columns), { pile: 'waste' })).toBe('w>0')
  })

  it('leaves a king that is already at the bottom of a column', () => {
    const game = table({}, [{ up: [card(S, 13)] }])
    expect(bestMove(game, { pile: 'column', column: 0, count: 1 })).toBeUndefined()
  })

  it('never offers several cards to a foundation', () => {
    const move = moveBetween({ pile: 'column', column: 0, count: 2 }, { pile: 'foundation' })
    expect(play(deal(SEED), move)).toBeUndefined()
  })

  it('has no hint when nothing can move', () => {
    expect(hint(table({ stock: [card(S, 9)] }, [{ up: [card(C, 4)] }]))).toBeUndefined()
  })
})
