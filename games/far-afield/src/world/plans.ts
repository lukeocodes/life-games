/** Where everything goes in a town. All of it's counted in tiles, from the top left. */
export type Plan = {
  size: number
  /** The side the sea's on, and the first tile of it. It's only wet if boats leave from there */
  sea?: { side: 'N' | 'E' | 'S'; at: number }
  /** A small lake: its middle, and how far it reaches across and down */
  loch?: [x: number, y: number, rx: number, ry: number]
  /** Somewhere with too much wind for many trees */
  bare?: true
  /** Paved from one corner to another */
  streets: [x0: number, y0: number, x1: number, y1: number][]
  /** Each building's left side, and the row it stands on. Its door opens on the row below */
  buildings: [id: string, x: number, row: number][]
  /** What's in the street. Some things come in a few kinds */
  street: [kind: string, x: number, y: number, scale?: number, look?: number][]
  /** Fields, by the grass inside their fences, and the side their gate's on */
  pens: [x0: number, y0: number, x1: number, y1: number, gate: 'N' | 'S'][]
  /** The row of the road out, which is always to the west */
  out: number
  start: [x: number, y: number]
}

const lamps = (...at: [x: number, y: number][]): Plan['street'] =>
  at.map(([x, y]) => ['lamp', x, y, 85])
/** A market square: stalls, the jobs board, and somewhere to sit among flowers */
const market = (x: number, y: number, stalls = 2): Plan['street'] => [
  ['board', x, y],
  ...Array.from({ length: stalls }, (_, i): Plan['street'][0] => [
    'stall',
    x + 6 + (i % 2) * 7,
    y + Math.floor(i / 2) * 7,
    100,
    i,
  ]),
  ['planter', x - 1, y + 3, 90, 0],
  ['planter', x + 2, y + 3, 90, 1],
  ['bench', x, y + 6, 80],
]

export const PLANS: Record<string, Plan> = {
  // Beside a wide river, with its clock tower looking over the square
  london: {
    size: 64,
    sea: { side: 'E', at: 57 },
    streets: [
      [2, 13, 53, 16],
      [0, 30, 53, 33],
      [2, 47, 53, 50],
      [2, 13, 4, 50],
      [26, 13, 29, 50],
      [50, 13, 54, 50],
      [30, 34, 49, 46],
    ],
    buildings: [
      ['picture', 5, 12],
      ['house', 13, 12],
      ['camera', 18, 12],
      ['airport', 30, 12],
      ['house', 39, 12],
      ['harbour', 44, 12],
      ['passport', 6, 29],
      ['station', 16, 29],
      ['clothes', 30, 29],
      ['clock-tower', 38, 29],
      ['outdoor', 5, 46],
      ['home', 13, 46],
      ['house', 20, 46],
    ],
    street: [
      ...market(33, 37, 3),
      ['busstop', 9, 34, 80],
      ['phone', 24, 34, 90],
      ['phone', 6, 17, 90],
      ['postbox', 31, 17, 90],
      ['postbox', 48, 45, 90],
      ['flag', 48, 36],
      ['bench', 51, 22, 80],
      ['bench', 51, 40, 80],
      ...lamps([12, 17], [21, 17], [36, 17], [44, 17], [14, 34], [20, 34], [54, 20], [54, 28]),
      ...lamps([31, 35], [48, 40], [54, 38], [54, 46], [10, 51], [22, 51], [34, 51], [46, 51]),
    ],
    pens: [
      [5, 54, 16, 60, 'N'],
      [21, 54, 32, 60, 'N'],
      [37, 54, 48, 60, 'N'],
    ],
    out: 31,
    start: [27, 32],
  },
  // Between the firth and the hills, with its castle up on a rock
  edinburgh: {
    size: 64,
    sea: { side: 'N', at: 5 },
    streets: [
      [2, 14, 60, 17],
      [0, 31, 60, 34],
      [8, 48, 60, 51],
      [2, 14, 4, 34],
      [30, 14, 33, 51],
      [57, 14, 60, 51],
      [8, 34, 10, 51],
      [34, 35, 44, 47],
    ],
    buildings: [
      ['harbour', 6, 13],
      ['house', 14, 13],
      ['house', 19, 13],
      ['house', 24, 13],
      ['camera', 35, 13],
      ['clothes', 45, 13],
      ['castle-rock', 8, 30],
      ['house', 25, 30],
      ['passport', 35, 30],
      ['picture', 45, 30],
      ['home', 12, 47],
      ['station', 19, 47],
      ['outdoor', 45, 47],
    ],
    street: [
      ...market(36, 38, 1),
      ['stall', 38, 46, 100, 1],
      ['busstop', 15, 35, 80],
      ['phone', 24, 35, 90],
      ['postbox', 34, 18, 90],
      ['flag', 42, 45],
      ['bench', 20, 35, 80],
      ['bench', 50, 35, 80],
      ...lamps([10, 18], [18, 18], [26, 18], [40, 18], [48, 18], [55, 18], [28, 35], [46, 35]),
      ...lamps([55, 35], [14, 52], [24, 52], [36, 52], [46, 52], [55, 52], [34, 42], [43, 40]),
    ],
    pens: [
      [12, 55, 23, 60, 'N'],
      [27, 55, 38, 60, 'N'],
      [42, 55, 53, 60, 'N'],
    ],
    out: 32,
    start: [31, 32],
  },
  // Out along the quiet side of the islands, where ponies and sheep have more room than people
  lerwick: {
    size: 64,
    sea: { side: 'E', at: 52 },
    loch: [11, 9, 7, 4.5],
    bare: true,
    streets: [
      [45, 8, 49, 61],
      [0, 30, 49, 33],
      [22, 14, 49, 16],
      [22, 46, 49, 48],
      [22, 14, 24, 48],
      [23, 58, 49, 60],
      [34, 35, 43, 45],
    ],
    buildings: [
      ['picture', 26, 13],
      ['camera', 35, 13],
      ['home', 25, 29],
      ['clothes', 32, 29],
      ['house', 40, 29],
      ['outdoor', 12, 29],
      ['broch', 5, 21],
      ['passport', 25, 45],
      ['airport', 24, 57],
      ['harbour', 37, 57],
    ],
    street: [
      ...market(35, 37, 1),
      ['stall', 40, 44, 100, 2],
      ['busstop', 15, 34, 80],
      ['postbox', 33, 17, 90],
      ['phone', 25, 34, 90],
      ['boat', 47, 20],
      ['boat', 47, 52],
      ['bench', 48, 26, 80],
      ...lamps([30, 17], [40, 17], [10, 34], [20, 34], [30, 34], [49, 24], [49, 36], [49, 44]),
      ...lamps([28, 49], [42, 49], [33, 61], [44, 61]),
    ],
    pens: [
      [4, 37, 17, 42, 'N'],
      [4, 46, 17, 51, 'N'],
      [4, 55, 17, 60, 'N'],
    ],
    out: 31,
    start: [30, 32],
  },
  // A castle and its park, and below it the streets down to the bay
  cardiff: {
    size: 64,
    sea: { side: 'S', at: 57 },
    streets: [
      [2, 21, 61, 24],
      [0, 36, 61, 39],
      [2, 50, 61, 54],
      [2, 21, 4, 54],
      [30, 21, 33, 54],
      [58, 21, 61, 54],
      [34, 25, 47, 35],
    ],
    buildings: [
      ['house', 5, 20],
      ['house', 10, 20],
      ['house', 15, 20],
      ['castle-keep', 22, 20],
      ['picture', 6, 35],
      ['camera', 15, 35],
      ['house', 24, 35],
      ['passport', 49, 35],
      ['outdoor', 5, 49],
      ['station', 14, 49],
      ['home', 24, 49],
      ['airport', 34, 49],
      ['clothes', 43, 49],
      ['harbour', 51, 49],
    ],
    street: [
      ...market(35, 28, 2),
      ['busstop', 9, 40, 80],
      ['phone', 28, 40, 90],
      ['postbox', 20, 25, 90],
      ['flag', 46, 34],
      ['bench', 14, 40, 80],
      ['bench', 40, 55, 80],
      ['bench', 20, 55, 80],
      ...lamps([8, 25], [14, 25], [26, 25], [50, 25], [56, 25], [20, 40], [38, 40], [46, 40]),
      ...lamps([54, 40], [10, 55], [26, 55], [34, 55], [48, 55], [56, 55]),
    ],
    pens: [
      [44, 4, 57, 9, 'S'],
      [44, 14, 57, 18, 'S'],
      [5, 4, 16, 9, 'S'],
    ],
    out: 37,
    start: [31, 38],
  },
  // Red brick below two great yellow cranes
  belfast: {
    size: 64,
    sea: { side: 'E', at: 57 },
    streets: [
      [0, 21, 54, 24],
      [2, 36, 54, 39],
      [2, 50, 54, 53],
      [2, 21, 4, 53],
      [32, 21, 35, 53],
      [51, 21, 54, 53],
      [16, 25, 31, 35],
    ],
    buildings: [
      ['camera', 5, 20],
      ['house', 14, 20],
      ['house', 19, 20],
      ['outdoor', 24, 20],
      ['cranes', 36, 20],
      ['passport', 6, 35],
      ['airport', 40, 35],
      ['picture', 5, 49],
      ['home', 13, 49],
      ['station', 21, 49],
      ['clothes', 36, 49],
      ['harbour', 44, 49],
    ],
    street: [
      ...market(18, 28, 2),
      ['busstop', 9, 25, 80],
      ['phone', 34, 25, 90],
      ['postbox', 6, 40, 90],
      ['boat', 53, 30],
      ['bench', 40, 25, 80],
      ['bench', 52, 45, 80],
      ...lamps([13, 25], [30, 25], [38, 25], [46, 25], [12, 40], [20, 40], [28, 40], [42, 40]),
      ...lamps([50, 40], [10, 54], [20, 54], [30, 54], [40, 54], [48, 54], [17, 34], [31, 31]),
    ],
    pens: [
      [5, 4, 16, 9, 'S'],
      [20, 4, 31, 9, 'S'],
      [8, 56, 21, 60, 'N'],
    ],
    out: 22,
    start: [33, 23],
  },
  // Wide avenues round the tower, with the plains starting at the last street
  nairobi: {
    size: 64,
    streets: [
      [2, 15, 61, 18],
      [0, 31, 49, 34],
      [2, 48, 49, 51],
      [2, 15, 4, 51],
      [22, 15, 26, 51],
      [46, 15, 49, 51],
      [5, 35, 21, 47],
    ],
    buildings: [
      ['camera', 5, 14],
      ['picture', 15, 14],
      ['home', 24, 14],
      ['outdoor', 31, 14],
      ['house', 40, 14],
      ['airport', 50, 14],
      ['passport', 6, 30],
      ['house', 16, 30],
      ['round-tower', 29, 30],
      ['station', 27, 47],
      ['clothes', 37, 47],
    ],
    street: [
      ...market(7, 38, 4),
      ['busstop', 30, 35, 80],
      ['minibus', 38, 36],
      ['flag', 42, 30],
      ['bench', 35, 19, 80],
      ['bench', 48, 24, 80],
      ...lamps([8, 19], [14, 19], [20, 19], [30, 19], [42, 19], [54, 19], [8, 35], [20, 35]),
      ...lamps([28, 35], [44, 35], [8, 52], [18, 52], [30, 52], [42, 52], [49, 28], [49, 42]),
    ],
    pens: [
      [52, 23, 60, 29, 'N'],
      [52, 35, 60, 41, 'N'],
      [6, 55, 19, 60, 'N'],
      [26, 55, 39, 60, 'N'],
    ],
    out: 32,
    start: [24, 33],
  },
  // White walls and palms, and tusks that meet over the avenue
  mombasa: {
    size: 64,
    sea: { side: 'E', at: 57 },
    streets: [
      [2, 14, 54, 17],
      [0, 30, 54, 33],
      [2, 47, 54, 50],
      [2, 14, 4, 50],
      [21, 14, 29, 50],
      [51, 14, 54, 50],
      [30, 19, 50, 29],
    ],
    buildings: [
      ['picture', 5, 13],
      ['house', 14, 13],
      ['camera', 31, 13],
      ['airport', 41, 13],
      ['passport', 5, 29],
      ['home', 15, 29],
      ['tusks', 20, 40],
      ['outdoor', 5, 46],
      ['clothes', 13, 46],
      ['station', 32, 46],
      ['harbour', 43, 46],
    ],
    street: [
      ...market(33, 21, 4),
      ['busstop', 9, 34, 80],
      ['minibus', 38, 35],
      ['boat', 53, 24],
      ['boat', 53, 42],
      ['bench', 47, 18, 80],
      ['bench', 47, 34, 80],
      ...lamps([8, 18], [18, 18], [33, 18], [42, 18], [14, 34], [19, 34], [33, 34], [43, 34]),
      ...lamps([8, 51], [18, 51], [32, 51], [42, 51], [54, 20], [54, 37]),
    ],
    pens: [
      [6, 55, 19, 60, 'N'],
      [24, 55, 35, 60, 'N'],
      [40, 55, 51, 60, 'N'],
    ],
    out: 31,
    start: [25, 32],
  },
}

/** Every town before each had a plan of its own. Old photos were taken there, so it can't change. */
export function firstPlan(sea: string, port: boolean, trains: boolean): Plan {
  const east = sea.includes('E')
  const south = port && !east
  const low = lamps([6, 42], [14, 42], [21, 42], [33, 42])
  return {
    size: 48,
    ...(port && { sea: east ? { side: 'E', at: 41 } : { side: 'S', at: 43 } }),
    streets: [
      [2, 13, 38, 16],
      [0, 26, 38, 29],
      [2, 39, 38, 41],
      [2, 13, 4, 41],
      [22, 13, 24, 41],
      [36, 13, 38, 41],
      [25, 19, 36, 25],
      ...(port ? [(east ? [38, 13, 41, 41] : [2, 41, 38, 43]) as Plan['streets'][0]] : []),
    ],
    buildings: [
      ['picture', 5, 12],
      ['camera', 13, 12],
      ['outdoor', 25, 12],
      ['home', 33, 12],
      ['passport', 5, 25],
      [trains ? 'station' : 'house', 14, 25],
      ['airport', 5, 38],
      ['house', 15, 38],
      port ? ['harbour', 27, 38] : ['house', 26, 38],
    ],
    street: [
      ['board', 27, 21],
      ['stall', 33, 21],
      ['planter', 29, 24, 90, 2],
      ['planter', 34, 24, 90, 1],
      ['planter', 30, 20, 90, 0],
      ['bench', 31, 24, 80],
      ['bench', 9, 30, 80],
      ['bench', 18, 30, 80],
      ['busstop', 8, 30, 80],
      ...lamps([5, 17], [13, 17], [21, 17], [30, 17], [6, 30], [15, 30], [26, 30], [34, 30]),
      ...(south ? [] : low),
      ...lamps([25, 22], [36, 22]),
    ],
    pens: [],
    out: 27,
    start: [28, 27],
  }
}
