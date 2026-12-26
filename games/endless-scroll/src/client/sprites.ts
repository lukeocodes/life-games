/** Life's art, turned into canvases the first time each picture is needed. */
import * as art from '@life-games/art/rpg'
import type { EnemyId } from '../game/data.ts'
import type { Run } from '../game/rules.ts'
import { type GameMap, isBoss, type Thing } from './maps.ts'
import { type Sprite, sprite } from './screen.ts'

const kept = new Map<string, Sprite>()
function keep(key: string, make: () => art.Pix): Sprite {
  let found = kept.get(key)
  if (!found) {
    found = sprite(make())
    kept.set(key, found)
  }
  return found
}

export const smallDot = (facing: art.Facing, frame: number, dark: boolean) =>
  keep(`small:${facing}:${frame}:${dark}`, () =>
    art.smallDot(facing, frame, art.DOT, dark ? art.PAPER : art.INK),
  )

export function lookOf(run: Run) {
  const { pen, cover, charm } = run.gear
  return {
    pen: (pen ?? 'pencil') as art.Pen,
    cover: cover as art.Cover | undefined,
    charm: charm !== undefined,
  }
}
type Look = ReturnType<typeof lookOf>
export const bigDot = (pose: art.Pose, look: Look, dark = true) =>
  keep(`big:${pose}:${JSON.stringify(look)}:${dark}`, () =>
    art.bigDot(pose, { ...look, limbs: dark ? art.PAPER : art.INK }),
  )

const { spambot, clickbait, troll, sockpuppet, popup, flamewar } = art
const PLAIN = { spambot, clickbait, troll, sockpuppet, popup, flamewar }
function draw(id: EnemyId, angry: boolean, look: number): art.Pix {
  if (id === 'algorithm') return art.algorithm(angry, look)
  if (id === 'deepfake') return art.deepfake(art.bigDot('ready', { limbs: art.PAPER }))
  return PLAIN[id]()
}
export const enemy = (id: EnemyId, angry = false, look = 0) =>
  keep(`${id}:${angry}:${look}`, () => draw(id, angry, look))
export const enemyFlash = (id: EnemyId) =>
  keep(`${id}:flash`, () => draw(id, false, 0).tinted(art.PAPER))

/** Half the size, for standing about in corridors: the commonest colour of each four. */
export const smallEnemy = (id: EnemyId) =>
  keep(`${id}:half`, () => {
    const big = draw(id, false, 0)
    const half = new art.Pix(Math.ceil(big.w / 2), Math.ceil(big.h / 2))
    for (let y = 0; y < half.h; y++)
      for (let x = 0; x < half.w; x++) {
        const four = [0, 1, big.w, big.w + 1].map((i) => big.data[y * 2 * big.w + x * 2 + i] ?? 0)
        const seen = four.filter(Boolean)
        if (seen.length < 2) continue
        half.data[y * half.w + x] = seen.sort(
          (a, b) => seen.filter((v) => v === b).length - seen.filter((v) => v === a).length,
        )[0] as number
      }
    return half
  })

export const hall = (depth: art.Depth) => keep(`hall:${depth}`, () => art.hall(depth))
export const dawn = () => keep('dawn', art.dawn)
export const wordmark = (cap: number, colour: string) =>
  keep(`word:${cap}:${colour}`, () => art.wordmark(cap, colour))
export const tree = (kind: number) => keep(`tree:${kind}`, () => art.tree(kind))
export const house = (hue: art.Ramp) => keep(`house:${hue[2]}`, () => art.house(hue))
export const folk = (id: art.FolkId, frame: number) =>
  keep(`folk:${id}:${frame % 2}`, () => art.folk(id, frame))

/** What a thing looks like now, or nothing. */
export function thingSprite(
  thing: Thing,
  enemyId: EnemyId | undefined,
  opened: boolean,
  time: number,
): Sprite | undefined {
  const beat = Math.floor(time / 9)
  switch (thing.kind) {
    case 'folk':
      return folk(thing.id, Math.floor(time / 28) + thing.x)
    case 'shop':
      return keep('stall', art.stall)
    case 'house':
      return keep(`house:${thing.hue}:${thing.bed}`, () =>
        art.house(
          { red: art.RED, purple: art.PURPLE, blue: art.BLUE }[thing.hue],
          thing.bed ? 'bed' : 'none',
        ),
      )
    case 'statue':
      return keep('statue', art.statue)
    case 'cave':
      return keep('cave', art.cave)
    case 'sign':
      return keep('sign', art.signpost)
    case 'chest':
      return keep(`chest:${opened}`, () => art.chest(opened))
    case 'fire':
      return keep(`fire:${beat % 4}`, () => art.campfire(beat % 4))
    case 'enemy':
      if (!enemyId) return undefined
      return isBoss(thing)
        ? enemy(enemyId, false, [0, 0, -3, -3, 0, 3][Math.floor(time / 40) % 6])
        : smallEnemy(enemyId)
    case 'way':
      return undefined
  }
}

const T = art.TILE

/** The whole of a map's ground in one picture. Two frames, for the water and torches. */
export function ground(map: GameMap, frame: number): Sprite {
  return keep(`ground:${map.id}:${frame}`, () => {
    const { rows, depth } = map
    const width = rows[0]?.length ?? 0
    const pix = new art.Pix(width * T, rows.length * T)
    const at = (x: number, y: number) => rows[y]?.[x] ?? (depth === undefined ? 'T' : '#')
    const edges = (x: number, y: number, same: (letter: string) => boolean) => ({
      n: !same(at(x, y - 1)),
      e: !same(at(x + 1, y)),
      s: !same(at(x, y + 1)),
      w: !same(at(x - 1, y)),
    })
    const torches: [number, number][] = []
    for (let y = 0; y < rows.length; y++)
      for (let x = 0; x < width; x++) {
        const letter = at(x, y)
        let tile: art.Pix
        if (depth === undefined) {
          if (letter === '=' || letter === 'S' || letter === 'E')
            tile = art.path(
              x,
              y,
              edges(x, y, (l) => '=SE'.includes(l)),
            )
          else if (letter === '~')
            tile = art.water(
              x,
              y,
              edges(x, y, (l) => l === '~'),
              frame,
            )
          else if (letter === '^' || letter === 'v') tile = art.cliff(x, y, letter === 'v')
          else tile = art.grass(x, y)
        } else if (letter !== '#') tile = art.floor(x, y, depth)
        else if (at(x, y + 1) !== '#') {
          tile = art.wallFace(x, y, depth)
          if (at(x - 1, y + 1) !== '#' && at(x + 1, y + 1) !== '#' && x % 3 === 1)
            torches.push([x, y])
        } else
          tile = art.wallTop(
            x,
            y,
            edges(x, y, (l) => l === '#'),
            depth,
          )
        pix.draw(tile, x * T, y * T)
      }
    if (depth !== undefined) {
      for (const [x, y] of torches) pix.draw(art.torch(depth, frame), x * T + 2, y * T - 2)
      for (const thing of map.things)
        if (thing.kind === 'way')
          pix.draw(
            art.stairs((thing.on ? Math.min(3, depth + 1) : Math.max(0, depth - 1)) as art.Depth),
            thing.x * T,
            thing.y * T,
          )
    }
    return pix
  })
}
