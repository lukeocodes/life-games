import type { Drawings } from '../../games/far-afield/src/art/beasts.ts'
import type { Alive } from './alive.ts'
import { draw, readRecipe } from './recipe.ts'
import { toSvg } from './svg.ts'

/** What every file says about itself: that anyone can use it, and how to draw it again */
export const aboutOf = (recipe: string) =>
  `Free to use for anything (CC0). Made with https://github.com/lukeocodes/life-games from: ${recipe}`

/** The SVG for something in the game */
export const fileFor = ({ id, name, scientific, recipe }: Alive, drawings: Drawings): string =>
  toSvg(draw(readRecipe(recipe).recipe, drawings), {
    title: scientific ? `${name} (${scientific})` : name,
    about: aboutOf(recipe),
    id,
  })
