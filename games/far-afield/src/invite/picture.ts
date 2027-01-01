import type { Drawings } from '../art/beasts.ts'
import { drawLiving } from '../art/living.ts'
import { recoloured, writeMarks } from '../art/svg.ts'
import { partnerOf } from '../play/meet.ts'
import type { AnimalSeed, PlantSeed } from '../seeds/types.ts'
import { roll } from '../world/random.ts'
import type { Letterings, Weight } from './lettering.ts'
import name from './name.svg?raw'
import { caughtWords, type Invite } from './words.ts'

/**
 * The picture that goes with an invite, drawn from nothing but the animal and how many there were.
 * Its look, its skies and its sizes come from the Far Afield design system's link preview.
 */

const [WIDE, HIGH] = [1200, 630]

type Sky = {
  top: string
  ray: string
  sun: string
  halo: string
  far: string
  mid: string
  near: string
  fore: string
  tuft: string
  words: string
}
const DAY: Sky = {
  top: '#9fd0cf',
  ray: '#aed9d4',
  sun: '#fff6d8',
  halo: '#d3ebd9',
  far: '#8fb7a6',
  mid: '#86ad6a',
  near: '#6b9650',
  fore: '#2f5138',
  tuft: '#234030',
  words: '#17332c',
}
const DAWN: Sky = {
  top: '#e8a04a',
  ray: '#efb35c',
  sun: '#ffeeb8',
  halo: '#f9cf7c',
  far: '#c98a5a',
  mid: '#a88a4a',
  near: '#7d8443',
  fore: '#3a5234',
  tuft: '#2c4028',
  words: '#2b1a10',
}
const DUSK: Sky = {
  top: '#d8563a',
  ray: '#e26e42',
  sun: '#ffdf9d',
  halo: '#f0a13f',
  far: '#9c4a4a',
  mid: '#7a4a4c',
  near: '#7d6748',
  fore: '#2f3f37',
  tuft: '#22332b',
  words: '#fff6e6',
}
const NIGHT: Sky = {
  top: '#22355a',
  ray: '#294068',
  sun: '#f2ead0',
  halo: '#3a5580',
  far: '#1f3a55',
  mid: '#2a5058',
  near: '#3f6a5c',
  fore: '#15291f',
  tuft: '#0f1d17',
  words: '#f6eed8',
}
/** Under the sea, and under a river */
const [SEA, RIVER] = [
  { top: '#2b8b9d', light: '#47a3ae', surface: '#8fd0cf', far: '#1f6f80', near: '#175766' },
  { top: '#5f9a86', light: '#76ab95', surface: '#b5d6c0', far: '#47796a', near: '#335c52' },
]
const PALE = '#fff6e6'
const CARD = '#fffaf0'

const path = (fill: string, d: string) => `<path fill="${fill}" d="${d}"/>`
const line = (stroke: string, width: number, d: string) =>
  `<path fill="none" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" d="${d}"/>`
const circle = (x: number, y: number, r: number, fill: string) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`

/** A rolling edge through some heights, spread evenly across, and everything below it */
function hill(heights: number[], colour: string) {
  const step = WIDE / (heights.length - 1)
  const curves = heights.slice(1).map((y, i) => {
    const middle = (i + 0.5) * step
    return `C${middle} ${heights[i]} ${middle} ${y} ${(i + 1) * step} ${y}`
  })
  return path(colour, `M0 ${heights[0]}${curves.join('')}V${HIGH}H0Z`)
}

/** Light from a low sun */
function rays(x: number, y: number, colour: string, many = 17) {
  const at = (angle: number) =>
    `${(x + 1400 * Math.cos(angle)).toFixed(1)} ${(y + 1400 * Math.sin(angle)).toFixed(1)}`
  const each = Math.PI / many
  return path(
    colour,
    Array.from({ length: many }, (_, i) => {
      const middle = Math.PI + (i + 0.5) * each
      return `M${x} ${y}L${at(middle - each / 4)}L${at(middle + each / 4)}Z`
    }).join(''),
  )
}

const tuft = (x: number, y: number, k: number, colour: string) =>
  `<g transform="translate(${x} ${y}) scale(${k})">${line(colour, 3.4, 'M-9 0q-2 -9 -5 -13M-3 0q0 -12 -2 -19M3 0q0 -12 3 -18M9 0q2 -8 6 -12')}</g>`

/** The four corners of a viewfinder */
function corners(left: number, top: number, right: number, bottom: number) {
  const [long, r] = [46, 20]
  return line(
    CARD,
    15,
    `M${left} ${top + r + long}V${top + r}a${r} ${r} 0 0 1 ${r} -${r}h${long}` +
      `M${right - r - long} ${top}h${long}a${r} ${r} 0 0 1 ${r} ${r}v${long}` +
      `M${right} ${bottom - r - long}v${long}a${r} ${r} 0 0 1 -${r} ${r}h-${long}` +
      `M${left + r + long} ${bottom}h-${long}a${r} ${r} 0 0 1 -${r} -${r}v-${long}`,
  )
}

/** How wide some words are, at a size of 1 */
function widthOf(text: string, { letters, pairs }: Letterings[Weight]) {
  let wide = 0
  for (const [i, letter] of [...text].entries())
    wide += (letters[letter]?.[0] ?? 0) + (pairs[letter + (text[i + 1] ?? '')] ?? 0)
  return wide / 1000
}

function write(
  text: string,
  x: number,
  y: number,
  size: number,
  colour: string,
  lettering: Letterings[Weight],
) {
  let along = 0
  const shapes = [...text].map((letter, i) => {
    const [wide, outline] = lettering.letters[letter] ?? [0, '']
    const here = along
    along += wide + (lettering.pairs[letter + (text[i + 1] ?? '')] ?? 0)
    return outline && `<path transform="translate(${here})" d="${outline}"/>`
  })
  return `<g fill="${colour}" transform="translate(${x} ${y}) scale(${size / 1000})">${shapes.join('')}</g>`
}

/** Break words into lines, at the biggest size that fits them all in */
function wrapped(text: string, wide: number, high: number, lettering: Letterings[Weight]) {
  for (let size = 96; ; size -= 4) {
    const lines: string[] = []
    // `a` never has a line to itself
    for (const word of text.match(/^an? \S+|\S+/g) ?? []) {
      const longer = `${lines.at(-1) ?? ''} ${word}`.trim()
      if (lines.length && widthOf(longer, lettering) * size <= wide)
        lines[lines.length - 1] = longer
      else lines.push(word)
    }
    const fits =
      lines.length * size <= high && lines.every((each) => widthOf(each, lettering) * size <= wide)
    if (fits || size <= 40) return { lines, size }
  }
}

type Drawn = { inside: string; box: readonly [number, number, number, number] }

export type InviteArt = { drawings: Drawings; plants: PlantSeed[]; letterings: Letterings }

/** Shapes that are drawn on the water, with ripples round them */
const AFLOAT =
  /^(duck|swan|pelican|grebe|diver|coot|dolphin|porpoise|orca|rorqual|humpback|blue-whale|sperm-whale)\b/

const LAND = new Set(['grass', 'open', 'tree', 'flowers', 'town', 'pet', 'pen'])

/** Where it is when someone finds it */
function settingOf({ home, seen, group, land, id, look }: AnimalSeed) {
  if (AFLOAT.test(look)) return 'afloat'
  if (group === 'Jellyfish') return 'sea'
  const inSea = home.some((each) => ['inshore', 'offshore', 'surf'].includes(each))
  const onLand = home.some((each) => LAND.has(each))
  const swims = group === 'Fish' || seen === 'rod'
  if (swims || (inSea && !onLand && group !== 'Bird' && !/seal/.test(id)))
    return inSea ? 'sea' : 'river'
  if (inSea || home.includes('shore') || home.includes('water') || land.includes('coast'))
    return 'shore'
  return 'land'
}

function skyOf({ active, place }: AnimalSeed): Sky {
  if (active.includes('night')) return active.length === 1 ? NIGHT : DUSK
  if (active.length === 1 && active[0] === 'dusk') return DUSK
  return place === 'GB' ? DAY : DAWN
}

/** A tree or two that grow where it lives */
const TREES: Record<string, [string, string]> = {
  broadleaf: ['english-oak', 'english-oak'],
  conifer: ['scots-pine', 'old-scots-pine'],
  farmland: ['english-oak', 'ash'],
  grassland: ['ash', 'hawthorn'],
  downland: ['chalk-beech', 'whitebeam'],
  heath: ['silver-birch', 'scots-pine'],
  moorland: ['rowan', 'hawthorn'],
  mountain: ['rowan', 'scots-pine'],
  fen: ['crack-willow', 'alder'],
  'sea-cliff': ['hawthorn', 'hawthorn'],
  'temperate-rainforest': ['sessile-oak', 'sessile-oak'],
  savanna: ['umbrella-thorn', 'umbrella-thorn'],
  rainforest: ['sycamore-fig', 'podo'],
  coast: ['coconut-palm', 'coconut-palm'],
}
function treesFor({ land, place }: AnimalSeed): [string, string] {
  const here = land.find((each) => TREES[each] && !(each === 'coast' && place === 'GB'))
  return TREES[here ?? (place === 'GB' ? 'broadleaf' : 'savanna')] as [string, string]
}

/** The whole picture, as an SVG with no words that need a font. */
export function drawInvite(
  animal: AnimalSeed,
  how: Invite['how'],
  { drawings, plants, letterings }: InviteArt,
): string {
  let drawn = 0
  /** Anything alive, with its colours written in */
  function draw(look: string, colours: string[]): Drawn {
    const { marks, palette, box } = drawLiving(look, colours, { drawings })
    const solid = recoloured(marks, (colour) => palette[colour] ?? colour)
    return { inside: writeMarks(solid, `art-${++drawn}`), box }
  }
  /** Stand it with the middle of its feet here, this many times its own size */
  const stand = ({ inside, box }: Drawn, x: number, y: number, k: number, flip = false) =>
    `<g stroke-linecap="round" stroke-linejoin="round" transform="translate(${x} ${y}) scale(${flip ? -k : k} ${k}) translate(${-(box[0] + box[2]) / 2} ${-box[3]})">${inside}</g>`
  const tree = (id: string, x: number, y: number, high: number) => {
    const plant = plants.find((each) => each.id === id)
    if (!plant) return ''
    const it = draw(plant.look, plant.colours)
    return stand(it, x, y, high / (it.box[3] - it.box[1]))
  }
  const grass = (colour: string, top: number, many: number, k: number) =>
    Array.from({ length: many }, (_, i) =>
      tuft(
        Math.round((i + roll(7, i, top, 100) / 100) * (WIDE / many)),
        top + roll(7, i, top + 1, 46),
        k * (0.8 + roll(7, i, top + 2, 50) / 100),
        colour,
      ),
    ).join('')

  const setting = settingOf(animal)
  const sky = skyOf(animal)
  const swims = setting === 'sea' || setting === 'river'

  // The animal, or several of them, inside the frame
  const frame = { left: 690, top: 78, right: 1140, bottom: 528 }
  const middle = (frame.left + frame.right) / 2
  const lead = draw(animal.look, animal.colours)
  const [wide, high] = [lead.box[2] - lead.box[0], lead.box[3] - lead.box[1]]
  const alone = how === 'one'
  // Several have to leave each other some room
  const k = Math.min((alone ? 400 : 320) / wide, (alone ? 350 : 250) / high)
  // Anything long and low is on a rock, or it's lost in the grass
  const low = !swims && setting !== 'afloat' && high * k < 125
  const friend = alone ? lead : draw(partnerOf(animal.look), animal.colours)
  // Near enough to overlap, and never out of the picture
  const gap = Math.min(150, Math.max(70, wide * k * 0.42), 210 - wide * k * 0.34)
  const rise = swims ? Math.min(90, Math.max(70, high * k * 0.62)) : low ? 0 : 46
  const under = (frame.top + frame.bottom + high * k) / 2 + (how === 'group' ? rise * 0.6 : 0)
  const foot = swims ? under : low ? 446 : 500
  const friends =
    how === 'pair'
      ? stand(friend, middle - gap * 0.85, foot - rise, k * 0.84)
      : how === 'group'
        ? stand(friend, middle + gap * 0.25, foot - rise * 1.55, k * 0.66) +
          stand(friend, middle + gap * 1.15, foot - rise, k * 0.78, true) +
          stand(friend, middle - gap * 1.15, foot - rise * 0.8, k * 0.78)
        : ''
  const animals =
    (low ? rock() : '') +
    friends +
    stand(lead, middle - (how === 'pair' ? -gap * 0.45 : 0), foot, k)

  const words = swims ? PALE : sky.words
  const { lines, size } = wrapped(caughtWords(animal, how), 590, 330, letterings[800])
  const headline = lines
    .map((each, i) => write(each, 54, 122 + size * (i + 0.86), size, words, letterings[800]))
    .join('')

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WIDE} ${HIGH}" width="${WIDE}" height="${HIGH}">` +
    (swims ? water(setting === 'sea' ? SEA : RIVER) : land()) +
    write('I caught a photo of', 58, 96, 38, words, letterings[650]) +
    headline +
    animals +
    corners(frame.left, frame.top, frame.right, frame.bottom) +
    // Something in front, so that it's among the grass and not on top of it
    (swims ? '' : grass(sky.tuft, 548, 11, 1.5)) +
    `<g transform="translate(54 536) scale(.62)">${name.replace(/^<svg[^>]*>|<title>.*?<\/title>|<\/svg>\s*$/g, '')}</g>` +
    '</svg>'
  )

  function rock() {
    const [lit, shaded] = sky === NIGHT ? ['#7d8794', '#5c6674'] : ['#d8cbb0', '#b3a488']
    const top = `M${middle - 236} 540Q${middle - 250} 452 ${middle - 190} 440Q${middle} 428 ${middle + 196} 438Q${middle + 250} 450 ${middle + 240} 540Z`
    return (
      path(shaded, top) +
      path(
        lit,
        `M${middle - 236} 490Q${middle - 236} 450 ${middle - 190} 440Q${middle} 428 ${middle + 196} 438Q${middle + 220} 446 ${middle + 216} 462Q${middle} 486 ${middle - 236} 490Z`,
      )
    )
  }

  function land() {
    const [near, far] = treesFor(animal)
    const afloat = setting === 'afloat'
    const shore = setting === 'shore' || afloat
    return (
      path(sky.top, `M0 0H${WIDE}V${HIGH}H0Z`) +
      rays(middle, 400, sky.ray) +
      circle(middle, 400, 196, sky.halo) +
      circle(middle, 400, 148, sky.sun) +
      hill([400, 360, 400, 372, 388, 360, 380], sky.far) +
      tree(far, 640, 410, 120) +
      (shore
        ? path(sky === NIGHT ? '#2f6478' : '#4f9db0', `M0 424H${WIDE}V${HIGH}H0Z`) +
          line(
            sky === NIGHT ? '#5a8fa0' : '#a5d3d8',
            6,
            'M40 448h120M300 462h90M560 446h110M1010 444h130',
          )
        : hill([432, 412, 436, 424, 430, 410, 420], sky.mid) + tree(near, 1168, 440, 230)) +
      (afloat
        ? ''
        : hill(
            shore ? [520, 500, 480, 462, 452, 450, 440] : [480, 490, 470, 462, 456, 452, 446],
            sky.near,
          )) +
      hill([524, 518, 530, 540, 548, 546, 536], sky.fore)
    )
  }

  function water({ top, light, surface, far, near }: typeof SEA) {
    const weed = (x: number, y: number, colour: string) =>
      line(
        colour,
        13,
        `M${x} ${y}q-16 -34 0 -66t0 -66M${x + 32} ${y}q14 -26 0 -50t0 -44M${x - 30} ${y}q-12 -20 0 -40`,
      )
    return (
      path(top, `M0 0H${WIDE}V${HIGH}H0Z`) +
      `<g fill="${light}" opacity=".5"><path d="M640 0H780L560 630H300Z"/><path d="M880 0H950L880 630H700Z"/><path d="M1060 0H1180L1300 630H1060Z"/></g>` +
      path(
        surface,
        `M0 0H${WIDE}V26Q1125 44 1050 26T900 26T750 26T600 26T450 26T300 26T150 26T0 26Z`,
      ) +
      hill([470, 500, 490, 520, 510, 490, 460], far) +
      weed(640, 570, setting === 'sea' ? '#e86f5a' : '#8fb35a') +
      weed(1164, 560, setting === 'sea' ? '#f2b545' : '#a8c46a') +
      hill([530, 520, 540, 552, 550, 556, 540], near) +
      `<g fill="${surface}">${circle(1100, 130, 9, surface)}${circle(1078, 104, 6, surface)}${circle(1104, 88, 4, surface)}</g>`
    )
  }
}
