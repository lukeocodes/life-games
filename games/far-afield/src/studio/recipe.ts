import { type Drawings, drawAnimal } from '../art/beasts.ts'
import { type Box, boxOf } from '../art/box.ts'
import { paletteFor, type Season } from '../art/palette.ts'
import type { Mark, Palette } from '../art/pen.ts'
import { type Facing, type Pose, person } from '../art/person.ts'
import { thing } from '../art/scenery.ts'
import { SHAPES, type Shape } from '../art/shapes.ts'

/**
 * One drawing, as a line of text: a shape, what's different about it, its colours in order, then
 * any one colour to swap for another. `quad cat stripes tail=1.2 #998877 #ddccbb #241f2b=#000000`
 */
export type Recipe = {
  shape: string
  /** Each word, and what's after its `=` if anything is */
  parts: Record<string, string>
  colours: string[]
  swaps: Record<string, string>
}
/** A finished drawing, with every colour written out */
export type Drawn = { marks: Mark[]; box: Box }

/** The landscape each plant's colours come from */
const LANDS: Record<string, string> = {
  acacia: 'savanna',
  fig: 'rainforest',
  oak: 'broadleaf',
  pine: 'conifer',
  bush: 'broadleaf',
}

const HEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i
/** `#ABC` as `#aabbcc`, so the same colour's always written the same way */
export const longHex = (colour: string) =>
  (colour.length === 4 ? colour.replace(/[^#]/g, '$&$&') : colour).toLowerCase()

/** What a shape is, and nothing for names every object has, such as `constructor`. */
export const shapeOf = (name: string): Shape | undefined =>
  Object.hasOwn(SHAPES, name) ? SHAPES[name] : undefined

/**
 * Read a recipe. It leaves out what it can't use and says what that was, so a page can carry on
 * and a command can stop.
 */
export function readRecipe(text: string): { recipe: Recipe; problems: string[] } {
  const [name = '', ...rest] = text.trim().split(/\s+/)
  const problems: string[] = []
  const found = shapeOf(name)
  if (!found) problems.push(`There's no shape called “${name}”.`)
  const shape = found ?? (SHAPES.quad as Shape)
  const recipe: Recipe = {
    shape: found ? name : 'quad',
    parts: {},
    colours: [],
    swaps: {},
  }
  for (const word of found ? rest : []) {
    const [key = '', value] = word.split('=')
    if (key.startsWith('#')) {
      if (!HEX.test(key) || (value !== undefined && !HEX.test(value)))
        problems.push(`“${word}” isn't a colour. Write one like #aa5533.`)
      else if (value !== undefined) recipe.swaps[longHex(key)] = longHex(value)
      else if (recipe.colours.length < shape.colours.length) recipe.colours.push(longHex(key))
      else problems.push(`${shape.name} takes ${shape.colours.length} colours, so ${key} is spare.`)
      continue
    }
    const part = shape.parts.find((each) => each.word === key)
    if (part?.range && value) {
      const [least, most] = part.range
      const n = Number(value)
      if (n >= least && n <= most) recipe.parts[key] = String(n)
      else problems.push(`“${key}” goes from ${least} to ${most}.`)
    } else if (part?.choices && value !== undefined) {
      const chosen = part.many ? value.split('+').filter(Boolean) : [value]
      if (chosen.every((id) => part.choices?.some((option) => option.id === id)))
        recipe.parts[key] = chosen.join('+')
      else problems.push(`“${key}” can be ${part.choices.map(({ id }) => id).join(', ')}.`)
    } else if (part && !part.range && !part.choices && value === undefined) recipe.parts[key] = ''
    else problems.push(`${shape.name} doesn't know “${word}”.`)
  }
  return { recipe, problems }
}

/** The same line of text back again. */
export const writeRecipe = ({ shape, parts, colours, swaps }: Recipe) =>
  [lookOf(shape, parts), ...colours, ...Object.entries(swaps).map((swap) => swap.join('='))].join(
    ' ',
  )
const lookOf = (shape: string, parts: Recipe['parts']) =>
  [shape, ...Object.entries(parts).map(([key, value]) => (value ? `${key}=${value}` : key))].join(
    ' ',
  )

function pictureOf(
  shape: string,
  parts: Recipe['parts'],
  colours: string[],
  drawings: Drawings,
): { marks: Mark[]; palette: Palette; box?: Box } {
  const land = LANDS[shape]
  if (land) {
    const seasons = shapeOf(shape)?.parts.find(({ word }) => word === 'season')?.choices
    const season = (parts.season ?? seasons?.[0]?.id) as Season
    const leafy = season !== 'winter' && season !== 'snow'
    return {
      marks: thing(shape, Number(parts.variety ?? 1) - 1, leafy),
      palette: paletteFor(land, season),
    }
  }
  if (shape === 'person') {
    const { facing = 'SE', arms = 'down', ...looks } = parts
    return person(
      Object.fromEntries(
        Object.entries(looks).map(([part, id]) => [part, id.replaceAll('+', ' ')]),
      ),
      {
        facing: facing as Facing,
        ...(arms === 'down' ? {} : { arms: arms as NonNullable<Pose['arms']> }),
      },
    )
  }
  return drawAnimal(lookOf(shape, parts), colours, drawings)
}

/** Draw it with the game's own art. */
export function draw(recipe: Recipe, drawings: Drawings): Drawn {
  const { shape, parts, colours, swaps } = recipe
  const picture = pictureOf(shape, parts, colours, drawings)
  const { marks, palette } = picture
  const colour = (name: string) => {
    const now = palette[name] ?? (name.startsWith('#') ? name : '#ff00ff')
    const [solid, clear] = [longHex(now.slice(0, 7)), now.slice(7)]
    return (swaps[solid] ?? solid) + (now.length === 9 ? clear : '')
  }
  const inked = (list: Mark[]): Mark[] =>
    list.map((mark) => ({
      ...mark,
      ...('fill' in mark ? { fill: colour(mark.fill) } : {}),
      ...('stroke' in mark ? { stroke: colour(mark.stroke) } : {}),
      ...('shade' in mark ? { shade: colour(mark.shade) } : {}),
      ...('marks' in mark ? { marks: inked(mark.marks) } : {}),
      ...('inner' in mark && mark.inner ? { inner: inked(mark.inner) } : {}),
      ...('over' in mark && mark.over ? { over: inked(mark.over) } : {}),
    }))
  const done = inked(marks)
  return { marks: done, box: picture.box ?? boxOf(done) }
}

/** Every colour in a drawing, in the order it's painted */
export function coloursIn(marks: Mark[]): string[] {
  const found = new Set<string>()
  const look = (list: Mark[]) => {
    for (const mark of list) {
      if ('shade' in mark) found.add(mark.shade)
      if ('fill' in mark) found.add(mark.fill.slice(0, 7))
      if ('stroke' in mark) found.add(mark.stroke.slice(0, 7))
      if ('marks' in mark) look(mark.marks)
      if ('body' in mark) look([...(mark.inner ?? []), ...(mark.over ?? [])])
    }
  }
  look(marks)
  return [...found]
}
