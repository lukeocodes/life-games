/** Everything there is to buy, learn, find and fight. */

export type GearId = 'biro' | 'fountain' | 'paperback' | 'hardback' | 'bookmark'
export type ItemId = 'tea' | 'pot'
export type SkillId = 'fullstop' | 'comma' | 'question' | 'exclaim'
export type Slot = 'pen' | 'cover' | 'charm'

export type Gear = {
  name: string
  slot: Slot
  price: number
  attack: number
  defence: number
  ink: number
  about: string
}

export const GEAR: Record<GearId, Gear> = {
  biro: gear('Biro', 'pen', 45, { attack: 4 }, 'Never runs dry. Attack +4.'),
  fountain: gear('Fountain pen', 'pen', 90, { attack: 8 }, 'A proper point. Attack +8.'),
  paperback: gear('Paperback', 'cover', 35, { defence: 3 }, 'Bends, rarely breaks. Defence +3.'),
  hardback: gear('Hardback', 'cover', 80, { defence: 6 }, 'Six hundred pages. Defence +6.'),
  bookmark: gear('Bookmark', 'charm', 30, { ink: 5 }, 'Keeps your place. Ink +5.'),
}
export const GEAR_IDS = Object.keys(GEAR) as GearId[]

export const ITEMS: Record<ItemId, { name: string; price: number; about: string }> = {
  tea: { name: 'Cup of tea', price: 12, about: 'Restores 35 health.' },
  pot: { name: 'Ink pot', price: 15, about: 'Restores 10 ink.' },
}
export const ITEM_IDS = Object.keys(ITEMS) as ItemId[]
export const TEA_HEALS = 35
export const POT_FILLS = 10

/** What a skill costs in ink, and the level Dot learns it at. */
export const SKILLS: Record<SkillId, { name: string; ink: number; level: number; about: string }> =
  {
    fullstop: { name: 'Full Stop', ink: 4, level: 2, about: 'One heavy hit. That is that.' },
    comma: { name: 'Comma', ink: 5, level: 3, about: 'A short pause. Heals you.' },
    question: { name: 'Question', ink: 5, level: 5, about: 'They stop to think, and lose a turn.' },
    exclaim: { name: 'Exclaim', ink: 9, level: 7, about: 'Everything at once!' },
  }
export const SKILL_IDS = Object.keys(SKILLS) as SkillId[]

/** What an enemy does on its turn. The player sees the next one coming. */
export type Intent =
  'hit' | 'flurry' | 'windup' | 'heavy' | 'steal' | 'heal' | 'shield' | 'burn' | 'copy'

export type EnemyId =
  'spambot' | 'clickbait' | 'troll' | 'sockpuppet' | 'popup' | 'flamewar' | 'deepfake' | 'algorithm'

export type Enemy = {
  name: string
  health: number
  attack: number
  defence: number
  gold: number
  /** Repeats for as long as the fight lasts. */
  pattern: Intent[]
  hello: string
  bye: string
}

export const ENEMIES: Record<EnemyId, Enemy> = {
  spambot: {
    name: 'Spambot',
    health: 34,
    attack: 9,
    defence: 1,
    gold: 14,
    pattern: ['hit', 'hit', 'flurry'],
    hello: 'DEAR FRIEND. DEAR FRIEND. DEAR FRIEND.',
    bye: 'The Spambot unsubscribes.',
  },
  clickbait: {
    name: 'Clickbait',
    health: 48,
    attack: 12,
    defence: 2,
    gold: 16,
    pattern: ['steal', 'hit', 'hit'],
    hello: 'You will NOT believe what happens next!',
    bye: 'You believed it. The Clickbait sinks.',
  },
  troll: {
    name: 'Troll',
    health: 66,
    attack: 13,
    defence: 3,
    gold: 20,
    pattern: ['hit', 'windup', 'heavy'],
    hello: 'Just asking questions, mate.',
    bye: 'Nobody replied. The Troll wanders off.',
  },
  sockpuppet: {
    name: 'Sock Puppet',
    health: 74,
    attack: 16,
    defence: 3,
    gold: 20,
    pattern: ['hit', 'flurry', 'heal'],
    hello: 'I agree with that other sock!',
    bye: 'The Sock Puppet comes off in the wash.',
  },
  popup: {
    name: 'Pop-up',
    health: 84,
    attack: 19,
    defence: 4,
    gold: 24,
    pattern: ['shield', 'hit', 'windup', 'heavy'],
    hello: 'WAIT! Before you go...',
    bye: 'You find the tiny cross. The Pop-up closes.',
  },
  flamewar: {
    name: 'Flame War',
    health: 104,
    attack: 21,
    defence: 4,
    gold: 26,
    pattern: ['burn', 'hit', 'flurry'],
    hello: 'WELL ACTUALLY!!!',
    bye: 'With nothing to feed on, the Flame War goes out.',
  },
  deepfake: {
    name: 'Deepfake',
    health: 118,
    attack: 24,
    defence: 5,
    gold: 30,
    pattern: ['copy', 'hit', 'copy', 'heal'],
    hello: 'Hello. I am Dot. I am the real Dot.',
    bye: 'The mask slips. There is only one Dot.',
  },
  algorithm: {
    name: 'The Algorithm',
    health: 270,
    attack: 27,
    defence: 6,
    gold: 100,
    pattern: ['hit', 'flurry', 'windup', 'heavy', 'burn', 'shield'],
    hello: 'YOU HAVE SCROLLED FAR. STAY A LITTLE LONGER.',
    bye: 'The Algorithm runs out of things to show you.',
  },
}

/** The dungeon, in the order you meet them. */
export const FIGHTS: EnemyId[] = [
  'spambot',
  'clickbait',
  'troll',
  'sockpuppet',
  'popup',
  'flamewar',
  'deepfake',
  'algorithm',
]

export type ChestId = 'a' | 'b' | 'c' | 'd' | 'e'
/** `after` is how many fights stand between the player and the chest. */
export const CHESTS: Record<
  ChestId,
  { after: number; gold?: number; item?: ItemId; count?: number }
> = {
  a: { after: 1, item: 'tea', count: 1 },
  b: { after: 2, gold: 25 },
  c: { after: 4, item: 'pot', count: 2 },
  d: { after: 5, gold: 40 },
  e: { after: 7, item: 'tea', count: 2 },
}
export const CHEST_IDS = Object.keys(CHESTS) as ChestId[]

export const STARTING_GOLD = 120
/** Things to buy with it, and no way to have them all. */
export const START = { health: 40, attack: 8, defence: 2, ink: 8 }

export type Boost = 'attack' | 'defence' | 'health'
export const BOOSTS: Record<Boost, { name: string; about: string; amount: number }> = {
  attack: { name: 'Bolder', about: 'Attack +2', amount: 2 },
  defence: { name: 'Rounder', about: 'Defence +2', amount: 2 },
  health: { name: 'Bigger', about: 'Health +12', amount: 12 },
}

function gear(
  name: string,
  slot: Slot,
  price: number,
  bonus: Partial<Pick<Gear, 'attack' | 'defence' | 'ink'>>,
  about: string,
): Gear {
  return { name, slot, price, attack: 0, defence: 0, ink: 0, ...bonus, about }
}
