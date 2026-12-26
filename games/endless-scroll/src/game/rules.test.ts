import { describe, expect, it } from 'vitest'
import { CHESTS, ENEMIES, FIGHTS, STARTING_GOLD } from './data'
import { type Action, act, intentOf, known, newRun, type Run, replay, stats, tally } from './rules'

/** Play a run through with one way of choosing. Gives its actions too. */
function playThrough(seed: string, choose: (run: Run) => Action, shopping: Action[] = []) {
  let run = newRun(seed)
  const actions: Action[] = []
  const go = (action: Action) => {
    run = act(run, action).run
    actions.push(action)
  }
  shopping.forEach(go)
  while (!run.finished && actions.length < 2000) {
    if (run.growing) go('grow:attack')
    else if (run.battle) go(choose(run))
    else go('fight')
  }
  return { run, actions }
}
const sensible = (run: Run): Action => {
  if (run.battle && intentOf(run.battle) === 'heavy') return 'guard'
  if (run.health < stats(run).health * 0.4 && run.bag.tea > 0) return 'use:tea'
  if (run.battle?.last !== 'fullstop' && run.ink >= 4 && known(run).includes('fullstop'))
    return 'skill:fullstop'
  return 'attack'
}
const refuses = (run: Run, action: string) => expect(() => act(run, action as Action)).toThrow()
const seeds = Array.from({ length: 40 }, (_, i) => `seed ${i}`)

describe('shopping', () => {
  it('spends the starting gold on gear that changes Dot', () => {
    const before = newRun('a')
    const { run } = act(before, 'buy:biro')
    expect(run.gold).toBe(STARTING_GOLD - 45)
    expect(stats(run).attack).toBeGreaterThan(stats(before).attack)
    expect(before.gold).toBe(STARTING_GOLD)
  })

  it('refuses what Dot can’t afford, already has, or isn’t sold', () => {
    const { run } = act(newRun('a'), 'buy:fountain')
    refuses(run, 'buy:hardback')
    refuses(run, 'buy:fountain')
    refuses(run, 'buy:toString')
  })
})

describe('a run', () => {
  it('goes up a level after every fight, and ends at the boss', () => {
    let levels = 0
    const { run, actions } = playThrough('a', sensible, ['buy:biro', 'buy:paperback'])
    let now = newRun('a')
    for (const action of actions) {
      const { run: next, events } = act(now, action)
      if (next.won > now.won && !next.finished) {
        expect(next.level).toBe(now.level + 1)
        expect(events.some((event) => event.type === 'level')).toBe(true)
        levels++
      }
      now = next
    }
    expect(run.finished).toBe(true)
    expect(levels).toBe(FIGHTS.length - 1)
    expect(FIGHTS.at(-1)).toBe('algorithm')
  })

  it('can be finished by anyone, even with no gear and only one move', () => {
    for (const seed of seeds) expect(playThrough(seed, () => 'attack').run.finished).toBe(true)
  })

  it('takes a sensible player about the same number of turns each time', () => {
    for (const seed of seeds) {
      const { run } = playThrough(seed, sensible, ['buy:biro', 'buy:paperback'])
      expect(run.turns).toBeGreaterThan(25)
      expect(run.turns).toBeLessThan(110)
    }
  })

  it('makes the boss learn a move that is repeated', () => {
    const facing = (last: string): Run => {
      const run = act({ ...newRun('a'), won: FIGHTS.length - 1 }, 'fight').run
      return { ...run, battle: run.battle && { ...run.battle, last } }
    }
    const left = (last: string) => act(facing(last), 'attack').run.battle?.health ?? 0
    expect(left('attack')).toBeGreaterThan(left('guard'))
    expect(left('guard')).toBeLessThan(ENEMIES.algorithm.health)
  })
})

describe('playing it again on the server', () => {
  it('comes to the same run and the same score', () => {
    const { run, actions } = playThrough('again', sensible)
    const again = replay('again', actions)
    expect(again).toEqual(run)
    expect(tally(again as Run)).toEqual(tally(run))
    expect(Number.isInteger(tally(run).score)).toBe(true)
  })

  it('refuses a list with anything in it that the rules don’t allow', () => {
    const { actions } = playThrough('again', sensible)
    expect(replay('again', ['chest:a', ...actions])).toBeUndefined()
    expect(replay('again', ['nonsense'])).toBeUndefined()
    expect(replay('again', ['fight', 'rest'])).toBeUndefined()
    expect(replay('again', ['fight', 'skill:exclaim'])).toBeUndefined()
    expect(replay('again', ['fight', 'use:pot'])).toBeUndefined()
    expect(replay('again', ['grow:attack'])).toBeUndefined()
    expect(replay('again', ['fight', 'attack', 'constructor'])).toBeUndefined()
  })

  it('opens a chest once, and only when it can be reached', () => {
    const run = { ...newRun('a'), won: CHESTS.a.after }
    const opened = act(run, 'chest:a').run
    refuses(opened, 'chest:a')
    if (CHESTS.a.after > 0) refuses(newRun('a'), 'chest:a')
  })
})
