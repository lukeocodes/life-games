import { HORNED, PATTERN_INK, PATTERNS } from './patterns.ts'
import { CHOICES, type Facing } from './person.ts'

/** One thing to choose about a drawing. With no `choices` and no `range`, it's either there or not. */
export type Part = {
  /** As it's written in a look: `stripes`, `horns=lyre` or `tail=1.2` */
  word: string
  name: string
  /** The first is what it is if nobody says */
  choices?: { id: string; name: string }[]
  /** Any number of the choices go together, joined with `+` */
  many?: true
  /** The least, the most and the usual */
  range?: [number, number, number]
  /** It's a colour, and this is the usual one */
  colour?: string
}
/** One base drawing, and everything that can be changed about it */
export type Shape = {
  kind: 'animal' | 'plant' | 'person'
  name: string
  /** The heading it goes under in a list */
  group: string
  parts: Part[]
  /**
   * What each colour is for, in the order they're written, and what it is if nobody says.
   * Hand-drawn animals only list the ones that recolour a whole coat.
   */
  colours: [name: string, colour: string][]
}

const words = (text: string) => text.split(' ').filter(Boolean)
const choice = (word: string, name: string, ids: string): Part => ({
  word,
  name,
  choices: words(ids).map((id) => ({ id, name: labelFor(id) })),
})
const shape = (
  kind: Shape['kind'],
  group: string,
  name: string,
  dyes: string,
  has: string,
  ...parts: Part[]
): Shape => ({
  kind,
  name,
  group,
  parts: [...parts, ...words(has).map((word) => ({ word, name: labelFor(word) }))],
  colours: dyes
    ? dyes.split(', ').map((each) => {
        const [name = '', colour = ''] = each.split(' #')
        return [name, `#${colour}`]
      })
    : [],
})
const animal = (
  group: string,
  name: string,
  dyes = '',
  has = '',
  ranges: Record<string, [number, number, number]> = {},
  ...parts: Part[]
) =>
  shape(
    'animal',
    group,
    name,
    dyes,
    has,
    ...Object.entries(ranges).map(([word, range]) => ({
      word,
      name: LENGTHS[word] ?? labelFor(word),
      range,
    })),
    ...parts,
    ...EXTRAS,
  )

/** Some words mean a number for one shape, and yes or no for another */
const LENGTHS: Record<string, string> = {
  long: 'Body length',
  ears: 'Ear length',
  horn: 'Horn length',
  fat: 'Weight',
  neck: 'Neck length',
}
/** What to call a word when tidying it up isn't clear enough */
const LABELS: Record<string, string> = {
  agama: 'Bright head',
  baboon: 'Heavy build',
  bare: 'Bare face',
  bright: 'Bright tips',
  shoulders: 'White only on the shoulders',
  flap: 'Neck flap, no horns',
  post: 'On a post',
  pair: 'Two big spots',
  ladder: 'Barred back',
  gems: 'Jewels on the wing',
  plumes: 'Long neck plumes',
  flash: 'White flash',
  cheek: 'White cheek',
  face: 'White face',
  bustle: 'Black wing tips',
  beard: 'Beard',
  bars: 'Barred',
  bib: 'Bib',
  bill: 'Bill length',
  blunt: 'Blunt nose',
  bristle: 'Bristly back',
  bushy: 'Bushy tail',
  chin: 'Chin patch',
  comb: 'Comb and wattle',
  cocked: 'Tail held up',
  coot: 'White forehead',
  crow: 'Heavy bill',
  deep: 'Deep body',
  down: 'Bill curves down',
  dry: 'Dry season',
  eyes: 'Eye spots',
  fan: 'Fanned tail',
  fat: 'Fat',
  flat: 'Flat shell',
  fork: 'Forked tail',
  'low-blow': 'Small blow, white band',
  broad: 'Sword, not a spear',
  shaggy: 'Long shaggy coat',
  smooth: 'Hair instead of wool',
  sickles: 'Long curved fins',
  blotch: 'Thumbprint',
  hare: 'Hare build',
  hook: 'Hooked beak',
  hooked: 'Hooked lip',
  hump: 'Humped back',
  leg: 'Leg length',
  long: 'Long',
  net: 'Giraffe patches',
  parrot: 'Parrot beak',
  pecker: 'Clings to trees',
  plume: 'Head plume',
  rings: 'Ringed tail',
  rump: 'Pale ring on the rump',
  sail: 'Sail',
  sea: 'At home at sea',
  side: 'Dark side',
  single: 'One, like a unicorn',
  slope: 'High shoulders, long face',
  snout: 'Snout length',
  socks: 'Dark socks',
  spear: 'Spear nose',
  spoon: 'Spoon bill',
  tail: 'Tail length',
  tails: 'Wing tails',
  thick: 'Thick tail',
  tip: 'Tail tip',
  tips: 'Dark tips',
  trunk: 'Trunk nose',
  tufts: 'Ear tufts',
  tuna: 'Crescent tail',
  up: 'Bill curves up',
}
export const labelFor = (id: string) =>
  LABELS[id] ?? (id.charAt(0).toUpperCase() + id.slice(1)).replaceAll('-', ' ')

/** What every animal can have, however it's drawn */
export const EXTRAS: Part[] = [
  {
    word: 'pattern',
    name: 'Pattern',
    choices: [
      { id: 'own', name: 'As it comes' },
      { id: 'plain', name: 'Plain' },
      ...PATTERNS.map((id) => ({ id, name: labelFor(id) })),
    ],
  },
  { word: 'pattern-size', name: 'Pattern size', range: [0.4, 2.5, 1] },
  { word: 'pattern-colour', name: 'Pattern colour', colour: PATTERN_INK },
  { word: 'height', name: 'Height', range: [0.5, 1.6, 1] },
  { word: 'width', name: 'Width', range: [0.5, 1.6, 1] },
]

const FEATHERS =
  'Back #776655, Belly #ddccbb, Head #776655, Wing #776655, Bill #333333, Legs #665544'
/** The same, for a bird whose legs don't show */
const WEBLESS = FEATHERS.replace(', Legs #665544', '')
const HORNS = 'none short long back ring lyre straight spiral bull single'
/** The same, for an animal that has some horns already */
const hornsFrom = (usual: string) => [usual, ...words(HORNS).filter((id) => id !== usual)].join(' ')
const UP: [number, number, number] = [0.3, 2, 1]
const SLINKY_DYES = 'Coat #775544, Pale parts #e6d2b0, Dark parts #33261f'
const SLINKY = 'thick bushy tip rings bib mask cape bands spots'
const SLINKY_SIZES = { long: UP, leg: UP, tail: UP, fat: UP }
const WINGS = 'ragged eyes spots bands tips bright'
const FISH = 'Back #556677, Side #ddddee, Fins #778899'
/** What can be on the side of a fish */
const FLANK = 'spots bars stripes band scales'
const INSECT = 'Body #332222, Second #ffcc33, Third #dddddd'
const TRUNKS = 'straight leaning forked spreading many buttress bottle stilts twisted'
const TIMES = 'always spring summer autumn winter dry rains'
const SIZES: Part[] = [
  { word: 'tall', name: 'Height', range: [0.3, 1.8, 1] },
  { word: 'wide', name: 'Width', range: [0.4, 1.4, 1] },
  { word: 'full', name: 'How many', range: [0.2, 1.6, 1] },
]
/** A tree or a bush. What time of year it is isn't here, because the same one stands all year. */
const plant = (name: string, usual: string) =>
  shape(
    'plant',
    'Plants',
    name,
    'Bark #6b5044, Leaves #4f8d42, Blossom #f6dfe6, Fruit #c0392b, Autumn leaves #dc8630',
    '',
    choice('trunk', 'Trunk', [usual, ...words(TRUNKS).filter((id) => id !== usual)].join(' ')),
    choice(
      'leaves',
      'Leaves',
      'round tall cone layered clumps airy weeping fronds fans tufts arms',
    ),
    choice('bark', 'Bark', 'plain banded ringed cracked flaky'),
    choice('blossom', 'Blossom', 'none dots clusters candles hanging covered'),
    choice('blooms', 'In blossom', TIMES),
    choice('fruit', 'Fruit', 'none berries round cones pods sausages'),
    choice('fruits', 'In fruit', TIMES),
    choice('bare', 'Loses its leaves', 'never autumn winter dry'),
    { word: 'tall', name: 'Height', range: [0.4, 1.6, 1] },
    { word: 'wide', name: 'Width', range: [0.4, 1.4, 1] },
    { word: 'thick', name: 'Trunk thickness', range: [0.3, 1.6, 1] },
    { word: 'clear', name: 'Height of the lowest leaves', range: [0.02, 0.7, 0.3] },
  )
const FACES: Record<Facing, string> = {
  SE: 'Half right',
  S: 'Towards you',
  SW: 'Half left',
  W: 'Left',
  NW: 'Away, half left',
  N: 'Away',
  NE: 'Away, half right',
  E: 'Right',
}

/**
 * Everything alive that can be drawn, and what can be changed about it. A test checks the
 * animals against the words their drawings really look for.
 */
export const SHAPES: Record<string, Shape> = {
  antelope: animal(
    'Mammals',
    'Antelope',
    'Coat #b8703a, Underside #f0d9b8, Markings #332211',
    'small sturdy slope side stripes mask socks rump dewlap big-ears',
    { leg: UP, neck: [0.4, 2.6, 1] },
    choice('horns', 'Horns', HORNS),
  ),
  cow: animal(
    'Mammals',
    'Cattle',
    'Coat #995533, Muzzle #d9a78f, Dark parts #3a2c28',
    'shaggy hump',
    {},
    choice('horns', 'Horns', HORNS),
  ),
  wildebeest: animal(
    'Mammals',
    'Wildebeest',
    'Coat #6d6c74, Beard #b9a88e, Face and mane #26232a',
    '',
    {},
    choice('horns', 'Horns', hornsFrom('bull')),
  ),
  goat: animal(
    'Mammals',
    'Goat',
    'Coat #999988, Pale parts #dddddd, Dark parts #444433',
    'beard',
    {},
    choice('horns', 'Horns', hornsFrom('back')),
  ),
  sheep: animal(
    'Mammals',
    'Sheep',
    'Wool #eee6d6, Face #dccdb8, Dark parts #3a3230',
    'smooth dark-face',
    {},
    choice('horns', 'Horns', HORNS),
  ),
  pig: animal(
    'Mammals',
    'Pig',
    'Coat #7d6a5e, Nose #b0948a, Dark parts #3a2c26',
    'mane bristle warts tusk cocked',
  ),
  cat: animal(
    'Mammals',
    'Small cat',
    'Coat #998877, Pale parts #e6d6bd, Dark parts #3a2f28',
    'tufts rings tip',
    { leg: UP, tail: UP, ears: UP },
  ),
  dog: animal(
    'Mammals',
    'Dog or jackal',
    'Coat #cc9955, Pale parts #eeddbb, Dark parts #3a2e28',
    'bushy floppy big-ears round-ears saddle mask bib socks tip',
    { leg: UP, tail: UP, snout: UP },
  ),
  hyena: animal(
    'Mammals',
    'Hyena',
    'Coat #a88a66, Underside #c9b08c, Dark parts #443333',
    'slim mane',
  ),
  weasel: animal('Mammals', 'Weasel or otter', SLINKY_DYES, SLINKY, SLINKY_SIZES),
  mongoose: animal('Mammals', 'Mongoose', SLINKY_DYES, SLINKY, SLINKY_SIZES),
  genet: animal('Mammals', 'Genet or civet', SLINKY_DYES, SLINKY, SLINKY_SIZES),
  mouse: animal(
    'Mammals',
    'Mouse, rat or vole',
    'Coat #aa7744, Underside #f2e6d2, Skin #d59a92',
    'vole bushy no-ears teeth',
    { tail: UP, ears: UP },
  ),
  shrew: animal('Mammals', 'Shrew', 'Coat #665544, Underside #c9c0ae, Skin #c99088', 'long-legs'),
  mole: animal('Mammals', 'Mole', 'Coat #3a3a48, Skin #e6a5a0'),
  beaver: animal('Mammals', 'Beaver', 'Coat #664433, Underside #96704f, Tail #332a26'),
  porcupine: animal('Mammals', 'Porcupine', 'Coat #3a3029, Quills #f3ede0, Bands #1f1a18'),
  pangolin: animal('Mammals', 'Pangolin', 'Scales #8d6b45, Skin #c9a884, Edges #4f3a26'),
  hyrax: animal('Mammals', 'Hyrax', 'Coat #8a6c4e, Pale parts #c9ae8c, Dark parts #332a24'),
  rabbit: animal(
    'Mammals',
    'Rabbit or hare',
    'Coat #998877, Underside #e8dfcc, Markings #3a2e28',
    'hare tips white-tail',
    { ears: UP },
  ),
  hippo: animal('Mammals', 'Hippo', 'Coat #7a6468, Underside #c4938c, Markings #443333'),
  rhino: animal(
    'Mammals',
    'Rhinoceros',
    'Coat #999088, Muzzle #b5aca2, Dark parts #5b514a',
    'hooked',
    { horn: UP },
  ),
  aardvark: animal(
    'Mammals',
    'Aardvark',
    'Coat #b09a86, Snout and belly #dcc0ae, Claws #665550',
    '',
    { ears: UP },
  ),
  monkey: animal('Mammals', 'Monkey', 'Coat #776655, Underside #ccbbaa, Face #222222'),
  baboon: animal('Mammals', 'Baboon', 'Coat #7d7453, Underside #9a916c, Face #3a3230'),
  bushbaby: animal(
    'Mammals',
    'Bushbaby',
    'Coat #9a8f86, Underside #d6cdc2, Eyes #b5762a',
    'thick-tail',
  ),
  'fruit-bat': animal('Mammals', 'Fruit bat', 'Body #b08a50, Ruff #d0b070, Wings #443333'),
  bat: animal('Mammals', 'Bat', 'Body #664433, Wings #886644, Dark parts #332222', 'ears'),
  elephant: animal('Mammals', 'Elephant', 'Coat #8f8a86, Tusks #f6eedb'),
  giraffe: animal('Mammals', 'Giraffe', 'Coat #f0d9a8, Patches #b25f2c'),
  buffalo: animal('Mammals', 'Buffalo', 'Coat #5b4a46, Horns #b3a08a'),
  zebra: animal('Mammals', 'Zebra', 'Coat #f4eee2, Stripes and mane #241f2b'),
  grevy: animal('Mammals', 'Zebra with fine stripes', 'Coat #f4eee2, Stripes and mane #241f2b'),
  pony: animal(
    'Mammals',
    'Horse',
    'Coat #c08a5c, Pale parts #ead2b4, Mane and hooves #241f2b',
    'dark-nose',
  ),
  deer: animal('Mammals', 'Deer with antlers', 'Coat #b8693a, Pale parts #e6bd8d', 'spots'),
  hind: animal('Mammals', 'Deer', 'Coat #b8693a, Pale parts #e6bd8d', 'spots tusk'),
  dikdik: animal('Mammals', 'Dik-dik', 'Coat #b58a63, Pale parts #f6eedb'),
  lion: animal('Mammals', 'Lion', 'Coat #d9a058, Mane #7e4526'),
  lioness: animal('Mammals', 'Lioness', 'Coat #d9a058, Pale parts #f0cf98'),
  leopard: animal('Mammals', 'Leopard', 'Coat #e0ab5c, Pale parts #f5e2bb, Spots #3a2a26'),
  cheetah: animal('Mammals', 'Cheetah', 'Coat #e8bd76, Pale parts #f8ead0, Spots #241f2b'),
  colobus: animal('Mammals', 'Colobus monkey', 'Coat #37333f, Long hair #f7f2e8', 'shoulders'),
  fox: animal('Mammals', 'Fox', 'Coat #dd6a2a, Pale parts #f6eedb, Dark parts #241f2b'),
  badger: animal('Mammals', 'Badger', 'Coat #8d8c93, Pale parts #f6eedb, Dark parts #241f2b'),
  squirrel: animal('Mammals', 'Squirrel', 'Tail #dc7436, Body #c75a2a'),
  'ground-squirrel': animal('Mammals', 'Ground squirrel', 'Coat #a98656, Tail #8a6a40', 'stripe'),
  hedgehog: animal('Mammals', 'Hedgehog', 'Spines #6e5444, Face #cba47b'),
  unicorn: animal('Mammals', 'Unicorn'),

  bird: animal(
    'Birds',
    'Songbird',
    FEATHERS,
    'small plump stout long-tail fork cocked crest big-bill hook spots bars bib white-bib mask stripe',
    { leg: UP, bill: UP },
  ),
  gull: animal('Birds', 'Gull or skua', FEATHERS, 'tips spot flash', { bill: UP }),
  tern: animal('Birds', 'Tern', FEATHERS, 'crest', { bill: UP }),
  petrel: animal('Birds', 'Petrel or shearwater', FEATHERS, 'rump', { bill: UP }),
  auk: animal('Birds', 'Auk', FEATHERS, 'deep stubby flash', { bill: UP }),
  gannet: animal('Birds', 'Gannet', FEATHERS),
  cormorant: animal('Birds', 'Cormorant', FEATHERS, 'crest cheek'),
  pigeon: animal('Birds', 'Pigeon or dove', FEATHERS, 'long-tail collar flash bars spots gems'),
  kingfisher: animal(
    'Birds',
    'Kingfisher',
    FEATHERS,
    'crest flash stripe speckled spots bars post',
    {
      bill: UP,
    },
  ),
  'bee-eater': animal('Birds', 'Bee-eater', `${FEATHERS}, Throat #776655`, 'streamers'),
  roller: animal('Birds', 'Roller', `${FEATHERS}, Breast #776655`, 'streamers streaks stripe'),
  parrot: animal('Birds', 'Parrot', `${FEATHERS}, Tail #776655`, 'long-tail face ring'),
  hornbill: animal('Birds', 'Hornbill', FEATHERS, 'casque spots stripe post'),
  hoopoe: animal('Birds', 'Hoopoe', FEATHERS, 'crest bars long-tail'),
  turaco: animal('Birds', 'Turaco', `${FEATHERS}, Crest #776655`, 'shaggy mask post'),
  mousebird: animal('Birds', 'Mousebird', `${FEATHERS}, Nape #776655`),
  trogon: animal('Birds', 'Trogon', FEATHERS),
  cuckoo: animal(
    'Birds',
    'Cuckoo',
    `${FEATHERS}, Throat #776655`,
    'heavy short-tail stripe spots bars',
  ),
  woodpecker: animal(
    'Birds',
    'Woodpecker',
    `${FEATHERS}, Under the tail #776655`,
    'cap nape cheek flash ladder speckled spots bars vent',
  ),
  barbet: animal('Birds', 'Barbet', FEATHERS, 'collar stripe spots bars'),
  swallow: animal(
    'Birds',
    'Swallow or martin',
    `${FEATHERS}, Throat #776655`,
    'streamers bib rump',
  ),
  swift: animal('Birds', 'Swift', `${FEATHERS}, Throat #776655`, 'rump'),
  sunbird: animal('Birds', 'Sunbird', `${FEATHERS}, Breast band #776655`, 'streamers'),
  crow: animal(
    'Birds',
    'Crow, magpie or jay',
    FEATHERS,
    'long-tail fine bare nape collar moustache flash patch',
    { bill: UP },
  ),
  wader: animal(
    'Birds',
    'Sandpiper, curlew or stilt',
    FEATHERS,
    'small down up stripe spots bars',
    { leg: UP, bill: [0.2, 2.5, 0.8] },
  ),
  duck: animal('Birds', 'Duck', WEBLESS, 'neck long-tail plain-wing sail crest big-bill'),
  swan: animal('Birds', 'Swan', WEBLESS, 'long-tail sail crest big-bill'),
  fowl: animal(
    'Birds',
    'Pheasant, grouse or chicken',
    FEATHERS,
    'fan long-tail crest comb spots bars stripe',
    { leg: UP, bill: UP },
  ),
  raptor: animal(
    'Birds',
    'Eagle, hawk or kite',
    FEATHERS,
    'small crest white-tail short-tail fork spots bars stripe',
  ),
  'perched-owl': animal('Birds', 'Owl', FEATHERS.replace('#333333', '#555555'), 'ears'),
  vulture: animal('Birds', 'Vulture', FEATHERS, 'beard folds spots bars'),
  falcon: animal('Birds', 'Falcon', FEATHERS, 'moustache trousers band speckled spots bars'),
  'ground-hornbill': animal('Birds', 'Ground hornbill', FEATHERS),
  sandgrouse: animal('Birds', 'Sandgrouse', `${FEATHERS}, Breast band #776655`, 'long-tail'),
  guineafowl: animal('Birds', 'Guineafowl', `${FEATHERS}, Nape #776655`, 'plumes'),
  stork: animal('Birds', 'Stork', FEATHERS, 'open saddle face', { bill: UP }),
  heron: animal('Birds', 'Heron or egret', FEATHERS, 'hunched plume cap streaks', {
    leg: UP,
    bill: UP,
  }),
  crane: animal('Birds', 'Crane', FEATHERS, 'crown'),
  ibis: animal('Birds', 'Ibis or spoonbill', FEATHERS, 'spoon crest sheen bustle', { leg: UP }),
  bustard: animal('Birds', 'Bustard', FEATHERS, 'crest stripe flash', { neck: UP }),
  secretarybird: animal('Birds', 'Secretarybird', FEATHERS),
  hamerkop: animal('Birds', 'Hamerkop', FEATHERS),
  jacana: animal('Birds', 'Jacana', FEATHERS),
  plover: animal(
    'Birds',
    'Plover or lapwing',
    `${FEATHERS}, Breast #776655`,
    'crest collar bib face mask ring white-head streaks speckled big-eye',
    { leg: UP, bill: UP },
  ),
  goose: animal('Birds', 'Goose', FEATHERS, 'barred chin face mask flash', { neck: UP }),
  coot: animal('Birds', 'Coot', FEATHERS, 'knobs'),
  grebe: animal('Birds', 'Grebe', `${FEATHERS}, Cheek #776655`, 'ruff', { neck: UP }),
  diver: animal('Birds', 'Diver', `${FEATHERS}, Throat #776655`, 'checks speckled tilted'),
  rail: animal('Birds', 'Rail, crake or moorhen', FEATHERS, 'shield stripe streaks bars', {
    bill: UP,
  }),
  pelican: animal(
    'Birds',
    'Pelican',
    'Back #776655, Belly #ddccbb, Head #776655, Wing #776655, Bill #333333',
  ),
  marabou: animal('Birds', 'Marabou stork'),
  ostrich: animal('Birds', 'Ostrich', 'Feathers #3c3742, Skin #e5a18d'),
  flamingo: animal('Birds', 'Flamingo', 'Body #f49ba4, Wing #d8475f'),
  starling: animal('Birds', 'Starling', 'Back #1f7f9e, Belly #d2672d'),
  robin: animal('Birds', 'Robin', 'Back #8d7a58, Breast #e9642b'),
  owl: animal('Birds', 'Barn owl', 'Back #e0a95c, Pale parts #f6eedb'),
  puffin: animal('Birds', 'Puffin', 'Back #37333f, Bill and feet #ec6a2c'),

  snake: animal(
    'Reptiles and frogs',
    'Snake',
    'Back #776655, Belly #ccbb99, Markings #443322',
    'spots collar',
  ),
  viper: animal(
    'Reptiles and frogs',
    'Viper or adder',
    'Back #aa9988, Belly #ccbbaa, Markings #332222',
    'slim',
  ),
  python: animal('Reptiles and frogs', 'Python', 'Back #a8824a, Belly #d9bf8a, Markings #4a3320'),
  cobra: animal('Reptiles and frogs', 'Cobra', 'Back #7a5c3a, Belly #c8a874, Markings #3c2c1c'),
  lizard: animal(
    'Reptiles and frogs',
    'Lizard',
    'Back #776655, Belly #ccbb99, Markings #443322',
    'spots',
  ),
  agama: animal('Reptiles and frogs', 'Agama', 'Back #3a4fae, Head #f07a2e, Legs #2b3a86'),
  gecko: animal('Reptiles and frogs', 'Gecko', 'Back #cbb9a0, Toes #e6dac6, Markings #8a7660'),
  monitor: animal(
    'Reptiles and frogs',
    'Monitor lizard',
    'Back #5c5a40, Belly #c9bf72, Dark parts #333326',
  ),
  skink: animal('Reptiles and frogs', 'Skink', 'Back #3a2f28, Sides #e87a2c, Tail #2f8ac0'),
  newt: animal(
    'Reptiles and frogs',
    'Newt',
    'Back #776655, Belly #ee9944, Markings #554433',
    'spots crest',
  ),
  croc: animal('Reptiles and frogs', 'Crocodile', 'Back #6a6a46, Belly #b8b083, Markings #44452e'),
  frog: animal(
    'Reptiles and frogs',
    'Frog',
    'Back #778855, Belly #ddddaa, Markings #445533',
    'fat',
  ),
  toad: animal(
    'Reptiles and frogs',
    'Toad',
    'Back #886655, Belly #ccbb99, Warts #664433',
    'stripe',
  ),
  'clawed-frog': animal(
    'Reptiles and frogs',
    'Clawed frog',
    'Back #6a6a4e, Stitches #d9d2b0, Markings #4a4a36',
  ),
  'reed-frog': animal(
    'Reptiles and frogs',
    'Reed frog',
    'Back #e8d48a, Belly #f6efc9, Stripes #5a2f22',
  ),
  turtle: animal(
    'Reptiles and frogs',
    'Terrapin',
    'Shell #667744, Skin #ccbb88, Markings #443322',
    'flat',
  ),
  'sea-turtle': animal(
    'Reptiles and frogs',
    'Sea turtle',
    'Shell #667744, Skin #ccbb88, Markings #443322',
    'hook',
  ),
  tortoise: animal(
    'Reptiles and frogs',
    'Tortoise',
    'Shell #e7c77f, Markings #4a3526, Skin #c99f58',
  ),
  chameleon: animal('Reptiles and frogs', 'Chameleon', 'Skin #77b043, Pale parts #c3d564', 'flap'),
  dragon: animal('Reptiles and frogs', 'Dragon', 'Skin #cc2222, Belly #ee8855, Dark parts #882222'),

  butterfly: animal(
    'Small things',
    'Butterfly',
    'Wings #ee9944, Edges #332222, Spots #ffffff',
    WINGS,
  ),
  swallowtail: animal(
    'Small things',
    'Swallowtail',
    'Wings #ffee77, Edges #222222, Spots #4488cc',
    'tails plain bands spots',
  ),
  moth: animal(
    'Small things',
    'Moth',
    'Wings #998877, Edges #332222, Spots #ffffff',
    'narrow eyes blotches spots',
  ),
  hawkmoth: animal('Small things', 'Hawk-moth', 'Stripes #dd5588, Wings #8a8a4a, Feelers #eeaabb'),
  honeybee: animal('Small things', 'Honeybee', 'Body #aa7722, Stripes #553322, Fur #eecc88'),
  bee: animal('Small things', 'Bumblebee', INSECT),
  dragonfly: animal(
    'Small things',
    'Dragonfly',
    'Body #2288cc, Second #55aa44, Veins #ccddee',
    'bands',
  ),
  demoiselle: animal('Small things', 'Demoiselle', 'Body #2266aa, Band #113366, Wings #a8c8e0'),
  'dung-beetle': animal(
    'Small things',
    'Dung beetle',
    'Body #2a2624, Head #1c1918, Ridges #4a4440',
  ),
  tarantula: animal('Small things', 'Tarantula', 'Body #d9882c, Second #a85f1f, Legs #3a2a1c'),
  hopper: animal('Small things', 'Grasshopper', INSECT),
  ant: animal('Small things', 'Ant', INSECT),
  mantis: animal('Small things', 'Mantis', INSECT),
  beetle: animal('Small things', 'Beetle', INSECT, 'round spots pair stripes jaws'),
  spider: animal(
    'Small things',
    'Spider',
    'Body #aa6644, Second #ffeedd, Third #332211',
    'long-leg bands spots stripe',
  ),
  snail: animal('Small things', 'Snail', 'Shell #aa8855, Skin #aa9988, Markings #665533', 'tall'),

  fish: animal(
    'Sea life',
    'Carp, roach or herring',
    FISH,
    `slim deep long-fin jaw barbels ${FLANK}`,
  ),
  salmon: animal('Sea life', 'Salmon or trout', FISH, `big-fin pale-spots ${FLANK}`),
  perch: animal('Sea life', 'Perch, bass or grouper', FISH, `slim deep hump fan ${FLANK}`),
  cod: animal('Sea life', 'Cod or haddock', FISH, `slim whisker dark-line blotch ${FLANK}`),
  pike: animal('Sea life', 'Pike', FISH, FLANK),
  barracuda: animal('Sea life', 'Barracuda', FISH, FLANK),
  catfish: animal('Sea life', 'Catfish', FISH, `fat long-fin spine ${FLANK}`),
  tuna: animal('Sea life', 'Tuna or mackerel', FISH, `slim sickles wavy ${FLANK}`),
  trevally: animal('Sea life', 'Trevally', FISH, FLANK),
  billfish: animal('Sea life', 'Marlin, sailfish or swordfish', FISH, `sail broad ${FLANK}`),
  mahi: animal('Sea life', 'Mahi-mahi', FISH, FLANK),
  gurnard: animal('Sea life', 'Gurnard', FISH),
  lumpfish: animal('Sea life', 'Lumpfish', FISH),
  coelacanth: animal('Sea life', 'Coelacanth', FISH),
  elephantfish: animal('Sea life', 'Elephant-snout fish', FISH),
  lungfish: animal('Sea life', 'Lungfish', 'Back #556677, Side #ddddee, Dark parts #334455'),
  garfish: animal('Sea life', 'Garfish', FISH),
  angelfish: animal('Sea life', 'Angelfish', `${FISH}, Dark parts #222233`, 'banner'),
  tang: animal('Sea life', 'Tang', `${FISH}, Face #222233`),
  triggerfish: animal('Sea life', 'Triggerfish', `${FISH}, Marks #222233`, 'clown'),
  wrasse: animal('Sea life', 'Wrasse or parrotfish', FISH, `hump beak ${FLANK}`),
  lionfish: animal('Sea life', 'Lionfish', FISH),
  eel: animal('Sea life', 'Eel', 'Back #555533, Side #cccc88, Fins #444422', 'fat bill fish-tail'),
  flatfish: animal(
    'Sea life',
    'Flatfish',
    'Back #776655, Edge #998877, Spots #dd8844',
    'round spots',
  ),
  shark: animal('Sea life', 'Shark', 'Back #667788, Belly #ddddee, Fins #556677', 'long tips'),
  ray: animal(
    'Sea life',
    'Ray',
    'Back #aa8866, Edge #ddbbaa, Markings #775544',
    'manta round thorns spots',
  ),
  sunfish: animal('Sea life', 'Sunfish', 'Back #889999, Side #bbcccc, Fins #667777'),
  'whale-shark': animal('Sea life', 'Whale shark', 'Back #4a5d70, Belly #e6ebee, Fins #3c4c5c'),
  'basking-shark': animal('Sea life', 'Basking shark', 'Back #666677, Belly #999988, Fins #444455'),
  catshark: animal('Sea life', 'Catshark', 'Back #ccaa88, Belly #eeddcc, Spots #aa7755'),
  hammerhead: animal('Sea life', 'Hammerhead', 'Back #8a8a80, Belly #e6e4da, Fins #6a6a62'),
  dolphin: animal(
    'Sea life',
    'Dolphin',
    'Back #445566, Belly #ccccdd, Side #223344',
    'side scars blunt long-beak',
  ),
  porpoise: animal('Sea life', 'Porpoise', 'Back #444455, Belly #cccccc, Dark parts #333344'),
  orca: animal('Sea life', 'Orca', 'Back #111122, Pale parts #ffffff, Saddle #333344'),
  rorqual: animal(
    'Sea life',
    'Minke or fin whale',
    'Back #445566, Belly #ccccdd, Dark parts #334455',
    'low-blow',
  ),
  humpback: animal('Sea life', 'Humpback whale', 'Back #333344, Belly #ccccdd, Flippers #222233'),
  dugong: animal('Sea life', 'Dugong', 'Coat #8a8078, Belly #a39a90, Tail #665c55'),
  seal: animal('Sea life', 'Seal', 'Coat #777788, Belly #aaaabb, Dark parts #333344', 'plain'),
  crab: animal('Sea life', 'Crab', 'Shell #aa5533, Second #cc7755, Dark parts #332222', 'eyes'),
  'coconut-crab': animal(
    'Sea life',
    'Coconut crab',
    'Shell #6a4a6a, Second #a8603a, Dark parts #3a2a3c',
  ),
  lobster: animal('Sea life', 'Lobster', 'Shell #223355, Second #335577, Feelers #ee7722'),
  jelly: animal('Sea life', 'Jellyfish', 'Bell #ccddee, Second #eeddff, Third #bb88cc'),

  tree: plant('Tree', 'straight'),
  bush: plant('Bush', 'many'),
  grass: shape(
    'plant',
    'Plants',
    'Grass or reed',
    'Stalks #8a9a4a, Blades #5f9a3f, Heads #d9c08a',
    '',
    choice('blades', 'Blades', 'fine broad arching stiff'),
    choice('head', 'Head', 'none plume spike oats seeds tufts bulrush mop'),
    choice('blooms', 'In flower', TIMES),
    ...SIZES,
  ),
  flower: shape(
    'plant',
    'Plants',
    'Flower or fern',
    'Stems #5f8038, Leaves #5f9a3f, Petals #fbf4e4, Middle #f3c145, Autumn leaves #b08d45',
    '',
    choice('stem', 'Stem', 'straight arching branched none'),
    choice('leaves', 'Leaves', 'blade broad fern rosette pads none'),
    choice('head', 'Flower', 'daisy cup trumpet bell spike umbel ball star none'),
    choice('blooms', 'In flower', TIMES),
    ...SIZES,
  ),

  person: shape(
    'person',
    'People',
    'Person',
    '',
    '',
    {
      word: 'facing',
      name: 'Facing',
      choices: Object.entries(FACES).map(([id, name]) => ({ id, name })),
    },
    {
      word: 'arms',
      name: 'Arms',
      choices: [
        { id: 'down', name: 'Down' },
        { id: 'camera', name: 'Taking a photo' },
        { id: 'hold', name: 'Held out' },
      ],
    },
    ...Object.entries(CHOICES).map(
      ([word, { name, options, many }]): Part => ({
        word,
        name: name.replace(', as many as you like', ''),
        choices: options.map(({ id, name }) => ({ id, name })),
        ...(many ? { many } : {}),
      }),
    ),
  ),
}
// Horns fit the hand-drawn heads too
for (const id of HORNED) SHAPES[id]?.parts.push(choice('horns', 'Horns', HORNS))
