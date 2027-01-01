import type { SpotKind } from '../play/spots.ts'

/**
 * How things to find are marked on a map. What's in the scene moves, whoever's there: grass and trees
 * rustle and water splashes. Come close and there's one small badge over it, the same for everything,
 * with a picture of what it might be. It's hardly there for anyone without the kit for it.
 */

type Brush = CanvasRenderingContext2D
type Picture = 'paw' | 'bird' | 'fish' | 'tail'

/** How close someone has to be for a badge to show. It fades in over the last part */
export const NEAR = 260
const FADES = 40

const PICTURES: Record<SpotKind, Picture> = {
  grass: 'paw',
  open: 'paw',
  water: 'paw',
  tree: 'paw',
  flowers: 'paw',
  town: 'paw',
  pen: 'paw',
  pet: 'paw',
  song: 'bird',
  shore: 'bird',
  river: 'fish',
  surf: 'fish',
  shoal: 'fish',
  inshore: 'tail',
  offshore: 'tail',
}
/** How far over the ground each kind's badge is */
const HIGH: Record<SpotKind, number> = {
  grass: 72,
  open: 38,
  water: 38,
  tree: 150,
  flowers: 58,
  town: 38,
  pen: 38,
  pet: 38,
  song: 150,
  shore: 48,
  river: 54,
  surf: 54,
  shoal: 54,
  inshore: 54,
  offshore: 54,
}
export const highOf = (kind: SpotKind) => HIGH[kind]

/** What someone has to own to find what's at a kind of spot, and what to say when they don't */
export const NEEDS: Partial<Record<SpotKind, { kit: 'binoculars' | 'rod'; words: string }>> = {
  song: { kit: 'binoculars', words: 'You need binoculars to spot this bird' },
  shore: { kit: 'binoculars', words: 'You need binoculars to spot this bird' },
  river: { kit: 'rod', words: 'You need a rod to fish here' },
  surf: { kit: 'rod', words: 'You need a rod to fish here' },
  shoal: { kit: 'rod', words: 'You need a rod to fish here' },
}

/** From 0, too far off for a badge, to 1 */
export const closeTo = (away: number, near = NEAR) =>
  Math.max(0, Math.min(1, (near - away) / FADES))

/** How far something rustles to one side, from −1 to 1. It comes in bursts, and each has its own */
export const rustle = (now: number, i: number) =>
  Math.sin(now / 75 + i) * Math.max(0, Math.sin(now / 620 + i * 1.7)) ** 0.6

const INK = '#23302b'

function drawPicture(c: Brush, picture: Picture) {
  c.beginPath()
  if (picture === 'paw') {
    c.ellipse(0, 3.2, 4.6, 3.8, 0, 0, 7)
    for (const [x, y] of [
      [-5.8, -0.8],
      [-2.2, -4.6],
      [2.2, -4.6],
      [5.8, -0.8],
    ] as const) {
      c.moveTo(x + 1.7, y)
      c.ellipse(x, y, 1.7, 2.2, 0, 0, 7)
    }
  } else if (picture === 'bird') {
    c.moveTo(9, -4)
    c.lineTo(6, -6.4)
    c.quadraticCurveTo(2, -8.4, 0, -3.6)
    c.lineTo(-9, 3)
    c.lineTo(-4, 3)
    c.quadraticCurveTo(3.6, 6, 6, -2.4)
    c.closePath()
  } else if (picture === 'fish') {
    c.ellipse(1.8, 0, 6.6, 3.8, 0, 0, 7)
    c.moveTo(-3.4, 0)
    c.lineTo(-9, -4.2)
    c.lineTo(-7.4, 0)
    c.lineTo(-9, 4.2)
    c.closePath()
  } else {
    // A whale's tail, going under
    c.moveTo(0, -1.6)
    c.quadraticCurveTo(-3, -6.4, -9, -6)
    c.quadraticCurveTo(-6.4, -0.6, -1.9, 0.6)
    c.lineTo(-2.6, 7)
    c.lineTo(2.6, 7)
    c.lineTo(1.9, 0.6)
    c.quadraticCurveTo(6.4, -0.6, 9, -6)
    c.quadraticCurveTo(3, -6.4, 0, -1.6)
    c.closePath()
  }
  c.fill()
}

/** The one badge that goes over anything there is to find, in the middle of where it's drawn. */
export function drawBadge(
  c: Brush,
  kind: SpotKind,
  x: number,
  y: number,
  how: { shown: number; able: boolean; wanted: boolean },
) {
  if (how.shown <= 0) return
  c.save()
  c.translate(x, y)
  c.globalAlpha = how.shown * (how.able ? 0.94 : 0.34)
  c.fillStyle = !how.able ? '#e4e7e0' : how.wanted ? '#ff8a4c' : '#ffd45e'
  c.strokeStyle = INK
  c.lineWidth = 2
  c.beginPath()
  c.arc(0, 0, 14, 0, 7)
  c.fill()
  if (how.able) c.stroke()
  c.fillStyle = INK
  drawPicture(c, PICTURES[kind])
  c.restore()
}

/** How long there is between splashes, and how long a fish is out of the water */
const EVERY = 3400
const LEAP = 800
/**
 * A splash, with rings that spread from it. `fish` is whether one leaps out, and `now` is undefined
 * for a picture that doesn't move.
 */
export function drawSplash(
  c: Brush,
  x: number,
  y: number,
  how: { now: number | undefined; i: number; fish: boolean; colour: string },
) {
  const t = how.now === undefined ? LEAP / 2 : (how.now + how.i * 900) % EVERY
  c.save()
  c.translate(x, y)
  c.strokeStyle = how.colour
  c.lineWidth = 3
  for (const late of [0, 0.33, 0.66]) {
    const ring = (t / EVERY + late) % 1
    c.globalAlpha = (1 - ring) * 0.9
    c.beginPath()
    c.ellipse(0, 0, 8 + ring * 44, 4 + ring * 22, 0, 0, 7)
    c.stroke()
  }
  // Water thrown up where it breaks the surface, and again where it goes back in
  for (const [from, at] of how.fish
    ? [
        [0, -20],
        [LEAP * 0.9, 20],
      ]
    : [[0, 0]]) {
    const s = how.now === undefined ? 0.4 : (t - (from ?? 0)) / 620
    if (s < 0 || s > 1) continue
    c.globalAlpha = 1 - s * s
    c.fillStyle = '#f2fbfc'
    c.beginPath()
    for (let i = -3; i <= 3; i++) {
      const [px, py] = [(at ?? 0) + i * (4 + s * 8), -(50 - Math.abs(i) * 9) * 4 * s * (1 - s)]
      const size = 4.4 - Math.abs(i) * 0.6
      c.moveTo(px + size, py)
      c.ellipse(px, py, size, size * 1.3, 0, 0, 7)
    }
    c.fill()
  }
  const leap = t / LEAP
  if (how.fish && leap < 1) {
    c.globalAlpha = 1
    c.translate(-20 + leap * 40, -Math.sin(leap * Math.PI) * 38)
    c.rotate((leap - 0.5) * 2)
    c.scale(1.7, 1.7)
    c.fillStyle = '#6b8796'
    c.beginPath()
    c.ellipse(0, 0, 8, 3.2, 0, 0, 7)
    c.moveTo(-6, 0)
    c.lineTo(-13, -4.4)
    c.lineTo(-13, 4.4)
    c.fill()
  }
  c.restore()
}

/** A small bird, too far off to name. It hops, and looks the other way now and then. */
export function drawBird(
  c: Brush,
  x: number,
  y: number,
  how: { now: number | undefined; i: number; outlined: boolean },
) {
  const now = how.now ?? 0
  const turn = Math.floor(now / 2300 + how.i) % 3 ? 1 : -1
  const hop = Math.max(0, Math.sin(now / 160 + how.i)) * (how.now && now % 2300 < 500 ? 5 : 0)
  c.save()
  c.translate(x, y - hop)
  c.scale(turn * 0.8, 0.8)
  c.fillStyle = INK
  c.beginPath()
  c.moveTo(17, -15)
  c.lineTo(11, -19)
  c.quadraticCurveTo(4, -23, 0, -14)
  c.lineTo(-17, -3)
  c.lineTo(-8, -3)
  c.quadraticCurveTo(6, 3, 11, -12)
  c.closePath()
  if (how.outlined) {
    c.strokeStyle = '#fffdf7'
    c.lineWidth = 3
    c.lineJoin = 'round'
    c.stroke()
  }
  c.fill()
  c.restore()
}
