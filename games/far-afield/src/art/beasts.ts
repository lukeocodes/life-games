import { bird, duck, fowl, marabou, owl, pelican, raptor, wader } from './birds.ts'
import { type Box, boxOf } from './box.ts'
import { COATS } from './coats.ts'
import { type Look, readLook } from './look.ts'
import { bat, monkey, quad, seal, whale } from './mammals.ts'
import { type Mark, type Palette, shade } from './pen.ts'
import {
  butterfly,
  crab,
  dragon,
  eel,
  fish,
  flatfish,
  frog,
  insect,
  jelly,
  lizard,
  lobster,
  ray,
  shark,
  snail,
  snake,
  spider,
  sunfish,
  turtle,
  unicorn,
} from './small.ts'

/** Hand-drawn animals, which load as a file. Long paths used more than once are in `parts`. */
export type Drawings = { parts: Record<string, string>; drawings: Record<string, Mark[]> }

/** The box round each hand-drawn animal */
const DRAWN: Record<string, Box> = {
  elephant: [14, -263, 369, 0],
  giraffe: [16, -504, 391, 1],
  zebra: [10, -231, 245, 1],
  grevy: [10, -231, 245, 1],
  pony: [10, -231, 245, 1],
  lion: [-40, -169, 241, 9],
  lioness: [-33, -164, 241, 9],
  leopard: [-34, -164, 241, 9],
  cheetah: [-34, -174, 232, 8],
  ostrich: [-6, -273, 182, 2],
  flamingo: [14, -201, 136, 0],
  starling: [-17, -80, 110, 0],
  tortoise: [3, -78, 147, 0],
  dikdik: [18, -151, 148, 1],
  buffalo: [4, -175, 267, 0],
  colobus: [-5, -142, 108, 126],
  chameleon: [-20, -89, 172, 23],
  deer: [10, -400, 322, 1],
  hind: [10, -275, 322, 1],
  spotted: [10, -400, 322, 1],
  fox: [-77, -138, 213, 4],
  badger: [-14, -72, 192, 10],
  squirrel: [-27, -115, 90, 3],
  hedgehog: [-4, -63, 130, 5],
  robin: [-15, -83, 98, 0],
  owl: [-20, -146, 142, -34],
  puffin: [8, -112, 104, 0],
}

/** Which coats a seed's colours replace, with darker and lighter ones made to match */
const DYES: Record<string, [string, number][][]> = {
  giraffe: [
    [
      ['gir', 0],
      ['girL', 0.4],
      ['girS', -0.2],
    ],
    [
      ['girB', 0],
      ['girBD', -0.25],
    ],
  ],
  pony: [
    [
      ['hrs', 0],
      ['hrsS', -0.28],
    ],
    [
      ['hrsL', 0],
      ['mane', 0.1],
    ],
  ],
  lion: [
    [
      ['lio', 0],
      ['lioL', 0.4],
      ['lioS', -0.25],
    ],
    [
      ['mane', 0],
      ['maneS', -0.3],
    ],
  ],
  flamingo: [
    [
      ['fla', 0],
      ['flaS', -0.12],
    ],
    [
      ['flaR', 0],
      ['flaL', -0.1],
    ],
  ],
  deer: [
    [
      ['dee', 0],
      ['deeS', -0.25],
      ['deeD', -0.35],
      ['deeDD', -0.5],
    ],
    [['deeL', 0]],
  ],
  squirrel: [
    [
      ['sqT', 0],
      ['foxS', -0.35],
    ],
    [['sq', 0]],
  ],
  chameleon: [
    [
      ['cha', 0],
      ['chaS', -0.4],
    ],
    [['chaL', 0]],
  ],
}
for (const id of ['hind', 'spotted']) DYES[id] = DYES.deer ?? []

const SHAPES: Record<string, (look: Look, colours: string[]) => Mark[]> = {
  quad,
  monkey,
  bat,
  seal,
  whale,
  dolphin: whale,
  bird,
  wader,
  duck,
  swan: duck,
  fowl,
  raptor,
  'perched-owl': owl,
  pelican,
  marabou,
  snake,
  lizard,
  newt: lizard,
  croc: lizard,
  frog,
  butterfly,
  moth: butterfly,
  bee: insect,
  dragonfly: insect,
  hopper: insect,
  ant: insect,
  mantis: insect,
  beetle: insect,
  spider,
  snail,
  crab,
  lobster: (_, colours) => lobster(colours),
  jelly: (_, colours) => jelly(colours),
  turtle,
  fish,
  eel,
  flatfish,
  shark,
  ray,
  sunfish: (_, colours) => sunfish(colours),
  dragon: (_, colours) => dragon(colours),
}

export type Picture = { marks: Mark[]; box: Box; palette: Palette }

/** The word for a drawing that a seed's look asks for: `hind spots` is the spotted one. */
const drawnAs = ({ shape, has }: Look) =>
  has('spots') && (shape === 'hind' || shape === 'deer') ? 'spotted' : shape

export const canDraw = (look: string) => {
  const { shape } = readLook(look)
  return shape in DRAWN || shape in SHAPES || shape === 'unicorn'
}

const boxes = new Map<string, Box>()

/** How much room an animal takes up in its drawing. */
export function boxFor(text: string, colours: string[]): Box {
  const look = readLook(text)
  const drawn = DRAWN[drawnAs(look)]
  if (drawn) return drawn
  if (look.shape === 'unicorn') return [10, -300, 245, 1]
  let box = boxes.get(text)
  if (!box) {
    box = boxOf(SHAPES[look.shape]?.(look, colours) ?? [])
    boxes.set(text, box)
  }
  return box
}

/** Everything needed to draw one animal. */
export function drawAnimal(
  text: string,
  colours: string[],
  { parts, drawings }: Drawings,
): Picture {
  const look = readLook(text)
  const box = boxFor(text, colours)
  const whole = (marks: Mark[]): Mark[] =>
    marks.map((mark) => ({
      ...mark,
      ...('d' in mark ? { d: parts[mark.d] ?? mark.d } : {}),
      ...('marks' in mark ? { marks: whole(mark.marks) } : {}),
      ...('inner' in mark && mark.inner ? { inner: whole(mark.inner) } : {}),
      ...('over' in mark && mark.over ? { over: whole(mark.over) } : {}),
    }))
  if (look.shape === 'unicorn')
    return {
      marks: unicorn(whole(drawings.pony ?? [])),
      box,
      palette: {
        ...COATS,
        hrs: '#fbf8f2',
        hrsS: '#c9c4d6',
        hrsL: '#ffffff',
        mane: '#d9cbe8',
        maneS: '#b3a3cc',
      },
    }
  const name = drawnAs(look)
  const drawing = drawings[name]
  if (!drawing) return { marks: SHAPES[look.shape]?.(look, colours) ?? [], box, palette: {} }
  const palette = { ...COATS }
  colours.forEach((colour, i) => {
    for (const [coat, by] of DYES[name]?.[i] ?? []) palette[coat] = shade(colour, by)
  })
  return { marks: whole(drawing), box, palette }
}

/** How big an animal is on the map. Small ones are drawn bigger than life, so they can be seen. */
export const reachOf = (cm: number) => Math.max(9, 84 * (cm / 175) ** 0.6)

/** How many times bigger than its drawing an animal is on the map. */
export function scaleOf(look: string, colours: string[], cm: number): number {
  const [left, top, right, bottom] = boxFor(look, colours)
  return reachOf(cm) / Math.max(right - left, bottom - top)
}
