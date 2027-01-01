/** How each landscape grows. Numbers are out of 255 unless they say otherwise. */
export type Growth = {
  /** Tiles between trees */
  spacing: number
  /** How much of the land has trees on it */
  cover: number
  /** How much of the land is lakes and ponds */
  lakes: number
  /** How wide rivers are. 0 is none */
  river: number
  rocks: number
  /** Whether paths cross the water to anywhere big that it cuts off */
  bridges?: boolean
  /** Bushes, out of 1,000 */
  bushes?: number
  /** How often there's a tree out in the open, where one could stand. Out of 100 */
  lone?: number
  /** What's thick round the edge. Woods, if it doesn't say */
  edge?: 'bushes' | 'rocks'
  /** Tiles across each field. Hedges go round them, with a gap for a gate */
  fields?: number
  /** What the land falls into the sea over, between its coves */
  cliffs?: 'chalk' | 'rock'
  /** How much of the land is bare rock and boulders */
  crags?: number
}

/** Only landscapes in open places. The tests say if one is missing. */
export const GROWTH: Record<string, Growth> = {
  savanna: { spacing: 5, cover: 112, lakes: 46, river: 0, rocks: 5 },
  rainforest: { spacing: 3, cover: 190, lakes: 40, river: 5, rocks: 3 },
  broadleaf: { spacing: 4, cover: 130, lakes: 48, river: 5, rocks: 3 },
  conifer: { spacing: 4, cover: 145, lakes: 62, river: 5, rocks: 8 },
  farmland: {
    bridges: true,
    spacing: 4,
    cover: 40,
    lakes: 34,
    river: 4,
    rocks: 0,
    lone: 2,
    bushes: 1,
    fields: 13,
  },
  grassland: {
    bridges: true,
    spacing: 4,
    cover: 52,
    lakes: 38,
    river: 5,
    rocks: 2,
    lone: 12,
    bushes: 9,
  },
  downland: {
    bridges: true,
    spacing: 4,
    cover: 62,
    lakes: 20,
    river: 0,
    rocks: 2,
    lone: 12,
    bushes: 9,
    edge: 'bushes',
    cliffs: 'chalk',
  },
  heath: {
    bridges: true,
    spacing: 4,
    cover: 62,
    lakes: 42,
    river: 3,
    rocks: 2,
    lone: 13,
    bushes: 46,
  },
  moorland: {
    bridges: true,
    spacing: 5,
    cover: 62,
    lakes: 48,
    river: 4,
    rocks: 9,
    lone: 18,
    bushes: 34,
    edge: 'bushes',
    crags: 52,
  },
  mountain: {
    bridges: true,
    spacing: 4,
    cover: 66,
    lakes: 54,
    river: 4,
    rocks: 16,
    lone: 22,
    bushes: 8,
    edge: 'rocks',
    cliffs: 'rock',
    crags: 104,
  },
  fen: { bridges: true, spacing: 4, cover: 54, lakes: 64, river: 5, rocks: 0, lone: 14, bushes: 9 },
  'sea-cliff': {
    bridges: true,
    spacing: 4,
    cover: 66,
    lakes: 26,
    river: 2,
    rocks: 10,
    lone: 26,
    bushes: 16,
    edge: 'bushes',
    cliffs: 'rock',
    crags: 50,
  },
  'temperate-rainforest': {
    bridges: true,
    spacing: 3,
    cover: 186,
    lakes: 52,
    river: 7,
    rocks: 14,
    crags: 40,
  },
}
