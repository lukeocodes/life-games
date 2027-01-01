import { boxFor, reachOf, scaleOf } from '../art/beasts.ts'
import type { AnimalSeed, MapSeed, Rarity } from '../seeds/types.ts'
import { lightAt, type Moment } from '../world/clock.ts'
import { type Land, TILE } from '../world/land.ts'
import { roll } from '../world/random.ts'
import { hides, perchOf } from './cover.ts'
import { isSong, type SpotKind, STANDS } from './spots.ts'

/** What's on a map stays for this many hours of the game's day. */
export const STAY = 6
/** Out of 100, how many spots have something in them. Birds sing more often than not */
const BUSY = 64
const SINGING = 85

export type When = 'day' | 'night' | 'dusk'
/** Dusk is dawn as well: whenever the sun's near the horizon. */
export function whenAt(moment: Moment, [, latitude]: MapSeed['at']): When {
  const { height } = lightAt(moment, latitude)
  return height > 9 ? 'day' : height < -7 ? 'night' : 'dusk'
}

const ODDS: [Rarity, number][] = [
  ['Once in a lifetime', 15],
  ['Very rare', 260],
  ['Rare', 1100],
  ['Uncommon', 2600],
  ['Common', 10_000],
]
const TIERS = ODDS.map(([rarity]) => rarity).reverse()

/** How rare a thing is, from a number up to 9,999. */
export function tierOf(n: number): Rarity {
  let sum = 0
  for (const [rarity, odds] of ODDS) {
    sum += odds
    if (n < sum) return rarity
  }
  return 'Common'
}

type Where = Pick<MapSeed, 'id' | 'biome' | 'sea' | 'at' | 'nextTo'>

/** Every animal that could be at a kind of spot, on this map, at this time of day and year. */
export function livesAt(
  animals: AnimalSeed[],
  map: Where,
  kind: SpotKind,
  when: When,
  day: number,
): AnimalSeed[] {
  // The dry season in Kenya runs through its winter, which is when visitors come from the north
  const summer = day > 90 && day < 274
  return livesOn(animals, map, [kind]).filter(
    ({ season, active }) =>
      (!season.length || season.includes(summer ? 'summer' : 'winter')) &&
      (!active.length ||
        active.some((each) => each === 'any' || each === when) ||
        // Birds that are up all day sing at dawn and dusk too
        (when === 'dusk' && isSong(kind) && active.includes('day'))),
  )
}

/** Every animal that's ever at some kinds of spot on this map, at any time. */
export function livesOn(animals: AnimalSeed[], map: Where, kinds: SpotKind[]): AnimalSeed[] {
  return animals.filter((animal) => kinds.some((kind) => fits(animal, map, kind)))
}

function fits(animal: AnimalSeed, map: Where, kind: SpotKind): boolean {
  const town = map.biome === 'town'
  const atSea = map.biome === 'inshore' || map.biome === 'offshore'
  const home = kind === 'shoal' ? map.biome : kind
  const suits =
    animal.home.includes(home) ||
    // Wild animals come into the streets, but what's kept in a field stays there
    (kind === 'town' &&
      !animal.home.includes('pen') &&
      ['grass', 'open'].some((each) => animal.home.includes(each)))
  if (!suits) return false
  const rod = kind === 'shoal' || kind === 'river' || kind === 'surf'
  if (rod !== (animal.seen === 'rod')) return false
  if (!atSea && !rod) {
    const { land } = animal
    const here = land.includes(map.biome) || (map.sea !== '' && !town && land.includes('coast'))
    if (land.length && !here) return false
    if (!land.length && town) return false
  }
  // A town has whatever lives round about it, so none of what the island it's on hasn't
  const wild = town ? map.nextTo[0]?.to : undefined
  return onMap(animal.maps, map.id) && !(wild && !onMap(animal.maps, wild, true))
}

function onMap(maps: string[], id: string, any = false): boolean {
  const only = maps.filter((each) => !each.startsWith('-'))
  if (maps.some((each) => each.startsWith('-') && id.startsWith(each.slice(1)))) return false
  return any || !only.length || only.some((each) => id.startsWith(each))
}

/** Pick one that's as rare as asked, or else the nearest to it that lives here. */
export function pickOne(animals: AnimalSeed[], tier: Rarity, n: number): AnimalSeed | undefined {
  const at = TIERS.indexOf(tier)
  const order = [...TIERS.slice(0, at + 1).reverse(), ...TIERS.slice(at + 1, 4)]
  for (const rarity of order) {
    const some = animals.filter((animal) => animal.rarity === rarity)
    if (some.length) return some[n % some.length]
  }
  return
}

/** Nothing shows itself from further off than this, however big it is */
export const FURTHEST = 480
/** What's in a field or a street is used to people, so it's there to be seen */
export const isTame = (kind: SpotKind) => kind === 'pen' || kind === 'pet'
/** How close someone has to come before an animal shows itself. Big ones can be seen from further off. */
export function sightOf(cm: number, kind: SpotKind): number {
  if (kind === 'pen') return FURTHEST
  // There's nothing to hide behind at sea
  const least = kind === 'inshore' || kind === 'offshore' ? 160 : 100
  return Math.min(FURTHEST, least + 1.4 * reachOf(cm))
}

export const isBusy = (n: number, kind: SpotKind) =>
  kind === 'pen' || n % 100 < (isSong(kind) || kind === 'pet' ? SINGING : BUSY)

/** One animal of a group: where its feet are, and how it stands */
export type Member = {
  look: string
  x: number
  y: number
  /** How far off the ground it is, such as in a tree */
  up: number
  flip: boolean
  scale: number
}

/** Every animal in a group. The page draws them here, and the server scores photos of them here. */
export function membersOf(
  animal: AnimalSeed,
  spot: { kind: SpotKind; x: number; y: number },
  seed: number,
  land: Pick<Land, 'size' | 'solid' | 'things' | 'pens'>,
): Member[] {
  const many = animal.herd > 1 ? 1 + roll(seed, 1, 0, animal.herd) : 1
  const scale = scaleOf(animal.look, animal.colours, animal.cm)
  const reach = reachOf(animal.cm)
  const members: Member[] = []
  const inTree = spot.kind === 'song'
  const perch = perchOf(
    inTree
      ? land.things.find(
          (each) =>
            each.kind === 'tree' &&
            Math.floor(each.x / TILE) === Math.floor(spot.x / TILE) &&
            Math.floor(each.y / TILE) === Math.floor(spot.y / TILE),
        )
      : undefined,
  )
  const wet = spot.kind === 'inshore' || spot.kind === 'offshore'
  if (spot.kind === 'pen') {
    const pen = land.pens?.find(
      ([x0, y0, x1, y1]) =>
        spot.x >= x0 * TILE &&
        spot.x < (x1 + 1) * TILE &&
        spot.y >= y0 * TILE &&
        spot.y < (y1 + 1) * TILE,
    )
    // Nothing's kept in a field on its own
    return grazing(animal, spot, seed, Math.max(2, many), scale, pen)
  }
  for (let i = 0; members.length < many && i < many * 5; i++) {
    const far = i === 0 ? 0 : reach * (0.55 + 0.32 * Math.sqrt(i))
    const angle = (roll(seed, i, 3, 360) * Math.PI) / 180
    const x: number = spot.x + Math.round(Math.cos(angle) * far) + (spot.kind === 'tree' ? 34 : 0)
    const y: number =
      spot.y + Math.round(Math.sin(angle) * far * 0.6) + (STANDS[spot.kind] ?? 18) - 18
    const tile = Math.floor(y / TILE) * land.size + Math.floor(x / TILE)
    if (
      i > 0 &&
      !inTree &&
      !wet &&
      spot.kind !== 'tree' &&
      spot.kind !== 'flowers' &&
      land.solid[tile]
    )
      continue
    // In a town, none of a group stands behind a building
    if (i > 0 && spot.kind === 'town' && land.things.some((each) => hides(each, x, y - 12, y)))
      continue
    members.push({
      look: members.length ? partnerOf(animal.look) : animal.look,
      x,
      y,
      up: inTree ? perch[0] + roll(seed, i, 4, Math.max(1, perch[1] - perch[0])) : 0,
      flip: roll(seed, i, 5, 2) === 1,
      scale: scale * (members.length ? 0.86 + roll(seed, i, 6, 15) / 100 : 1),
    })
  }
  return members
}

/** Spread along a field, each in its own part of it so that none is hidden by another */
function grazing(
  { look, cm }: AnimalSeed,
  spot: { x: number; y: number },
  seed: number,
  many: number,
  scale: number,
  [x0, y0, x1, y1] = [spot.x / TILE - 5, spot.y / TILE - 2, spot.x / TILE + 4, spot.y / TILE + 2],
): Member[] {
  // Room for half of one at each end, and for the fence in front
  const half = Math.min(90, reachOf(cm) / 2 + 12)
  const [left, wide] = [x0 * TILE + half, (x1 + 1 - x0) * TILE - 2 * half]
  const [top, tall] = [(y0 + 1) * TILE, (y1 - y0 - 1) * TILE]
  const share = wide / many
  return Array.from({ length: many }, (_, i) => ({
    look: i ? partnerOf(look) : look,
    x: Math.round(left + share * (i + 0.5) + (roll(seed, i, 3, 100) / 100 - 0.5) * share * 0.5),
    // By turns further up and further down
    y: Math.round(top + (((i + seed) % 2) * 0.55 + roll(seed, i, 7, 45) / 100) * tall),
    up: 0,
    flip: roll(seed, i, 5, 2) === 1,
    scale: scale * (i ? 0.86 + roll(seed, i, 6, 15) / 100 : 1),
  }))
}

/** A stag keeps company with hinds, and a lion with lionesses. */
export const partnerOf = (look: string) =>
  look === 'lion' ? 'lioness' : look.startsWith('deer') ? look.replace('deer', 'hind') : look

/** The box round an animal on the map: left, top, right and bottom. */
export function boxAt({ look, x, y, up, scale }: Member, colours: string[]) {
  const [left, top, right, bottom] = boxFor(look, colours)
  const half = ((right - left) / 2) * scale
  // Its middle is over its spot and its feet are on the ground, whichever way it faces
  return [x - half, y - up - (bottom - top) * scale, x + half, y - up] as const
}
