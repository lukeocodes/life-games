import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { type Drawings, drawAnimal } from '../../games/far-afield/src/art/beasts'
import { bird, duck, fowl, owl, pelican, raptor, wader } from '../../games/far-afield/src/art/birds'
import { CLIMBERS } from '../../games/far-afield/src/art/climbers'
import * as fishes from '../../games/far-afield/src/art/fishes'
import * as furry from '../../games/far-afield/src/art/furry'
import * as giants from '../../games/far-afield/src/art/giants'
import * as hoofed from '../../games/far-afield/src/art/hoofed'
import { INSECTS } from '../../games/far-afield/src/art/insects'
import {
  falcon,
  groundHornbill,
  guineafowl,
  sandgrouse,
  vulture,
} from '../../games/far-afield/src/art/landbirds'
import type { Look } from '../../games/far-afield/src/art/look'
import {
  aardvark,
  bat,
  hippo,
  monkey,
  rabbit,
  rhino,
  seal,
} from '../../games/far-afield/src/art/mammals'
import { PATTERNS } from '../../games/far-afield/src/art/patterns'
import type { Mark } from '../../games/far-afield/src/art/pen'
import { REPTILES } from '../../games/far-afield/src/art/reptiles'
import * as seabirds from '../../games/far-afield/src/art/seabirds'
import { EXTRAS, SHAPES } from '../../games/far-afield/src/art/shapes'
import * as small from '../../games/far-afield/src/art/small'
import * as treebirds from '../../games/far-afield/src/art/treebirds'
import * as waterbirds from '../../games/far-afield/src/art/waterbirds'
import { readSeeds } from '../../games/far-afield/src/seeds/read'
import { everythingAlive } from './alive'
import { BASES } from './bases'
import { fileFor } from './files'
import { FOLDERS, KEPT, keptIn, withPictures } from './kept'
import { coloursIn, draw, readRecipe, writeRecipe } from './recipe'
import { surprise } from './surprise'
import { toSvg } from './svg'

const base = `${import.meta.dirname}/..`
const drawings: Drawings = JSON.parse(
  readFileSync(`${base}/../games/far-afield/seeds/base/drawings.json`, 'utf8'),
)
const alive = everythingAlive(readSeeds())
const svgOf = (text: string) => toSvg(draw(readRecipe(text).recipe, drawings))

describe('the list of shapes', () => {
  const { snake, butterfly, insect, spider, snail, crab } = small
  const { slinky, ...furryShapes } = furry
  const { beeEater, ...trees } = treebirds
  const { whaleShark, baskingShark, ...swimmers } = giants
  const drawnBy: Record<string, (look: Look, colours: string[]) => Mark[]> = {
    ...hoofed,
    ...furryShapes,
    ...{ weasel: slinky, mongoose: slinky, genet: slinky },
    ...{ rabbit, hippo, rhino, aardvark, monkey, bat, seal },
    ...{ bird, wader, duck, swan: duck, fowl, raptor, 'perched-owl': owl, pelican },
    ...{ ...seabirds, ...trees, 'bee-eater': beeEater, ...waterbirds },
    ...{ 'ground-hornbill': groundHornbill, sandgrouse, guineafowl, vulture, falcon },
    ...{ ...REPTILES, ...INSECTS, ...CLIMBERS, snake, butterfly, bee: insect, hopper: insect },
    ...{ ant: insect, mantis: insect, beetle: insect, spider, snail, crab },
    ...{ fish: small.fish, eel: small.eel, flatfish: small.flatfish },
    ...{ shark: small.shark, ray: small.ray, ...fishes, ...swimmers },
    ...{ 'whale-shark': whaleShark, 'basking-shark': baskingShark },
  }

  it.each(Object.keys(drawnBy))('offers every word that %s looks for, and no others', (shape) => {
    const asked = new Set<string>()
    const ask = (on: string[]) =>
      drawnBy[shape]?.(
        {
          shape,
          has: (word) => Boolean(asked.add(word)) && on.includes(word),
          size: (word, usual) => (asked.add(word) ? usual : usual),
          kind: (word) => (asked.add(word) ? '' : ''),
        },
        [],
      )
    ask([])
    // Some words are only looked for once another's there
    for (let i = 0; i < 2; i++)
      for (const one of [...asked]) for (const two of [...asked]) ask([one, two])
    const extra = EXTRAS.map(({ word }) => word)
    const listed = SHAPES[shape]?.parts.map(({ word }) => word) ?? []
    expect(listed.filter((word) => !extra.includes(word)).sort()).toEqual([...asked].sort())
    // Every animal has the extras, and none of them means something else to it
    expect(listed).toEqual(expect.arrayContaining(extra))
    expect(extra.filter((word) => asked.has(word))).toEqual([])
  })

  it('knows the colours that each shape starts with', () => {
    for (const [id, { colours, kind }] of Object.entries(SHAPES)) {
      if (kind !== 'animal' || id in drawings.drawings) continue
      const spelled = colours.map(([, colour]) => colour)
      const plain = draw({ shape: id, parts: {}, colours: [], swaps: {} }, drawings)
      const same = draw({ shape: id, parts: {}, colours: spelled, swaps: {} }, drawings)
      expect(same.marks, id).toEqual(plain.marks)
    }
  })

  it('has every hand-drawn animal', () => {
    const drawn = Object.keys(drawings.drawings).filter((id) => id !== 'spotted')
    expect(drawn.filter((id) => !(id in SHAPES))).toEqual([])
  })
})

describe('building up from a base', () => {
  it('offers every base, and none twice', () => {
    for (const { recipe } of BASES) expect(readRecipe(recipe).problems, recipe).toEqual([])
    expect(new Set(BASES.map(({ name }) => name)).size).toBe(BASES.length)
  })

  // One at a time, because all of them together take longer than a test may
  const animals = BASES.map(({ recipe }) => recipe.split(' ')[0] ?? '').filter(
    (shape) => SHAPES[shape]?.kind === 'animal',
  )
  it.each(animals)('puts every pattern on %s', (shape) => {
    const plain = svgOf(`${shape} pattern=plain`)
    for (const pattern of PATTERNS) {
      const text = `${shape} pattern=${pattern} pattern-colour=#12ab34`
      const svg = svgOf(text)
      expect(svg, text).not.toBe(plain)
      expect(svg, text).toContain('#12ab34')
      expect(svg, text).not.toMatch(/NaN|undefined|Infinity|#ff00ff/)
    }
  })

  it('makes room for horns, and for a new height and width', () => {
    const box = (text: string) => draw(readRecipe(text).recipe, drawings).box
    const [left, top, right, bottom] = box('pony')
    expect(box('pony height=1.5 width=0.5')).toEqual([left / 2, top * 1.5, right / 2, bottom * 1.5])
    expect(box('pony horns=lyre')[1]).toBeLessThan(top)
  })

  it('changes the coat of every hand-drawn animal', () => {
    for (const id of Object.keys(drawings.drawings).filter((id) => id !== 'spotted')) {
      const colours = SHAPES[id]?.colours ?? []
      expect(colours.length, id).toBeGreaterThan(0)
      if (id !== 'tortoise') expect(svgOf(`${id} #12ab34`), id).toContain('#12ab34')
    }
  })
})

describe('a recipe', () => {
  it('comes back as it was written', () => {
    for (const text of [
      'antelope small stripes leg=1.2 horns=lyre #998877 #ddccbb #241f2b=#000000',
      'person hair=afro face=freckles+beard facing=NW',
      'tree trunk=forked tall=1.2 season=autumn variety=2',
    ]) {
      const { recipe, problems } = readRecipe(text)
      expect(problems).toEqual([])
      expect(writeRecipe(recipe).split(' ').sort()).toEqual(text.split(' ').sort())
    }
  })

  it('leaves out what it can’t use, and says so', () => {
    const text = 'antelope wings stripes=2 neck=999 leg= horns=none+back #zzz #111 #222 #333 #444'
    const { recipe, problems } = readRecipe(text)
    expect(writeRecipe(recipe)).toBe('antelope #111111 #222222 #333333')
    expect(problems).toHaveLength(7)
    expect(readRecipe('constructor').problems).toHaveLength(1)
  })

  it('swaps one colour and leaves the others', () => {
    const before = coloursIn(draw(readRecipe('red-fox').recipe, drawings).marks)
    const [first = '', ...rest] = before
    const { recipe } = readRecipe(`fox ${first}=#123456`)
    const after = coloursIn(draw(recipe, drawings).marks)
    expect(after).toEqual(['#123456', ...rest])
  })
})

describe('an SVG', () => {
  it('can’t have anything added to it by a name', () => {
    const { recipe } = readRecipe('fox')
    const svg = toSvg(draw(recipe, drawings), {
      title: '</title><script>alert(1)</script>',
      about: '<script>',
      id: '"><script>',
    })
    expect(svg).not.toContain('<script')
  })

  it('gives each clip its own id', () => {
    const ids = [...svgOf('elephant').matchAll(/ id="([^"]+)"/g)].map(([, id]) => id)
    expect(ids.length).toBeGreaterThan(3)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('writes see-through colours in a way every editor reads', () => {
    const svg = svgOf('bee')
    expect(svg).toContain('fill="#ffffff" fill-opacity="0.72"')
    expect(svg).not.toMatch(/"#[\da-f]{8}"/)
  })

  it('draws whatever a surprise comes up with', () => {
    let n = 0
    // The same surprises each time, so a failure can be found again
    const roll = () => Math.abs((Math.sin(++n) * 10_000) % 1)
    for (const shape of Object.keys(SHAPES))
      for (let i = 0; i < 5; i++) {
        const recipe = surprise(shape, roll, ['#dd6a2a', '#241f2b'])
        expect(readRecipe(writeRecipe(recipe)).problems, writeRecipe(recipe)).toEqual([])
        expect(toSvg(draw(recipe, drawings)), shape).not.toMatch(/NaN|undefined|Infinity|#ff00ff/)
      }
  })
})

describe('everything alive in the game', () => {
  it('looks as it does in the game', () => {
    for (const { recipe, kind } of alive) {
      if (kind !== 'animals') continue
      const [look = '', ...colours] = recipe.split(/ (?=#)/)
      const { marks, box } = drawAnimal(look, colours, drawings)
      const mine = draw(readRecipe(recipe).recipe, drawings)
      expect(mine.box, recipe).toEqual(box)
      expect(mine.marks.length, recipe).toBe(marks.length)
    }
  })

  it('has colours for all of it', () => {
    for (const each of alive)
      expect(fileFor(each, drawings), each.id).not.toMatch(/NaN|undefined|#ff00ff/)
  })
})

describe('the pictures kept here', () => {
  it('has 50 animals and 10 trees, all different', () => {
    expect(new Set(KEPT.animals).size).toBe(50)
    expect(new Set(KEPT.trees).size).toBe(10)
  })

  it('is up to date, and so is the README', () => {
    const again = 'Run `pnpm draw --kept` to draw these again'
    for (const folder of FOLDERS) {
      const files = keptIn(folder, alive).map(({ id }) => `${id}.svg`)
      expect(readdirSync(`${base}/${folder}`).sort(), again).toEqual(files.sort())
      for (const each of keptIn(folder, alive))
        expect(
          readFileSync(`${base}/${folder}/${each.id}.svg`, 'utf8') === fileFor(each, drawings),
          `${each.id}: ${again}`,
        ).toBe(true)
    }
    const readme = readFileSync(`${base}/README.md`, 'utf8')
    expect(withPictures(readme, alive) === readme, again).toBe(true)
  })
})
