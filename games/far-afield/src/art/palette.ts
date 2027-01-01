import type { Palette } from './pen.ts'
import { mix } from './plants.ts'

export type Season = 'dry' | 'rains' | 'spring' | 'summer' | 'autumn' | 'winter' | 'snow'

/** What doesn't change with the season */
const ALWAYS: Palette = {
  barkS: '#4a3a38',
  ink: '#241f2b',
  ivory: '#f6eedb',
  sign: '#2f7a68',
  pack: '#2f7a68',
  packS: '#215648',
  shirt: '#e8553b',
  shirtS: '#bb3a2b',
  trou: '#46586b',
  trouS: '#33414f',
  skin: '#8d5a3c',
  hat: '#f3e2b8',
  lens: '#1f7f9e',
  plank: '#a27a52',
  plankS: '#6f5138',
  pave: '#d9c9ae',
  paveL: '#e3d6be',
  paveS: '#b7a589',
}

const NAMES = 'g1 g2 g3 g4 leaf leafS leafL bark water waterL flower path rock rockS'.split(' ')
const row = (colours: string): Palette =>
  Object.fromEntries(colours.split(' ').map((colour, i) => [NAMES[i], `#${colour}`]))

/** The ground from light to dark, then leaves, bark, water, flowers, paths and rocks */
const LAND: Record<string, Partial<Record<Season, Palette>>> = {
  savanna: {
    dry: row(
      'e9bf62 d9a544 c28a35 9a6a2b 7f9148 58703a a3ae5c 6d4a34 6fa9ae b9d9cf f3e3a0 e3b98a a99a86 8d8a72',
    ),
    rains: row(
      'a5c45a 82ae4b 5f9142 3f7038 4f9145 2f6c3b 83b954 5b4034 5a9bb5 b4dbe2 f3e3a0 c98f62 86a39a 648d78',
    ),
  },
  rainforest: {
    dry: row(
      'a9ab62 869450 627a43 3f5a37 4b7d43 2c5636 86a552 6a4d3d 5e9c9a b5dbcf e86f5a b48f66 9db3a0 6f9280',
    ),
    rains: row(
      '79a558 578f50 3a7348 23523c 2f7a4b 185239 6bae57 523c36 4a93a0 aad8dc e86f5a 9c7656 93b9ae 5a917f',
    ),
  },
  broadleaf: {
    spring: row(
      'b5d36a 8fc05a 66a04d 3f7444 8cc152 5b9443 c1de77 6b5044 6ba9bf c3e2e6 6f6fd0 c9a877 a5b0a6 7e8e84',
    ),
    summer: row(
      'a6bf5c 7fa84e 588a45 37643c 4f8d42 30663a 83b452 5f473c 5f9fb8 bcdde2 f2efe2 c7a878 9ba59a 75837a',
    ),
    autumn: row(
      'cdb35a b0994a 8a7c3f 5e5b36 dc8630 b05424 f2b545 594239 6795a6 c2d8da c9541f b58d61 a59c90 807668',
    ),
    winter: row(
      'b3b680 979e6c 78835c 55624a 6d7a52 4d5b42 939c6a 5a4a48 7397a8 c4d7dd b3392f ab9474 9da29f 787f7d',
    ),
    snow: row(
      'f3f5f4 dfe7ec b9c8d3 8296a8 e8eef0 b5c4cf ffffff 5a4a48 8fb4c6 dcebf0 b3392f cfd3d2 cbd7de a7b8c4',
    ),
  },
  conifer: {
    spring: row(
      'a9b567 87a058 637f4b 3d5a40 4c7f55 2d5a46 7ba963 a4583a 5d92ad bddbe3 e8c93f b99b78 a4aeb4 798a92',
    ),
    summer: row(
      'a9a862 7f9252 5c7448 38523d 3f7350 255042 6c9c5c a4583a 5388a6 b6d6e0 b162a8 b99b78 9caab0 6f828b',
    ),
    autumn: row(
      'c49a52 a27b46 7a5f41 4c4a38 3f6d4c 264c40 748f51 a4583a 54819b b8d0d9 8d4a7c a98a6b a9a6a4 83827f',
    ),
    winter: row(
      'ada77a 918f69 716f55 4f5344 456f5e 294f4a 77906a 8d5340 6b93a9 c0d5dd 8a7a5a a8937a a3a8aa 7b8488',
    ),
    snow: row(
      'f6f8fa e1e9f0 bccad8 7f93aa 456f5e 294f4a f4f8fa 8d5340 7ea5bd d9e8ef bccad8 cdd5db d3dde8 a3b5c8',
    ),
  },
}

const SEA = row(
  'd9c79a c9b581 a89a72 7f7a60 7fae8c 5b8a72 a9cba9 5a4a48 4f93ae a5d2dc f2efe2 d9c79a 8f979b 6b757b',
)
LAND.inshore = { summer: { ...SEA, deep: '#3f84a3' } }
LAND.offshore = { summer: { ...SEA, water: '#33718f', waterL: '#5f9db5', deep: '#285e7d' } }

export function paletteFor(biome: string, season: Season): Palette {
  const seasons = LAND[biome] ?? {}
  const colours = { ...ALWAYS, ...(seasons[season] ?? Object.values(seasons)[0]) }
  // Darker where it's too deep to wade
  return { ...colours, deep: colours.deep ?? mix(colours.water ?? '#5f9fb8', '#1d4a63', 0.3) }
}

/** The season from the day of the year and how far north the place is. */
export function seasonOf(day: number, latitude: number): Season {
  if (Math.abs(latitude) < 15) return (day > 74 && day < 152) || day > 287 ? 'rains' : 'dry'
  const turned = (day + (latitude < 0 ? 182 : 0)) % 365
  if (turned >= 335 || turned < 60) return Math.abs(latitude) > 56.5 ? 'snow' : 'winter'
  return turned < 152 ? 'spring' : turned < 244 ? 'summer' : 'autumn'
}

/** The ground with some snow on it, from 0 to 1. Water doesn't freeze. */
export function snowyFor(biome: string, palette: Palette, deep: number): Palette {
  const white = LAND[biome]?.snow ?? {}
  const snowy: Palette = { ...palette }
  for (const [name, colour] of Object.entries(palette)) {
    if (name.startsWith('water') || name === 'deep') continue
    const to = white[name] ?? (name.startsWith('pave') ? '#eef2f5' : undefined)
    if (to) snowy[name] = mix(colour, to, deep)
  }
  return snowy
}
