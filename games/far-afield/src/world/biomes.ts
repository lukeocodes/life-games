/** How each landscape grows. Numbers are out of 255 unless they say otherwise. */
export type Growth = {
  tree: 'acacia' | 'fig' | 'oak' | 'pine'
  /** Tiles between trees */
  spacing: number
  /** How much of the land has trees on it */
  cover: number
  /** How much of the land is lakes and ponds */
  lakes: number
  /** How wide rivers are. 0 is none */
  river: number
  rocks: number
}

/** Only landscapes in open places. The tests say if one is missing. */
export const GROWTH: Record<string, Growth> = {
  savanna: { tree: 'acacia', spacing: 5, cover: 112, lakes: 46, river: 0, rocks: 5 },
  rainforest: { tree: 'fig', spacing: 3, cover: 190, lakes: 40, river: 5, rocks: 3 },
  broadleaf: { tree: 'oak', spacing: 4, cover: 130, lakes: 48, river: 5, rocks: 3 },
  conifer: { tree: 'pine', spacing: 4, cover: 145, lakes: 62, river: 5, rocks: 8 },
}
