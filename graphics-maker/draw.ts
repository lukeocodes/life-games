import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { relative, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import type { Drawings } from '../games/far-afield/src/art/beasts.ts'
import { SHAPES } from '../games/far-afield/src/art/shapes.ts'
import { readSeeds } from '../games/far-afield/src/seeds/read.ts'
import { type Alive, everythingAlive } from './src/alive.ts'
import { aboutOf, fileFor } from './src/files.ts'
import { FOLDERS, keptIn, withPictures } from './src/kept.ts'
import { draw, readRecipe, shapeOf } from './src/recipe.ts'
import { toSvg } from './src/svg.ts'

const HELP = `Draw anything alive in Far Afield, or something new, as an SVG or a PNG.

  pnpm draw red-fox                        Something from the game
  pnpm draw red-fox lion osprey --png      Several at once, as PNGs
  pnpm draw "pony pattern=stripes"         Something new, from a base and some words
  pnpm draw "english-oak season=autumn"    A plant in one season. It shows them all otherwise
  pnpm draw "red-fox #dd6a2a=#4a90d9"      Something from the game, with a colour swapped
  pnpm draw --all --out everything         Everything alive in the game
  pnpm draw --kept                         The ones in graphics-maker, and its README, again

  pnpm draw --list                         Everything in the game. Add words to search
  pnpm draw --shapes                       Every base. Add one to see what it can have

  --png            Make PNGs, not SVGs
  --size 1024      How many pixels a PNG's longest side is
  --background #fff
  --name my-cat    What to call the file
  --out folder     Where to put it`

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    all: { type: 'boolean' },
    kept: { type: 'boolean' },
    list: { type: 'boolean' },
    shapes: { type: 'boolean' },
    help: { type: 'boolean', short: 'h' },
    png: { type: 'boolean' },
    size: { type: 'string', default: '1024' },
    background: { type: 'string' },
    name: { type: 'string' },
    out: { type: 'string' },
  },
})

/** Say what's wrong, and stop */
function stop(...problems: string[]): never {
  console.error(problems.join('\n'))
  process.exit(1)
}

const here = process.env.INIT_CWD ?? process.cwd()
const size = Number(values.size)
if (!Number.isInteger(size) || size < 16 || size > 8192)
  stop('--size is a whole number from 16 to 8192.')
if (values.background && !/^#([\da-f]{3}|[\da-f]{6})$/i.test(values.background))
  stop('--background is a colour like #aa5533.')

if (values.all && !values.out) stop('--all makes hundreds of files, so say where with --out.')

const alive = everythingAlive(readSeeds())
const drawings: Drawings = JSON.parse(
  readFileSync(`${import.meta.dirname}/../games/far-afield/seeds/base/drawings.json`, 'utf8'),
)

if (values.list) list()
else if (values.shapes) shapes()
else if (values.kept) keep()
else if (values.help || (!values.all && !positionals.length)) console.log(HELP)
else await save(values.all ? alive : positionals.map(find))

/** Draw this repository's own again. They're always plain SVGs, so nothing else counts here. */
function keep() {
  const root = import.meta.dirname
  for (const folder of FOLDERS) {
    rmSync(`${root}/${folder}`, { recursive: true, force: true })
    mkdirSync(`${root}/${folder}`)
    for (const each of keptIn(folder, alive))
      writeFileSync(`${root}/${folder}/${each.id}.svg`, fileFor(each, drawings))
  }
  const readme = `${root}/README.md`
  writeFileSync(readme, withPictures(readFileSync(readme, 'utf8'), alive))
  console.log('Drew the pictures in graphics-maker, and put them in its README')
}

/** A thing from the game, a new recipe, or the first with some of the second */
function find(text: string): Alive {
  const [first = '', ...rest] = text.trim().split(/\s+/)
  const known = alive.find(({ id }) => id === first)
  if (!known && !shapeOf(first)) {
    const near = alive.filter(({ id }) => id.includes(first.toLowerCase())).slice(0, 8)
    stop(
      `There's nothing called “${first}”.`,
      near.length
        ? `Did you mean ${near.map(({ id }) => id).join(', ')}?`
        : 'Try --list or --shapes.',
    )
  }
  const recipe = known ? [known.recipe, ...rest].join(' ') : text
  // The game's own recipes can have words that a drawing doesn't use, which is fine
  const old = known ? readRecipe(known.recipe).problems : []
  const problems = readRecipe(recipe).problems.filter((problem) => !old.includes(problem))
  if (problems.length) stop(...problems)
  const name = values.name && positionals.length === 1 ? values.name : ''
  if (name && !/^[\w-]+$/.test(name)) stop('--name is letters, numbers and dashes.')
  const id = name || (rest.length ? `my-${first}` : first)
  return {
    ...(known ?? { scientific: '', kind: 'animals', group: '' }),
    id,
    name: known?.name ?? shapeOf(first)?.name ?? '',
    recipe,
  }
}

async function save(things: Alive[]) {
  // Only needed for PNGs, and it's a large file
  const { Resvg } = values.png ? await import('@resvg/resvg-js') : {}
  const folder = values.out ? resolve(here, values.out) : here
  for (const { id, name, kind, recipe } of things) {
    const svg = toSvg(draw(readRecipe(recipe).recipe, drawings), {
      title: name,
      about: aboutOf(recipe),
      id,
      ...(values.background ? { background: values.background } : {}),
    })
    const into = values.all ? `${folder}/${kind}` : folder
    mkdirSync(into, { recursive: true })
    const file = `${into}/${id}.${Resvg ? 'png' : 'svg'}`
    const [, wide = 1, high = 1] = /width="(\d+)" height="(\d+)"/.exec(svg)?.map(Number) ?? []
    const fit = { mode: wide > high ? 'width' : 'height', value: size } as const
    writeFileSync(
      file,
      Resvg
        ? new Resvg(svg, { fitTo: fit, font: { loadSystemFonts: false } }).render().asPng()
        : svg,
    )
    if (!values.all) console.log(relative(here, file))
  }
  if (values.all) console.log(`Drew ${things.length} things in ${relative(here, folder) || '.'}`)
}

function list() {
  const search = positionals.join(' ').toLowerCase()
  for (const { id, name, scientific, group } of alive) {
    const line = [id.padEnd(34), name, scientific && `(${scientific})`, `· ${group}`]
    if (line.join(' ').toLowerCase().includes(search)) console.log(line.filter(Boolean).join(' '))
  }
}

function shapes() {
  if (!positionals.length) {
    for (const [id, { name, group }] of Object.entries(SHAPES))
      console.log(`${id.padEnd(14)} ${name} · ${group}`)
    return
  }
  for (const id of positionals) {
    const shape = shapeOf(id) ?? stop(`There's no shape called “${id}”.`)
    const flags = shape.parts.filter(({ choices, range, colour }) => !choices && !range && !colour)
    console.log(`${id}: ${shape.name}`)
    if (flags.length) console.log(`  ${flags.map(({ word }) => word).join(' ')}`)
    for (const { word, range, choices, many, colour } of shape.parts) {
      if (colour) console.log(`  ${word}=${colour}`)
      if (range) console.log(`  ${word}=${range[2]}  from ${range[0]} to ${range[1]}`)
      if (choices)
        console.log(
          `  ${word}=${choices.map(({ id }) => id).join('|')}${many ? '  (join with +)' : ''}`,
        )
    }
    if (shape.colours.length)
      console.log(`  Colours, in order: ${shape.colours.map((each) => each.join(' ')).join(', ')}`)
  }
}
