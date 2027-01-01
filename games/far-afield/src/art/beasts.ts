import { bird, duck, fowl, marabou, owl, pelican, raptor, wader } from './birds.ts'
import { type Box, boxOf } from './box.ts'
import { CLIMBERS } from './climbers.ts'
import { COATS } from './coats.ts'
import * as fishes from './fishes.ts'
import {
  beaver,
  cat,
  dog,
  hyena,
  hyrax,
  mole,
  mouse,
  pangolin,
  porcupine,
  shrew,
  slinky,
} from './furry.ts'
import * as giants from './giants.ts'
import { antelope, cow, goat, pig, sheep, wildebeest } from './hoofed.ts'
import { INSECTS } from './insects.ts'
import { falcon, groundHornbill, guineafowl, sandgrouse, vulture } from './landbirds.ts'
import { type Look, readLook } from './look.ts'
import { aardvark, bat, hippo, horns, monkey, rabbit, rhino, seal } from './mammals.ts'
import { hornsOn, patterned } from './patterns.ts'
import { fill, line, type Mark, type Palette, shade } from './pen.ts'
import { REPTILES } from './reptiles.ts'
import * as seabirds from './seabirds.ts'
import {
  butterfly,
  crab,
  dragon,
  eel,
  fish,
  flatfish,
  insect,
  jelly,
  lobster,
  ray,
  shark,
  snail,
  snake,
  spider,
  sunfish,
  unicorn,
} from './small.ts'
import * as treebirds from './treebirds.ts'
import * as waterbirds from './waterbirds.ts'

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
      ['nose', 0],
      ['mane', 0.1],
    ],
    [
      ['ink', 0],
      ['ink2', 0.2],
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
/** The rest, more briefly: each colour's coats, and how much lighter or darker they are */
const MORE_DYES: Record<string, string> = {
  elephant: 'ele eleL.25 eleM-.12 eleS-.3 eleD-.5, ivory ivoryS-.2',
  zebra: 'zeb zebS-.2, ink ink2.15',
  grevy: 'zeb zebS-.2, ink ink2.15',
  lioness: 'lio lioS-.25, lioL',
  leopard: 'lep lepS-.2, lepL, lepK lepR.35',
  cheetah: 'che cheS-.2, cheL, ink',
  dikdik: 'dik dikL.15 dikS-.25, ivory',
  buffalo: 'buf bufL.15 bufS-.35, horn hornS-.3',
  fox: 'fox foxS-.28, ivory, ink',
  badger: 'bad badL.35 badS-.33, ivory ivoryS-.2, ink',
  hedgehog: 'hed badS-.2, dikL dikS-.3',
  ostrich: 'ostB, ost ostS-.18',
  starling: 'sta staD-.4 staL.3, rufous rufousS-.25',
  robin: 'rob robS-.25, robR',
  colobus: 'blk blkL.25, fur furS-.2',
  puffin: 'blk blkL.25, pufO',
  owl: 'owl owlS-.2, ivory ivoryS-.2',
  tortoise: 'torL, torB, tor torS-.35',
}
for (const [id, dyes] of Object.entries(MORE_DYES))
  DYES[id] = dyes.split(', ').map((coats) =>
    coats.split(' ').map((coat): [string, number] => {
      const [, name = '', by = 0] = /^([a-zA-Z]+2?)(-?\.\d+)?$/.exec(coat) ?? []
      return [name, Number(by)]
    }),
  )

const { whaleShark, baskingShark, ...swimmers } = giants
const { beeEater, ...trees } = treebirds
const SHAPES: Record<string, (look: Look, colours: string[]) => Mark[]> = {
  antelope,
  cow,
  wildebeest,
  goat,
  sheep,
  pig,
  cat,
  dog,
  hyena,
  weasel: slinky,
  mongoose: slinky,
  genet: slinky,
  mouse,
  shrew,
  mole,
  beaver,
  porcupine,
  pangolin,
  hyrax,
  rabbit,
  hippo,
  rhino,
  aardvark,
  monkey,
  bat,
  seal,
  ...swimmers,
  'whale-shark': whaleShark,
  'basking-shark': baskingShark,
  bird,
  wader,
  duck,
  swan: duck,
  fowl,
  raptor,
  'perched-owl': owl,
  ...seabirds,
  ...trees,
  'bee-eater': beeEater,
  ...waterbirds,
  'ground-hornbill': groundHornbill,
  sandgrouse,
  guineafowl,
  vulture,
  falcon,
  pelican,
  marabou,
  snake,
  ...REPTILES,
  ...INSECTS,
  ...CLIMBERS,
  butterfly,
  bee: insect,
  hopper: insect,
  ant: insect,
  mantis: insect,
  beetle: insect,
  spider,
  snail,
  crab,
  lobster: (_, colours) => lobster(colours),
  jelly: (_, colours) => jelly(colours),
  fish,
  ...fishes,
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
  const drawn = look.shape === 'unicorn' ? UNICORN : DRAWN[drawnAs(look)]
  if (drawn && !CHANGED.some(look.has)) return drawn
  let box = boxes.get(text)
  if (!box) {
    box = drawn ?? boxOf(SHAPES[look.shape]?.(look, colours) ?? [])
    if (drawn && look.has('horns')) {
      const more = boxOf(hornsOn(drawnAs(look), horns(look.kind('horns'), INK)))
      box = [0, 1, 2, 3].map((i) =>
        (i < 2 ? Math.min : Math.max)(box?.[i] ?? 0, more[i] ?? 0),
      ) as Box
    }
    const [wide, high] = [look.size('width', 1), look.size('height', 1)]
    box = [box[0] * wide, box[1] * high, box[2] * wide, box[3] * high]
    boxes.set(text, box)
  }
  return box
}
const UNICORN: Box = [10, -300, 245, 1]
const INK = '#241f2b'
/** Words that change how much room a hand-drawn animal takes up */
const CHANGED = ['horns', 'width', 'height']

/** Everything needed to draw one animal. */
export function drawAnimal(text: string, colours: string[], all: Drawings): Picture {
  const look = readLook(text)
  const { marks, palette } = marksOf(look, colours, all)
  const [wide, high] = [look.size('width', 1), look.size('height', 1)]
  return {
    marks: wide === 1 && high === 1 ? marks : [{ move: [wide, 0, 0, high, 0, 0], marks }],
    box: boxFor(text, colours),
    palette,
  }
}

function marksOf(
  look: Look,
  colours: string[],
  { parts, drawings }: Drawings,
): Omit<Picture, 'box'> {
  const whole = (marks: Mark[]): Mark[] =>
    marks.map((mark) => ({
      ...mark,
      ...('d' in mark ? { d: parts[mark.d] ?? mark.d } : {}),
      ...('marks' in mark ? { marks: whole(mark.marks) } : {}),
      ...('inner' in mark && mark.inner ? { inner: whole(mark.inner) } : {}),
      ...('over' in mark && mark.over ? { over: whole(mark.over) } : {}),
    }))
  if (look.shape === 'unicorn') {
    const palette = {
      ...COATS,
      hrs: '#fbf8f2',
      hrsS: '#c9c4d6',
      hrsL: '#ffffff',
      nose: '#ffffff',
      mane: '#d9cbe8',
      maneS: '#b3a3cc',
    }
    const horse = patterned(drawings.pony ?? [], 'pony', look, palette, drawings)
    return { marks: unicorn(whole(horse)), palette }
  }
  const name = drawnAs(look)
  const drawn = drawings[name]
  if (!drawn) {
    const marks = SHAPES[look.shape]?.(look, colours) ?? []
    return { marks: patterned(marks, look.shape, look, {}, drawings), palette: {} }
  }
  const drawing = special(look, drawn)
  const palette = { ...COATS }
  colours.forEach((colour, i) => {
    for (const [coat, by] of DYES[name]?.[i] ?? []) palette[coat] = shade(colour, by)
  })
  // A pale nose is the only pale thing on a horse's head
  if (name === 'pony' && look.has('dark-nose')) palette.nose = palette.ink ?? INK
  const marks = patterned(drawing, name, look, palette, drawings)
  // A water deer's, which hang down from under its nose
  const tusks: Mark[] =
    look.shape === 'hind' && look.has('tusk') ? [line('M279 -211q3 11 -3 19', '#f6eedb', 4.5)] : []
  return {
    marks: [...hornsOn(name, horns(look.kind('horns'), INK)), ...whole(marks), ...tusks],
    palette,
  }
}

/** A few hand-drawn animals have a near relation that only differs in one or two places. */
function special({ shape, has }: Look, marks: Mark[]): Mark[] {
  // A flap-necked chameleon has no horns, and a flap of skin at the back of its head
  if (shape === 'chameleon' && has('flap'))
    return [
      ...marks.filter((mark) => !('fill' in mark) || !['horn', 'hornS'].includes(mark.fill)),
      line('M96 -60Q104 -70 112 -66', 'chaS', 7),
    ]
  // An Angolan colobus is white on its cheeks and shoulders, and at the tip of a black tail
  if (shape === 'colobus' && has('shoulders'))
    return marks.map((mark, i) => {
      if (i === 0 && 'd' in mark)
        return {
          clip: [mark.d],
          marks: [fill('M-40 -40h120v180h-120z', 'blkL'), fill('M-40 92h120v60h-120z', 'fur')],
        }
      return i === 2 ? { move: [0.75, 0, 0, 0.5, 11, -46], marks: [mark] } : mark
    })
  return marks
}

/** How big an animal is on the map. Small ones are drawn bigger than life, so they can be seen. */
export const reachOf = (cm: number) => Math.max(9, 84 * (cm / 175) ** 0.6)

/** How many times bigger than its drawing an animal is on the map. */
export function scaleOf(look: string, colours: string[], cm: number): number {
  const [left, top, right, bottom] = boxFor(look, colours)
  return reachOf(cm) / Math.max(right - left, bottom - top)
}
