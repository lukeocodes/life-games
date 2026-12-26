/**
 * The whole game with no pictures: a state, and what each action does to it. The page plays
 * it, and the server plays it again from the same seed and actions to work out the score.
 */
import {
  BOOSTS,
  type Boost,
  CHESTS,
  type ChestId,
  ENEMIES,
  type EnemyId,
  FIGHTS,
  GEAR,
  type GearId,
  type Intent,
  ITEMS,
  type ItemId,
  POT_FILLS,
  SKILL_IDS,
  SKILLS,
  type SkillId,
  type Slot,
  START,
  STARTING_GOLD,
  TEA_HEALS,
} from './data.ts'
import { roll, seedFrom } from './random.ts'

/** Short words, so a whole run is a small list: `buy:biro`, `attack`, `skill:comma`. */
export type Action =
  | `buy:${GearId | ItemId}`
  | `use:${ItemId}`
  | `chest:${ChestId}`
  | `grow:${Boost}`
  | `skill:${SkillId}`
  | 'rest'
  | 'fight'
  | 'attack'
  | 'guard'

export type Battle = {
  enemy: EnemyId
  health: number
  turn: number
  /** Where the enemy is in its pattern. */
  step: number
  shielded: boolean
  /** Turns of burning Dot has left. */
  burning: number
  /** What Dot did last. The Algorithm learns it. */
  last: string
  /** Hurt so far by copying: what the Deepfake copies. */
  lastDamage: number
  angry: boolean
}

export type Run = {
  chance: number
  level: number
  gold: number
  health: number
  ink: number
  /** From levels and boosts, before gear. */
  base: { health: number; attack: number; defence: number; ink: number }
  gear: Partial<Record<Slot, GearId>>
  bag: Record<ItemId, number>
  opened: ChestId[]
  /** Fights won. */
  won: number
  battle: Battle | null
  /** A level's boost is waiting to be picked. */
  growing: boolean
  turns: number
  faints: number
  /** Faints in the fight that's next. Each one leaves the enemy a little weaker. */
  tries: number
  finished: boolean
}

/** What happened, in order, for the page to act out. */
export type Event =
  | { type: 'say'; text: string }
  | { type: 'move'; who: Side; move: string }
  | { type: 'hurt'; who: Side; amount: number; critical?: boolean; soft?: boolean }
  | { type: 'heal'; who: Side; amount: number }
  | { type: 'ink'; amount: number }
  | { type: 'gold'; amount: number }
  | { type: 'item'; item: ItemId; count: number }
  | {
      type: 'status'
      who: Side
      status: 'shield' | 'burn' | 'stunned' | 'guard' | 'windup' | 'angry'
    }
  | { type: 'won'; enemy: EnemyId; gold: number }
  | { type: 'level'; level: number; learned: SkillId | null }
  | { type: 'fainted' }
  | { type: 'finished' }
export type Side = 'dot' | 'enemy'

/** An action the rules don't allow just now. */
export class NotAllowed extends Error {}

export function newRun(seed: string): Run {
  return {
    chance: seedFrom(seed),
    level: 1,
    gold: STARTING_GOLD,
    health: START.health,
    ink: START.ink,
    base: { ...START },
    gear: {},
    bag: { tea: 1, pot: 0 },
    opened: [],
    won: 0,
    battle: null,
    growing: false,
    turns: 0,
    faints: 0,
    tries: 0,
    finished: false,
  }
}

/** Dot with gear on. */
export function stats(run: Run) {
  const worn = Object.values(run.gear).map((id) => GEAR[id])
  const sum = (key: 'attack' | 'defence' | 'ink') => worn.reduce((n, g) => n + g[key], 0)
  return {
    health: run.base.health,
    attack: run.base.attack + sum('attack'),
    defence: run.base.defence + sum('defence'),
    ink: run.base.ink + sum('ink'),
  }
}

export const known = (run: Run): SkillId[] =>
  SKILL_IDS.filter((id) => SKILLS[id].level <= run.level)

export function intentOf(battle: Battle): Intent {
  const { pattern } = ENEMIES[battle.enemy]
  return pattern[battle.step % pattern.length] as Intent
}

/** Do one thing. Gives a new run and leaves the old one alone, or throws `NotAllowed`. */
export function act(before: Run, action: Action): { run: Run; events: Event[] } {
  const run = structuredClone(before)
  const events: Event[] = []
  const [verb, what = ''] = action.split(':') as [string, string?]
  if (run.finished) throw new NotAllowed('The run is over')
  if (run.growing && verb !== 'grow') throw new NotAllowed('Pick a boost first')

  if (run.battle) takeTurn(run, run.battle, verb, what, events)
  else outside(run, verb, what, events)
  return { run, events }
}

function outside(run: Run, verb: string, what: string, events: Event[]): void {
  switch (verb) {
    case 'buy': {
      if (has(GEAR, what)) {
        const { price, slot } = GEAR[what]
        if (run.gear[slot] === what) throw new NotAllowed('Already worn')
        pay(run, price)
        run.gear[slot] = what
        if (slot === 'charm') run.ink = stats(run).ink
      } else if (has(ITEMS, what)) {
        pay(run, ITEMS[what].price)
        run.bag[what]++
      } else throw new NotAllowed('Not for sale')
      return
    }
    case 'use':
      drink(run, what, events)
      return
    case 'rest':
      run.health = stats(run).health
      run.ink = stats(run).ink
      return
    case 'chest': {
      if (!has(CHESTS, what) || run.opened.includes(what)) throw new NotAllowed('No such chest')
      const { after, gold, item, count = 1 } = CHESTS[what]
      if (run.won < after) throw new NotAllowed('Out of reach')
      run.opened.push(what)
      if (gold) {
        run.gold += gold
        events.push({ type: 'gold', amount: gold })
      }
      if (item) {
        run.bag[item] += count
        events.push({ type: 'item', item, count })
      }
      return
    }
    case 'grow': {
      if (!run.growing || !has(BOOSTS, what)) throw new NotAllowed('No boost waiting')
      run.base[what] += BOOSTS[what].amount
      if (what === 'health') run.health += BOOSTS.health.amount
      run.growing = false
      return
    }
    case 'fight': {
      const enemy = FIGHTS[run.won]
      if (!enemy) throw new NotAllowed('Nobody left')
      run.battle = {
        enemy,
        health: Math.round(ENEMIES[enemy].health * Math.max(0.2, 1 - run.tries * 0.2)),
        turn: 0,
        step: 0,
        shielded: false,
        burning: 0,
        last: '',
        lastDamage: 0,
        angry: false,
      }
      events.push({ type: 'say', text: ENEMIES[enemy].hello })
      return
    }
    default:
      throw new NotAllowed(`Can't ${verb} here`)
  }
}

function takeTurn(run: Run, battle: Battle, verb: string, what: string, events: Event[]): void {
  const dot = stats(run)
  const enemy = ENEMIES[battle.enemy]
  const move = verb === 'skill' ? what : verb
  let guarding = false
  let stunned = false

  const strike = (power: number, times = 1) => {
    // The Algorithm has seen it before: the same move twice running does half.
    const learned = battle.enemy === 'algorithm' && battle.last === move
    if (learned) events.push({ type: 'say', text: 'It saw that coming. Try something else!' })
    battle.lastDamage = 0
    for (let i = 0; i < times && battle.health > 0; i++) {
      const critical = chance(run) < 0.1
      let amount =
        dot.attack * power * between(run, 0.9, 1.1) * (critical ? 1.6 : 1) - enemy.defence
      if (learned) amount /= 2
      if (battle.shielded) amount /= 2
      const dealt = Math.max(1, Math.round(amount))
      battle.health = Math.max(0, battle.health - dealt)
      battle.lastDamage += dealt
      events.push({ type: 'hurt', who: 'enemy', amount: dealt, critical, soft: battle.shielded })
    }
  }

  if (verb === 'attack') {
    events.push({ type: 'move', who: 'dot', move })
    strike(1)
  } else if (verb === 'guard') {
    guarding = true
    events.push({ type: 'move', who: 'dot', move }, { type: 'status', who: 'dot', status: 'guard' })
    fill(run, 3, events)
  } else if (verb === 'use') {
    if (!has(ITEMS, what) || run.bag[what] < 1) throw new NotAllowed('None left')
    events.push({ type: 'move', who: 'dot', move: what })
    drink(run, what, events)
  } else if (verb === 'skill') {
    if (!has(SKILLS, what) || !known(run).includes(what)) throw new NotAllowed('Not learned')
    if (run.ink < SKILLS[what].ink) throw new NotAllowed('Not enough ink')
    run.ink -= SKILLS[what].ink
    events.push({ type: 'move', who: 'dot', move })
    if (what === 'fullstop') strike(1.9)
    if (what === 'exclaim') strike(1.15, 3)
    if (what === 'comma') heal(run, Math.round(dot.health * 0.45), events)
    if (what === 'question') {
      stunned = true
      events.push({ type: 'status', who: 'enemy', status: 'stunned' })
    }
  } else throw new NotAllowed(`Can't ${verb} in a fight`)

  battle.last = move
  battle.turn++
  battle.shielded = false
  run.turns++

  if (battle.health === 0) {
    win(run, battle, events)
    return
  }

  if (stunned) {
    // Whatever it was building up to is lost.
    battle.step += intentOf(battle) === 'windup' ? 2 : 1
  } else {
    foeTurn(run, battle, guarding, events)
    battle.step++
  }

  if (run.health > 0 && battle.burning > 0) {
    battle.burning--
    const amount = Math.max(1, Math.round(dot.health * 0.06))
    run.health = Math.max(0, run.health - amount)
    events.push({ type: 'say', text: 'The burn stings.' }, { type: 'hurt', who: 'dot', amount })
  }
  if (run.health === 0) {
    // Back to the last safe place, healed. It costs points, not progress.
    run.battle = null
    run.faints++
    run.tries++
    run.health = dot.health
    run.ink = dot.ink
    events.push({ type: 'fainted' })
    return
  }
  if (battle.enemy === 'algorithm' && !battle.angry && battle.health < enemy.health / 2) {
    battle.angry = true
    events.push(
      { type: 'say', text: 'ENGAGEMENT IS DOWN. SHOW THEM EVERYTHING.' },
      { type: 'status', who: 'enemy', status: 'angry' },
    )
  }
}

function foeTurn(run: Run, battle: Battle, guarding: boolean, events: Event[]): void {
  const dot = stats(run)
  const enemy = ENEMIES[battle.enemy]
  const intent = intentOf(battle)
  events.push({ type: 'move', who: 'enemy', move: intent })

  const strike = (power: number, times = 1) => {
    for (let i = 0; i < times && run.health > 0; i++) {
      const fury = battle.angry ? 1.12 : 1
      let amount = enemy.attack * power * fury * between(run, 0.9, 1.1) - dot.defence * 0.7
      if (guarding) amount *= 0.3
      const dealt = Math.max(1, Math.round(amount))
      run.health = Math.max(0, run.health - dealt)
      events.push({ type: 'hurt', who: 'dot', amount: dealt, soft: guarding })
    }
  }

  switch (intent) {
    case 'hit':
      strike(1)
      return
    case 'flurry':
      strike(0.65, 3)
      return
    case 'windup':
      events.push({ type: 'status', who: 'enemy', status: 'windup' })
      return
    case 'heavy':
      strike(2.1)
      return
    case 'steal': {
      strike(0.8)
      const taken = Math.min(run.gold, guarding ? 0 : 6)
      if (taken > 0) {
        run.gold -= taken
        events.push({ type: 'gold', amount: -taken })
      }
      return
    }
    case 'heal': {
      const amount = Math.min(enemy.health - battle.health, Math.round(enemy.health * 0.14))
      battle.health += amount
      events.push({ type: 'heal', who: 'enemy', amount })
      return
    }
    case 'shield':
      battle.shielded = true
      events.push({ type: 'status', who: 'enemy', status: 'shield' })
      return
    case 'burn':
      strike(0.6)
      if (!guarding) {
        battle.burning = 2
        events.push({ type: 'status', who: 'dot', status: 'burn' })
      }
      return
    case 'copy':
      // The harder Dot just hit, the harder this lands.
      strike(battle.lastDamage > dot.attack * 1.4 ? 1.5 : 0.9)
      return
  }
}

function win(run: Run, battle: Battle, events: Event[]): void {
  const { gold, bye } = ENEMIES[battle.enemy]
  run.battle = null
  run.won++
  run.tries = 0
  run.gold += gold
  events.push({ type: 'say', text: bye }, { type: 'won', enemy: battle.enemy, gold })

  // One level for every fight, always.
  run.level++
  run.base.health += 7
  run.base.attack += 2
  run.base.defence += 1
  run.base.ink += 1
  run.health = Math.min(stats(run).health, run.health + Math.round(stats(run).health * 0.4))
  run.ink = Math.min(stats(run).ink, run.ink + 4)
  const learned = SKILL_IDS.find((id) => SKILLS[id].level === run.level) ?? null
  events.push({ type: 'level', level: run.level, learned })

  if (run.won === FIGHTS.length) {
    run.finished = true
    events.push({ type: 'finished' })
  } else run.growing = true
}

function drink(run: Run, what: string, events: Event[]): void {
  if (!has(ITEMS, what) || run.bag[what] < 1) throw new NotAllowed('None left')
  run.bag[what]--
  if (what === 'tea') heal(run, TEA_HEALS, events)
  else fill(run, POT_FILLS, events)
}

function heal(run: Run, most: number, events: Event[]): void {
  const amount = Math.min(most, stats(run).health - run.health)
  run.health += amount
  events.push({ type: 'heal', who: 'dot', amount })
}

function fill(run: Run, most: number, events: Event[]): void {
  const amount = Math.min(most, stats(run).ink - run.ink)
  run.ink += amount
  if (amount > 0) events.push({ type: 'ink', amount })
}

function pay(run: Run, price: number): void {
  if (run.gold < price) throw new NotAllowed('Not enough gold')
  run.gold -= price
}

function chance(run: Run): number {
  const [value, next] = roll(run.chance)
  run.chance = next
  return value
}
const between = (run: Run, low: number, high: number) => low + chance(run) * (high - low)

/** Own keys only, so `buy:constructor` is just something we don't sell. */
const has = <T extends object>(all: T, key: string): key is Extract<keyof T, string> =>
  Object.hasOwn(all, key)

/** How a finished run adds up. */
export function tally(run: Run) {
  const quick = Math.max(0, 70 - run.turns) * 50
  const lines = [
    { label: 'Beat the Algorithm', points: 2000 },
    { label: `Quick (${run.turns} turns)`, points: quick },
    { label: `Gold left (${run.gold})`, points: run.gold * 5 },
    { label: `Chests (${run.opened.length} of 5)`, points: run.opened.length * 100 },
    { label: 'Never fainted', points: run.faints === 0 ? 1000 : 0 },
  ]
  return { lines, score: lines.reduce((sum, { points }) => sum + points, 0) }
}

/** Play a list of actions from the start. Undefined if any of them breaks the rules. */
export function replay(seed: string, actions: readonly string[]): Run | undefined {
  let run = newRun(seed)
  try {
    for (const action of actions) run = act(run, action as Action).run
    return run
  } catch (error) {
    if (error instanceof NotAllowed) return undefined
    throw error
  }
}
