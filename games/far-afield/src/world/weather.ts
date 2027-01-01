import { seasonOf } from '../art/palette.ts'
import type { LonLat } from '../seeds/types.ts'
import type { Moment } from './clock.ts'
import { at as chance } from './random.ts'

/**
 * The weather is worked out from the time and the place, so everyone somewhere shares it, nothing's
 * saved, and an old photo can have the weather it was taken in.
 */
export type Weather = {
  /** Which way the wind blows: across, and down the screen */
  way: [number, number]
  /** From 0, still, to 1, a storm. A gale starts at about 0.6 */
  strong: number
  /** The game's time in milliseconds, for anything that moves */
  at: number
  /** From 0, a clear sky, to 1, a grey one */
  cloud: number
  /** How hard it's raining and snowing, from 0 to 1 */
  rain: number
  snow: number
  fog: number
  /** Thunder and lightning, from 0 to 1 */
  storm: number
  /** In degrees Celsius */
  heat: number
}
export type Climate = { at: LonLat; grows: string; kind?: string }

/** How often it rains, from 0 to 1 */
const WET: Record<string, number> = {
  rainforest: 0.5,
  mangrove: 0.4,
  conifer: 0.42,
  taiga: 0.4,
  tundra: 0.35,
  'mountain-grassland': 0.42,
  broadleaf: 0.38,
  farmland: 0.34,
  grassland: 0.38,
  downland: 0.32,
  heath: 0.34,
  moorland: 0.44,
  mountain: 0.48,
  fen: 0.34,
  'sea-cliff': 0.4,
  'temperate-rainforest': 0.52,
  'tropical-pine': 0.4,
  'flooded-grassland': 0.35,
  'dry-forest': 0.3,
  savanna: 0.3,
  steppe: 0.24,
  mediterranean: 0.24,
  desert: 0.06,
}
/** How many degrees colder it is for being high up */
const COOLER: Record<string, number> = { 'mountain-grassland': 6, mountain: 5, moorland: 2 }
const WETTER: Record<string, number> = {
  rains: 1.4,
  dry: 0.3,
  spring: 0.95,
  summer: 0.75,
  autumn: 1.15,
  winter: 1.1,
  snow: 1.2,
}

const clamp = (n: number) => Math.max(0, Math.min(1, n))
const ease = (n: number) => clamp(n) ** 2 * (3 - 2 * clamp(n))

/** Something that wanders between 0 and 1, reaching a new height every `every` hours */
function wander(seed: number, hours: number, every: number): number {
  const x = hours / every
  const step = Math.floor(x)
  const [a, b] = [chance(seed, step, 0) / 2 ** 32, chance(seed, step + 1, 0) / 2 ** 32]
  return clamp(0.5 + (a + (b - a) * ease(x - step) - 0.5) * 1.2)
}

const hoursOf = ({ day, hour }: Moment) => (day - 1) * 24 + hour

/** What falls and how warm it is, without what builds up */
function skyAt(hours: number, { at: [lon, lat], grows }: Climate) {
  // Weather crosses the country, so the next map along has nearly the same
  const here = hours - lon * 0.8 - lat * 0.6
  const day = 1 + ((Math.floor(hours / 24) + 365) % 365)
  const wet = (WET[grows] ?? 0.35) * (WETTER[seasonOf(day, lat)] ?? 1)
  const damp = wander(11, here, 7)
  const falling = clamp((damp - (1 - wet)) / Math.max(0.12, wet * 0.8))
  const cloud = ease((damp - (1 - wet) + 0.3) / 0.36)
  const north = Math.abs(lat)
  const winter = Math.cos((2 * Math.PI * (day - 20 + (lat < 0 ? 182 : 0))) / 365)
  const heat =
    27 -
    Math.max(0, north - 15) * 0.45 -
    Math.min(14, north * 0.14) * winter -
    (COOLER[grows] ?? 0) +
    3 * Math.cos(((hours - 14) / 12) * Math.PI) * (1 - cloud * 0.7) +
    (wander(23, here, 34) - 0.5) * 11
  return { here, falling, cloud, heat, cold: clamp((1.8 - heat) / 1.6) }
}

function windOver(hours: number, falling: number, here: number, { at: [lon], kind }: Climate) {
  const blow = wander(37, here, 6)
  const open = kind === 'sea' ? 0.12 : kind === 'town' ? -0.05 : 0
  // Mostly light, and now and then a gale. Heavy rain brings wind with it
  const strong = Math.max(0.06, clamp(0.08 + 0.72 * blow ** 2.2 + 0.26 * falling * blow + open))
  const turn = (hours * 60_000) / 400_000 + lon + (wander(61, here, 11) - 0.5) * 1.5
  return { strong, way: [Math.cos(turn), Math.sin(turn)] as [number, number] }
}

export function weatherAt(moment: Moment, place: Climate): Weather {
  const hours = hoursOf(moment)
  const { here, falling, cloud, heat, cold } = skyAt(hours, place)
  const { way, strong } = windOver(hours, falling, here, place)
  const early = Math.max(0, 1 - Math.abs(moment.hour - 6.5) / 4)
  const mist = clamp((wander(53, here, 9) - 0.42) * 2.6) * clamp((0.34 - strong) * 6)
  return {
    way,
    strong,
    at: hours * 60_000,
    cloud,
    rain: falling * (1 - cold),
    snow: falling * cold,
    fog: mist * (0.25 + 0.75 * early) * (place.grows === 'desert' ? 0 : 1) * (1 - falling * 0.7),
    storm: heat > 13 ? clamp((falling - 0.5) * 2.4) * clamp((strong - 0.3) * 4) : 0,
    heat,
  }
}

/** Snow on the ground, from 0 to 1, and on the sides of things: below 0 on the left, above on the right */
export type Lying = { deep: number; side: number }

/** The snow that's lying. It builds up as it falls, sticks where the wind drives it, and melts. */
export function lyingAt(moment: Moment, place: Climate): Lying {
  if (Math.abs(place.at[1]) < 30) return { deep: 0, side: 0 }
  const hours = hoursOf(moment)
  const end = Math.floor(hours)
  let [deep, side] = [0, 0]
  const pass = (at: number, long: number) => {
    const { heat, falling, cold, here } = skyAt(at, place)
    const fresh = falling * cold * long
    const thaw = Math.max(0, heat - 1) * long
    deep = clamp((deep + fresh * 0.34) * (1 - 0.02 * long) - thaw * 0.035)
    const { way, strong } = windOver(at, falling, here, place)
    // It takes a strong wind to stick any to the side, and it drops off sooner
    side += Math.max(0, strong - 0.35) * -way[0] * fresh * 2.4
    side = Math.max(-1, Math.min(1, side * (1 - 0.06 * long) * Math.max(0, 1 - thaw * 0.15)))
  }
  for (let i = 60; i > 0; i--) pass(end - i, 1)
  pass(end, hours - end)
  return { deep, side }
}

/**
 * How hard it's blowing on one spot, from 0 to 1. Gusts cross the map the way the wind blows, so one
 * tree leans, then the next.
 */
export function gustAt(
  { way, strong, at }: Pick<Weather, 'way' | 'strong' | 'at'>,
  x: number,
  y: number,
): number {
  const along = (x * way[0] + y * way[1]) / 240
  const gust = Math.sin(at / 1100 - along) + 0.4 * Math.sin(at / 610 - along * 1.7)
  return strong * (0.55 + 0.26 * gust + 0.08 * Math.sin(at / 330 + x * 0.7 + y * 0.3))
}

/** How bright the lightning is now, from 0 to 1. It comes up softly, and never twice in a hurry. */
export function flashAt({ storm, at }: Weather): number {
  if (storm <= 0) return 0
  const slot = Math.floor(at / 13_000)
  if (chance(71, slot, 0) % 100 > 25 + 55 * storm) return 0
  const since = (at % 13_000) - 1000 - (chance(72, slot, 0) % 6000)
  if (since < 0) return 0
  return Math.min(1, since / 120) * Math.exp(-Math.max(0, since - 120) / 260)
}

/** The wind and the sky in words */
export function weatherWords({ strong, cloud, rain, snow, fog, storm }: Weather): [string, string] {
  const wind =
    strong < 0.2
      ? 'Light wind'
      : strong < 0.4
        ? 'Breezy'
        : strong < 0.6
          ? 'Strong wind'
          : strong < 0.8
            ? 'Gale'
            : 'Strong gale'
  const much = (n: number, what: string) =>
    n < 0.3 ? `light ${what}` : n < 0.7 ? what : `heavy ${what}`
  const sky =
    storm > 0.1
      ? 'thunderstorm'
      : snow > 0.04 && snow >= rain
        ? much(snow, 'snow')
        : rain > 0.04
          ? much(rain, 'rain')
          : fog > 0.3
            ? 'fog'
            : cloud > 0.55
              ? 'cloudy'
              : 'clear'
  return [wind, sky]
}
