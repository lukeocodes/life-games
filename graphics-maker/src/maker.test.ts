import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { type Drawings, drawAnimal } from '../../games/far-afield/src/art/beasts'
import { bird, duck, fowl, owl, pelican, raptor, wader } from '../../games/far-afield/src/art/birds'
import type { Look } from '../../games/far-afield/src/art/look'
import { bat, monkey, quad, seal, whale } from '../../games/far-afield/src/art/mammals'
import type { Mark } from '../../games/far-afield/src/art/pen'
import { SHAPES } from '../../games/far-afield/src/art/shapes'
import * as small from '../../games/far-afield/src/art/small'
import { readSeeds } from '../../games/far-afield/src/seeds/read'
import { everythingAlive } from './alive'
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
  const { snake, lizard, frog, butterfly, insect, spider, snail, crab, turtle } = small
  const drawnBy: Record<string, (look: Look, colours: string[]) => Mark[]> = {
    ...{ quad, monkey, bat, seal, whale, dolphin: whale },
    ...{ bird, wader, duck, swan: duck, fowl, raptor, 'perched-owl': owl, pelican },
    ...{ snake, lizard, newt: lizard, croc: lizard, frog, turtle },
    ...{ butterfly, moth: butterfly, bee: insect, dragonfly: insect, hopper: insect },
    ...{ ant: insect, mantis: insect, beetle: insect, spider, snail, crab },
    ...{ fish: small.fish, eel: small.eel, flatfish: small.flatfish },
    ...{ shark: small.shark, ray: small.ray },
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
    expect(SHAPES[shape]?.parts.map(({ word }) => word).sort()).toEqual([...asked].sort())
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

describe('a recipe', () => {
  it('comes back as it was written', () => {
    for (const text of [
      'quad cat stripes tail=1.2 horns=lyre #998877 #ddccbb #241f2b=#000000',
      'person hair=afro face=freckles+beard facing=NW',
      'tree trunk=forked tall=1.2 season=autumn variety=2',
    ]) {
      const { recipe, problems } = readRecipe(text)
      expect(problems).toEqual([])
      expect(writeRecipe(recipe).split(' ').sort()).toEqual(text.split(' ').sort())
    }
  })

  it('leaves out what it can’t use, and says so', () => {
    const text = 'quad wings stripes=2 long=999 leg= horns=none+back #zzz #111 #222 #333 #444'
    const { recipe, problems } = readRecipe(text)
    expect(writeRecipe(recipe)).toBe('quad #111111 #222222 #333333')
    expect(problems).toHaveLength(7)
    expect(readRecipe('constructor').problems).toHaveLength(1)
  })

  it('swaps one colour and leaves the others', () => {
    const before = coloursIn(draw(readRecipe('red-fox').recipe, drawings).marks)
    const [first = '', ...rest] = before
    const { recipe } = readRecipe(`quad ${first}=#123456`)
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
