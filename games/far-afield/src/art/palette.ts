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
  farmland: {
    spring: row(
      'b9d468 97c255 6fa549 3f7340 7fb84c 52893f b6d873 6b5044 6ba9bf c3e2e6 e8d45a c2a274 a5a69a 7f8378',
    ),
    summer: row(
      'b8bf5f 93ac4e 6b8d43 3d643a 4f8d42 33663a 83b452 5f473c 5f9fb8 bcdde2 d8483a c4a272 a09c8e 797a70',
    ),
    autumn: row(
      'c2b268 a39a55 7f7c46 565a37 d08a35 a55a28 e6b04c 594239 6795a6 c2d8da d9b455 ad8a62 a39a8c 7d766a',
    ),
    winter: row(
      'adb384 909a6c 737e58 525d45 77805a 545f44 9aa274 5a4a48 7397a8 c4d7dd b3392f a3886c 9a9c98 757a77',
    ),
    snow: row(
      'f4f5f2 e0e7eb bdcad2 8597a3 dfe8ea b0c0ca ffffff 5a4a48 84b0c4 dcebf0 bccad2 d2d6d6 cdd7de a5b5c1',
    ),
  },
  grassland: {
    spring: row(
      'c3dc78 9fcb62 76ad52 47793f 86bd50 58913f bddc77 6b5044 64a8c2 c3e4ea f0cf4a cdb184 b3b3a4 898d80',
    ),
    summer: row(
      'c6c96f a3b85b 7a9b4b 4a703c 5a9546 386c3a 8dba57 5f473c 5c9fbb bcdfe6 f3ecdc c9ab7c ada896 838070',
    ),
    autumn: row(
      'cfb765 ae9f54 857f48 5a5c38 d28a34 a95b28 ebb44a 594239 6494a8 c2d8dc c4788e b6946a a8a090 7f776a',
    ),
    winter: row(
      'bcbb86 9ca274 7a835d 566048 737c58 515d44 98a171 5a4a48 7098aa c4d8de b3392f ad967a a0a29c 7a7d78',
    ),
    snow: row(
      'f3f5f6 dfe7ed bac9d4 8195a8 dfe8ea b0c0ca ffffff 5a4a48 84b0c4 dcebf0 bccad2 d2d6d6 cdd7de a5b5c1',
    ),
  },
  downland: {
    spring: row(
      'c9dc86 abcb70 86af5c 557e46 86b453 5a8c45 bad67a 75604f 62a9c4 c6e6ec f2d24f e9e2cd d8d5c6 b0ad9c',
    ),
    summer: row(
      'd0cb7d b2b966 8a9c54 56713f 5f9349 3f6c3d 8fb75b 6a5546 5aa0be c0e1e8 c06bb0 e7dfc9 d5d1c1 aba795',
    ),
    autumn: row(
      'd3c078 b5a763 8c8650 606240 cf8f3b a8632d e6b650 634e40 6296ab c5dade a45a8e ddd2ba cac4b3 a19a88',
    ),
    winter: row(
      'c2c093 a4a97e 838b66 5f694f 78805e 566048 9ba47a 645450 7099ac c7dae0 b3392f d6cdb9 c6c4b8 9b9a8e',
    ),
    snow: row(
      'f3f5f6 dfe7ed bac9d4 8195a8 dfe8ea b0c0ca ffffff 645450 84b0c4 dcebf0 bccad2 d2d6d6 cdd7de a5b5c1',
    ),
  },
  heath: {
    spring: row(
      'b9bd6c 9aa65a 7d8a4f 4d6040 7fae4f 517f42 b0cb70 7a5a48 6298ae bcdbe2 f0c531 dcc192 ada593 837c6e',
    ),
    summer: row(
      'b9a86a 9c9359 94688a 54523f 5a8a48 3a633d 8dae5c 7a5a48 5a90a8 b6d6de c065a8 dcbd8b a99f8e 7f7668',
    ),
    autumn: row(
      'b88f52 9a7a4a 7c5a5c 524a3b cf8c38 a25a2b e5ae4b 6b4d40 608b9e bcd3da a05a7e c7a478 a3988a 7b7266',
    ),
    winter: row(
      'a89b70 8b865f 756a5c 524f43 6f7a56 4c5a43 939c70 644c44 6d92a4 c0d5dc d9b53a bba482 9d9a92 77756f',
    ),
    snow: row(
      'f3f5f6 dfe7ed bac9d4 8195a8 dfe8ea b0c0ca ffffff 644c44 84b0c4 dcebf0 bccad2 d2d6d6 cdd7de a5b5c1',
    ),
  },
  moorland: {
    spring: row(
      'a9a962 8b9353 6f7746 47533a 79a04f 4f7743 a6bf6c 645048 5a8ba2 b4d3dc d9cf8a b59c78 a3a49c 797c77',
    ),
    summer: row(
      '9fa05c 838a50 8c5f80 48483c 54824a 385f40 84a55c 5b4a44 54859d adcfd9 b95fa6 b2966f 9ea09a 74787a',
    ),
    autumn: row(
      'b0834a 916c42 735047 4a4036 c08035 96542a d9a447 54443c 587f94 b3ccd5 8d5470 a5845e 9c9890 736f6c',
    ),
    winter: row(
      '9f9068 817a59 6a6150 4b483d 6a7452 4a5742 8b9469 544641 668a9d b9cfd8 7c6f54 9a8669 979893 70736f',
    ),
    snow: row(
      'f3f5f6 dfe7ed bac9d4 8195a8 dfe8ea b0c0ca ffffff 544641 84b0c4 dcebf0 bccad2 d2d6d6 cdd7de a5b5c1',
    ),
  },
  mountain: {
    spring: row(
      'a7b56e 869a5c 66794f 445843 6c9a52 47734a 97b96c 645650 5688a2 b6d5df e3d77a b3a68f a9afb0 7b8488',
    ),
    summer: row(
      'a3aa66 80935a 62754f 415344 54814e 38614a 7fa362 5d4f4a 4f83a0 afd1dc b66aa4 ada08a a3aaad 757e84',
    ),
    autumn: row(
      'b39353 8f7a4b 6d6346 484a3f b9813a 8c5830 d5a54c 57483f 567f95 b6ced7 8d5d78 a49178 a19f9b 74757a',
    ),
    winter: row(
      'a79f78 888664 6b6e58 4c5248 667155 485846 88936d 554945 658a9d bdd2da 857a60 9f9380 9ea2a3 727a7f',
    ),
    snow: row(
      'f7f9fb e3ebf1 b9c7d4 76899f dfe8ea b0c0ca ffffff 554945 84b0c4 dcebf0 bccad2 d2d6d6 cdd7de a5b5c1',
    ),
  },
  fen: {
    spring: row(
      'b6cf68 91b956 6a9a50 3f6c46 88ba55 588c48 bada78 6b5648 568fa0 b0d6d6 f0cf3a b59a72 9da091 777d72',
    ),
    summer: row(
      'bcb95f 97a450 6e8a4a 426244 5f9448 3e6c42 92b85a 5f4c40 4f8798 a8cfd0 c35a9a b19269 999a8a 73776c',
    ),
    autumn: row(
      'd0ad5c ad8e4c 837646 585639 cc9038 9c632c e2b551 5a473a 557f8c adc9cb a45f82 a5855e 969083 716e65',
    ),
    winter: row(
      'cbb47e a99a6c 837f5b 5a5d48 77805c 535f48 9aa276 5a4a44 618692 b7cfd3 8a7a50 a08b6e 94958e 70736e',
    ),
    snow: row(
      'f3f5f6 dfe7ed bac9d4 8195a8 dfe8ea b0c0ca ffffff 5a4a44 84b0c4 dcebf0 bccad2 d2d6d6 cdd7de a5b5c1',
    ),
  },
  'sea-cliff': {
    spring: row(
      'b2d070 8cba5a 649a50 3d6c48 7fb04f 528545 b0d070 6b5a4c 4f97b3 b9dfe6 e88fb0 c2ab84 a79f97 776f6c',
    ),
    summer: row(
      'b7bb64 90a655 68884b 3f6144 59904a 3a6740 88b05c 62524a 468fae b3dae3 ee9fbe bfa47c a2988f 726967',
    ),
    autumn: row(
      'c4a95c a08f50 787345 515439 b98a3c 8f5f30 d8b055 5a4c42 4f879c b7d2d8 c0789a ad9069 9a9189 6e6664',
    ),
    winter: row(
      'b0ab78 8f9466 6e7656 4d5847 707b58 4e5c46 929c70 5a4c48 5f8b9f bed4dc d9b53a a28e70 969089 6c6665',
    ),
    snow: row(
      'f3f5f6 dfe7ed bac9d4 8195a8 dfe8ea b0c0ca ffffff 5a4c48 84b0c4 dcebf0 bccad2 d2d6d6 cdd7de a5b5c1',
    ),
  },
  'temperate-rainforest': {
    spring: row(
      '9cc35c 76a84c 4f8647 2c5a3c 6fae49 3f7c42 a8d166 5d5a44 4c8a94 a9d3d2 8a7fd6 a98f6c 8fa389 64806a',
    ),
    summer: row(
      '8fae52 6a9346 477543 284f38 3f8042 275a38 74a950 53503e 447f8b a0cbcc ece7da a2855f 88a082 5d7a65',
    ),
    autumn: row(
      'b39a4c 8f823f 62693a 3d4a33 c98433 9a5526 e6ab45 4f4a3a 4a7884 a9c8c9 c9763d 997853 8c9a80 627361',
    ),
    winter: row(
      '9da066 7c8a54 5b6f4a 3d5140 62754c 43583f 89996a 4f4a42 5a808b b2cccf b3392f 8f7a5e 8c9a87 627264',
    ),
    snow: row(
      'f3f5f6 dfe7ed bac9d4 8195a8 dfe8ea b0c0ca ffffff 4f4a42 84b0c4 dcebf0 bccad2 d2d6d6 cdd7de a5b5c1',
    ),
  },
}

/** A cliff's face, the cracks in it, and the grass hanging over the top */
const CLIFFS: Record<string, Palette> = {
  downland: { cliff: '#f6f3e8', cliffS: '#d3cfc0', cliffL: '#ffffff' },
  'sea-cliff': { cliff: '#94867c', cliffS: '#665b57', cliffL: '#b5a89b' },
  mountain: { cliff: '#868d92', cliffS: '#596167', cliffL: '#abb2b5' },
}
/** What's in the fields: each crop, then its rows. The first is grass for cows and hay */
const FIELDS: Partial<Record<Season, [crop: string, rows: string][]>> = {
  spring: [
    ['#a6cf62', '#98c258'],
    ['#8dbb55', '#79a94a'],
    ['#f2d83c', '#dcbd2c'],
    ['#b08a62', '#9a7550'],
    ['#9cc65e', '#88b352'],
  ],
  summer: [
    ['#a3b957', '#95ac4e'],
    ['#e6c566', '#d0aa4c'],
    ['#9aac52', '#87994a'],
    ['#dcb658', '#c49c44'],
    ['#7fa148', '#6c8d40'],
  ],
  autumn: [
    ['#a8a557', '#99974d'],
    ['#d6bd7c', '#bfa263'],
    ['#94704f', '#7d5c40'],
    ['#a27c58', '#896647'],
    ['#8f9a4f', '#7d8846'],
  ],
  winter: [
    ['#99a36f', '#8c9665'],
    ['#8d7259', '#775e49'],
    ['#87995e', '#778953'],
    ['#927a62', '#7c6551'],
    ['#9ba46c', '#8b945f'],
  ],
  snow: [
    ['#eef2f4', '#dfe7ec'],
    ['#eaeff2', '#cfd8de'],
    ['#edf1f3', '#d8e1e7'],
    ['#e9eef1', '#cbd4da'],
    ['#eef2f4', '#dbe4e9'],
  ],
}
for (const [biome, colours] of Object.entries(CLIFFS))
  for (const palette of Object.values(LAND[biome] ?? {})) Object.assign(palette, colours)
for (const [season, crops] of Object.entries(FIELDS))
  for (const [i, [crop, rows]] of crops.entries())
    Object.assign(LAND.farmland?.[season as Season] ?? {}, {
      [`crop${i + 1}`]: crop,
      [`rows${i + 1}`]: rows,
    })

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
