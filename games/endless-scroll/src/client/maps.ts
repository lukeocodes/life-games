/** The town and the four floors under it. */
import type { FolkId } from '@life-games/art/rpg'
import { type ChestId, FIGHTS } from '../game/data.ts'

export type MapId = 'town' | 'home' | 'comments' | 'late' | 'end'
export type Thing =
  | { kind: 'folk'; id: FolkId; x: number; y: number; name: string; says: string[] }
  | { kind: 'shop'; x: number; y: number }
  | {
      kind: 'house'
      x: number
      y: number
      hue: 'red' | 'purple' | 'blue'
      bed?: boolean
      says?: string[]
    }
  | { kind: 'statue' | 'cave'; x: number; y: number }
  | { kind: 'sign'; x: number; y: number; says: string[] }
  | { kind: 'enemy'; fight: number; x: number; y: number }
  | { kind: 'chest'; id: ChestId; x: number; y: number }
  | { kind: 'fire'; x: number; y: number }
  | { kind: 'way'; to: MapId; at: 'start' | 'end'; x: number; y: number; on: boolean }

export type GameMap = {
  id: MapId
  name: string
  rows: string[]
  /** 0 to 3 in the Endless Scroll. Undefined in town. */
  depth?: 0 | 1 | 2 | 3
  start: { x: number; y: number }
  end: { x: number; y: number }
  things: Thing[]
}

const TOWN = [
  '^^^^^^^^^^^^^^^^^^^^^',
  '^^^^^^^^^^^^^^^^^^^^^',
  'vvvvvvvvvvEvvvvvvvvvv',
  'T........===........T',
  '..b...T...=...T..b...',
  '..........=..........',
  'T.........=.........T',
  '..........=..........',
  '...===============...',
  '...=...=======...=...',
  '...=...=======...=...',
  '...=...=======...=...',
  '...===============...',
  'T.........=.........T',
  '..........=...~~~~...',
  '..........=..~~~~~~..',
  '.b........=..~~~~~~..',
  '..T.......=...~~~~..T',
  '......b...S.....b....',
  'T.T.T.T.T.T.T.T.T.T.T',
]

/** `#` wall, `.` floor, a digit is a fight, a small letter a chest, `F` the campfire. */
const FLOORS: Record<'home' | 'comments' | 'late' | 'end', string[]> = {
  home: [
    '###################',
    '###################',
    '#####....E....#####',
    '#####.........#####',
    '#####b........#####',
    '#########.#########',
    '#########.#########',
    '#########2#########',
    '#########.#########',
    '####..........#####',
    '####..........#####',
    '####..........#####',
    '#####a####.########',
    '##########.########',
    '##########1########',
    '##########.########',
    '#####.........#####',
    '#####...!.....#####',
    '#####....S....#####',
    '###################',
    '###################',
  ],
  comments: [
    '######################',
    '######################',
    '####.E..d#############',
    '####.....#############',
    '######.###############',
    '######.###############',
    '######5###############',
    '######.###############',
    '###........####.....##',
    '###.........4.......##',
    '###..c.....####.....##',
    '################.#####',
    '################.#####',
    '################.#####',
    '####......######.#####',
    '####.........3...#####',
    '####..S...############',
    '######################',
    '######################',
  ],
  late: [
    '####################',
    '####################',
    '######...E...#######',
    '######.......#######',
    '######e...F..#######',
    '########.###########',
    '########.###########',
    '########7###########',
    '########.###########',
    '#####.........######',
    '#####.........######',
    '#####.........######',
    '###########.########',
    '###########.########',
    '###########6########',
    '###########.########',
    '######........######',
    '######........######',
    '######...S....######',
    '####################',
    '####################',
  ],
  end: [
    '#################',
    '#################',
    '#################',
    '##.............##',
    '##.............##',
    '##.............##',
    '##......8......##',
    '##.............##',
    '##.............##',
    '###...........###',
    '#####.......#####',
    '#######.S.#######',
    '#################',
    '#################',
  ],
}

const NAMES = {
  home: 'Home',
  comments: 'The comments',
  late: 'Late at night',
  end: 'The end of the feed',
}
const ORDER = ['home', 'comments', 'late', 'end'] as const

function find(rows: string[], letter: string): { x: number; y: number } {
  const y = rows.findIndex((row) => row.includes(letter))
  return { x: rows[y]?.indexOf(letter) ?? 0, y }
}

function floorMap(id: (typeof ORDER)[number]): GameMap {
  const depth = ORDER.indexOf(id) as 0 | 1 | 2 | 3
  const rows = FLOORS[id]
  const things: Thing[] = []
  rows.forEach((row, y) => {
    ;[...row].forEach((letter, x) => {
      if (/[1-8]/.test(letter)) things.push({ kind: 'enemy', fight: Number(letter) - 1, x, y })
      if (/[a-e]/.test(letter)) things.push({ kind: 'chest', id: letter as ChestId, x, y })
      if (letter === 'F') things.push({ kind: 'fire', x, y })
      if (letter === '!')
        things.push({
          kind: 'sign',
          x,
          y,
          says: [
            'Welcome back. You have 9,999 new things to look at.',
            'Someone has scratched underneath: there is a way out. It is down.',
          ],
        })
    })
  })
  const start = find(rows, 'S')
  const end = depth < 3 ? find(rows, 'E') : start
  const before = ORDER[depth - 1]
  const after = ORDER[depth + 1]
  things.push({ kind: 'way', to: before ?? 'town', at: 'end', ...start, on: false })
  if (after) things.push({ kind: 'way', to: after, at: 'start', ...end, on: true })
  return { id, name: NAMES[id], rows, depth, start, end, things }
}

const town: GameMap = {
  id: 'town',
  name: 'Fullstop',
  rows: TOWN,
  start: find(TOWN, 'S'),
  end: { x: 10, y: 3 },
  things: [
    { kind: 'way', to: 'home', at: 'start', x: 10, y: 2, on: true },
    { kind: 'cave', x: 10, y: 2 },
    { kind: 'statue', x: 10, y: 10 },
    { kind: 'shop', x: 5, y: 7 },
    { kind: 'house', x: 16, y: 7, hue: 'red', bed: true },
    {
      kind: 'house',
      x: 4,
      y: 16,
      hue: 'purple',
      says: ['Nobody answers. There is a blue glow under the door.'],
    },
    { kind: 'sign', x: 12, y: 3, says: ['The Endless Scroll. Mind your step, and your evening.'] },
    {
      kind: 'folk',
      id: 'explore',
      x: 8,
      y: 4,
      name: 'Explore',
      says: [
        'The Endless Scroll starts here. It goes four floors down.',
        'Something guards every corridor. You get stronger each time you win, so there is no way round, only through.',
      ],
    },
    {
      kind: 'folk',
      id: 'groups',
      x: 8,
      y: 13,
      name: 'Groups',
      says: [
        'There are three of us, so you can trust us. Go to the stall. Buy a better pen first.',
        'You can\u2019t afford it all. Nobody can.',
      ],
    },
    {
      kind: 'folk',
      id: 'chat',
      x: 13,
      y: 12,
      name: 'Chat',
      says: [
        'In a fight, look at what they are about to do. It is on the card with their name.',
        'If they are winding up, guard. You will be glad you did.',
      ],
    },
    {
      kind: 'folk',
      id: 'notifications',
      x: 12,
      y: 6,
      name: 'Notifications',
      says: [
        'One thing, and it is important, for once.',
        'The Algorithm learns. Do the same thing twice in a row and it sees it coming. Mix it up.',
      ],
    },
    {
      kind: 'folk',
      id: 'halves',
      x: 18,
      y: 8,
      name: 'The Halves',
      says: ['Tired? Knock on the door. Rest is free here.', 'It always was. People forgot.'],
    },
    {
      kind: 'folk',
      id: 'dog',
      x: 12,
      y: 15,
      name: 'Dog',
      says: ['The dog is pleased to see you. The dog has never once checked its phone.'],
    },
  ],
}

export const MAPS: Record<MapId, GameMap> = {
  town,
  home: floorMap('home'),
  comments: floorMap('comments'),
  late: floorMap('late'),
  end: floorMap('end'),
}

/** The boss fills the middle of its room. */
export const isBoss = (thing: Thing) => thing.kind === 'enemy' && thing.fight === FIGHTS.length - 1

/** Tiles a thing stands on, which nobody can walk through. */
export function footprint(thing: Thing): { x: number; y: number }[] {
  const { x, y } = thing
  const block = (dx: number, dy: number) => {
    const tiles = []
    for (let ty = y - dy; ty <= y; ty++)
      for (let tx = x - dx; tx <= x + dx; tx++) tiles.push({ x: tx, y: ty })
    return tiles
  }
  if (thing.kind === 'way') return []
  if (thing.kind === 'cave')
    return [
      { x: x - 1, y },
      { x: x + 1, y },
    ]
  if (thing.kind === 'house') return block(1, 2)
  if (thing.kind === 'shop' || thing.kind === 'statue') return block(1, 1)
  if (isBoss(thing)) return block(3, 1)
  return [{ x, y }]
}

export const isOpen = (map: GameMap, x: number, y: number) => {
  const letter = map.rows[y]?.[x]
  return (
    letter !== undefined &&
    !'#^vT~b'.includes(map.depth === undefined ? letter : letter === '#' ? '#' : '.')
  )
}

/** What's in the way at a tile, given how many fights are won. */
export const thingAt = (map: GameMap, won: number, x: number, y: number) =>
  map.things.find(
    (thing) =>
      !(thing.kind === 'enemy' && thing.fight < won) &&
      footprint(thing).some((tile) => tile.x === x && tile.y === y),
  )

/** The shortest walk to a tile, or beside it if something stands there. */
export function route(
  map: GameMap,
  won: number,
  from: { x: number; y: number },
  to: { x: number; y: number },
): { x: number; y: number }[] | undefined {
  const target = thingAt(map, won, to.x, to.y)
  const goal = (x: number, y: number) =>
    target
      ? footprint(target).some((tile) => Math.abs(tile.x - x) + Math.abs(tile.y - y) === 1)
      : x === to.x && y === to.y
  const key = (x: number, y: number) => y * 100 + x
  const came = new Map<number, number>([[key(from.x, from.y), -1]])
  const queue = [from]
  for (let next = queue.shift(); next; next = queue.shift()) {
    if (goal(next.x, next.y)) {
      const steps = []
      let at = key(next.x, next.y)
      while (at !== key(from.x, from.y)) {
        steps.unshift({ x: at % 100, y: Math.floor(at / 100) })
        at = came.get(at) as number
      }
      return steps
    }
    for (const [dx, dy] of [
      [0, -1],
      [0, 1],
      [-1, 0],
      [1, 0],
    ] as const) {
      const [x, y] = [next.x + dx, next.y + dy]
      if (came.has(key(x, y)) || !isOpen(map, x, y) || thingAt(map, won, x, y)) continue
      came.set(key(x, y), key(next.x, next.y))
      queue.push({ x, y })
    }
  }
  return undefined
}
