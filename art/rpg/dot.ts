/**
 * Dot, Life's mascot, in pixels. The big Dot is traced from the mascot's own drawing, and
 * keeps its rules: a red circle, two eyes, and limbs in ink on light or paper on dark.
 */
import { BLUE, BONE, DOT, GREEN, INK, ORANGE, PAPER, PURPLE, RED } from './palette.ts'
import { ball, box, ellipse, Pix, polygon, type Ramp, stroke, trace } from './pix.ts'

export type Facing = 'down' | 'up' | 'left' | 'right'
export type Pose = 'ready' | 'step' | 'swing' | 'guard' | 'hurt' | 'cheer' | 'asleep' | 'drink'
export type Pen = 'pencil' | 'biro' | 'fountain'
export type Cover = 'paperback' | 'hardback'

/** Dot on the map: 20 by 22, feet at the bottom. Frames 0 and 2 stand, 1 and 3 step. */
export function smallDot(facing: Facing, frame: number, ramp: Ramp = DOT, limbs = INK): Pix {
  const p = new Pix(20, 22)
  const bob = frame % 2 === 1 ? -1 : 0
  const side = facing === 'left' || facing === 'right'
  const cx = 10
  const cy = 8.5 + bob
  const leg = (x: number, lift: number, toe: number) => {
    p.rect(x, 15, 2, 6 - lift, limbs)
    p.rect(toe < 0 ? x - 1 : x, 20 - lift, 3, 1, limbs)
  }
  if (side) {
    const stride = [1, 3, 1, -2][frame % 4] as number
    leg(9 + stride, stride > 2 ? 1 : 0, 1)
    leg(9 - stride, stride < 0 ? 1 : 0, 1)
  } else {
    leg(6, frame % 4 === 1 ? 2 : 0, -1)
    leg(12, frame % 4 === 3 ? 2 : 0, 1)
  }
  // Arms behind the body, swinging.
  const swing = [0, 1, 0, -1][frame % 4] as number
  if (!side) {
    p.fill(
      stroke(
        [
          [4, 9 + bob],
          [1.5, 13 + bob - swing],
        ],
        1.6,
      ),
      limbs,
    )
    p.fill(
      stroke(
        [
          [16, 9 + bob],
          [18.5, 13 + bob + swing],
        ],
        1.6,
      ),
      limbs,
    )
  }
  p.fill(ellipse(cx, cy, 7.4), ball(cx, cy, 7.4, 7.4, ramp, 0.15))
  if (side)
    p.fill(
      stroke(
        [
          [6, 11 + bob],
          [5 + swing * 2, 14.5 + bob],
        ],
        1.7,
      ),
      limbs,
    )
  if (facing !== 'up') {
    const look = side ? 3 : 0
    for (const x of side ? [8 + look, 12 + look] : [7, 12]) p.rect(x, 6 + bob, 1, 3, INK)
    if (side) p.rect(10 + look, 10 + bob, 3, 1, INK)
    else {
      p.rect(8, 11 + bob, 4, 1, INK)
      p.set(7, 10 + bob, INK).set(12, 10 + bob, INK)
    }
  }
  if (facing !== 'left') return p
  return new Pix(20, 22).draw(p, 0, 0, true)
}

const K = 0.115
/** Where the drawing's corner sits in the big sprite, which has room for a raised pen. */
const [OX, OY] = [15, 17]
const at = (x: number, y: number): [number, number] => [x * K + OX, y * K + OY]

const LEGS = {
  stand: 'M205 380V520h-38M315 380V520h38',
  walk: 'M230 380L176 460L112 448M320 380L352 452L330 520H376',
  jump: 'M205 390L150 450L186 506M315 390L370 450L334 506',
}
const ARMS = {
  leftDown: 'M75 250C40 280 28 320 34 356',
  leftUp: 'M80 190C38 168 8 124 0 66',
  leftBack: 'M70 270C30 286 -4 286 -40 270',
  rightUp: 'M440 190C482 168 512 124 520 66',
  rightOut: 'M450 270C490 286 524 286 560 270',
  rightReady: 'M440 262C480 300 520 296 540 250',
  leftFront: 'M78 270C62 320 96 358 146 356',
  rightFront: 'M442 270C458 320 424 358 374 356',
}

type Look = { pen?: Pen; cover?: Cover | undefined; charm?: boolean; ramp?: Ramp; limbs?: string }

/** Dot in a fight, facing right: 88 by 80. */
export function bigDot(pose: Pose, look: Look = {}): Pix {
  const { pen = 'pencil', cover, charm = false, ramp = DOT, limbs = PAPER } = look
  const p = new Pix(88, 80)
  const line = (d: string, colour = limbs, width = 30) => {
    for (const points of trace(d, K, OX, OY)) p.fill(stroke(points, width * K), colour)
  }
  const body = (squash = 1) => {
    const [cx, cy] = at(260, 222 + (1 - squash) * 180)
    p.fill(
      ellipse(cx, cy, 200 * K, 200 * K * squash),
      ball(cx, cy, 200 * K, 200 * K * squash, ramp),
    )
  }
  const eyes = (x: number, y: number, ry = 27) => {
    for (const k of [-37, 37]) {
      const [ex, ey] = at(x + k, y)
      p.fill(ellipse(ex, ey, 2.1, ry * K), INK)
    }
  }
  const smile = (x: number, y: number) =>
    line(`M${x - 34} ${y}Q${x} ${y + 50} ${x + 34} ${y}`, INK, 15)

  if (pose === 'asleep') {
    line('M340 330H500v-36M340 396H552v-36')
    const [cx, cy] = at(240, 320)
    p.fill(ellipse(cx, cy, 200 * K, 185 * K), ball(cx, cy, 200 * K, 185 * K, ramp))
    line('M180 318q26 24 52 0M268 318q26 24 52 0', INK, 15)
    line('M232 380h36', INK, 15)
    return p.outline(limbs === PAPER ? '#1a1030' : INK)
  }

  if (pose === 'step' || pose === 'swing') line(LEGS.walk)
  else if (pose === 'cheer') line(LEGS.jump)
  else line(LEGS.stand)

  if (pose === 'hurt') line(ARMS.leftBack)
  else if (pose === 'cheer') line(ARMS.leftUp)
  else if (pose !== 'guard') line(ARMS.leftDown)
  if (pose === 'cheer') line(ARMS.rightUp)
  if (pose === 'hurt') line(ARMS.rightOut)

  body(pose === 'hurt' ? 0.92 : 1)

  if (pose === 'hurt') {
    line('M270 170l44 26l-44 26M404 170l-44 26l44 26', INK, 15)
    line('M310 270q14 -16 28 0t28 0', INK, 15)
  } else if (pose === 'cheer') {
    line('M224 198q24 -28 48 0M308 198q24 -28 48 0', INK, 15)
    const [mx, my] = at(290, 236)
    p.fill((x, y) => ellipse(mx, my, 5, 6)(x, y) && y > my, INK)
  } else if (pose === 'guard') {
    eyes(330, 196, 16)
    line('M300 262h52', INK, 15)
  } else {
    eyes(330, 190)
    smile(330, 244)
  }

  if (charm) {
    // The bookmark: a ribbon worn over the top.
    const [rx, ry] = at(190, 28)
    p.fill(
      polygon([
        [rx, ry],
        [rx + 6, ry - 2],
        [rx + 6, ry + 12],
        [rx + 3, ry + 9],
        [rx, ry + 13],
      ]),
      BLUE[2] as string,
    )
    p.fill(box(rx + 1, ry, 1, 10), BLUE[3] as string)
  }

  const held = penSprite(pen)
  if (pose === 'ready' || pose === 'step') {
    line(ARMS.rightReady)
    p.draw(held.up, OX + 55, OY + 2)
  } else if (pose === 'swing') {
    line(ARMS.rightOut)
    p.draw(held.along, OX + 45, OY + 24)
  } else if (pose === 'cheer') p.draw(held.up, OX + 53, OY - 17)
  else if (pose === 'drink') {
    line('M440 262C480 280 480 330 420 320')
    const [cx, cy] = at(400, 260)
    p.rect(cx, cy, 9, 8, PAPER)
      .rect(cx + 9, cy + 2, 2, 4, PAPER)
      .rect(cx + 1, cy + 1, 7, 2, ORANGE[1] as string)
  }

  if (pose === 'guard') {
    // Behind whatever Dot wears as a cover, or bare hands.
    if (cover) p.draw(bookSprite(cover), OX + 42, OY + 27)
    line(ARMS.leftFront)
    line(ARMS.rightFront)
  } else if (cover) {
    const small = bookSprite(cover)
    p.draw(small, OX - 6, OY + 26)
  }
  return p.outline(limbs === PAPER ? '#1a1030' : INK)
}

function penSprite(pen: Pen): { up: Pix; along: Pix } {
  const barrel = { pencil: ORANGE, biro: BLUE, fountain: PURPLE }[pen]
  const tip = pen === 'fountain' ? ORANGE : BONE
  const draw = (w: number, h: number, long: (u: number, v: number) => [number, number]) => {
    const p = new Pix(w, h)
    const size = pen === 'pencil' ? 20 : pen === 'biro' ? 23 : 27
    for (let u = 0; u < size; u++)
      for (let v = 0; v < 5; v++) {
        const nib = size - u
        if (nib <= 5 && Math.abs(v - 2) > (nib - 1) / 2) continue
        if (pen !== 'fountain' && (v === 0 || v === 4)) continue
        const ramp = nib <= 5 ? tip : barrel
        const tone = v < 2 ? 3 : v === 2 ? 2 : 1
        let colour = ramp[tone] as string
        if (nib === 1) colour = pen === 'pencil' ? INK : (tip[4] as string)
        if (pen === 'pencil' && u < 3) colour = RED[tone] as string
        if (pen === 'fountain' && (u === 9 || u === 10)) colour = ORANGE[3] as string
        const [x, y] = long(u, v)
        p.set(x, y, colour)
      }
    return p
  }
  return { up: draw(5, 28, (u, v) => [v, 27 - u]), along: draw(28, 5, (u, v) => [u, v]) }
}

function bookSprite(cover: Cover): Pix {
  const ramp = cover === 'hardback' ? GREEN : ORANGE
  const p = new Pix(18, 22)
  p.rect(0, 0, 18, 22, ramp[2] as string)
  p.rect(0, 0, 3, 22, ramp[1] as string)
  p.rect(16, 1, 2, 20, BONE[3] as string)
  p.rect(5, 4, 9, 2, ramp[4] as string).rect(5, 8, 7, 1, ramp[4] as string)
  if (cover === 'hardback')
    for (const [x, y] of [
      [0, 0],
      [14, 0],
      [0, 18],
      [14, 18],
    ] as const)
      p.rect(x, y, 4, 4, ORANGE[3] as string)
  p.fill(ellipse(9.5, 14.5, 2.5), RED[2] as string)
  return p
}
