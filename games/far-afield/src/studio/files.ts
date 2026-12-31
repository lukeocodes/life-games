import type { Drawings } from '../art/beasts.ts'
import type { Alive } from './alive.ts'
import { draw, readRecipe } from './recipe.ts'
import { toSvg } from './svg.ts'

/** The SVG that `graphics` keeps for something in the game */
export const fileFor = ({ id, name, scientific, recipe }: Alive, drawings: Drawings): string =>
  toSvg(draw(readRecipe(recipe).recipe, drawings), {
    title: scientific ? `${name} (${scientific})` : name,
    about: `Made with Far Afield's graphics maker, from: ${recipe}`,
    id,
  })
