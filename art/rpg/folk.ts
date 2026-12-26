/**
 * The people of the town: Life's own marks on their feet. Explore, Groups, Chat and
 * Notifications have the shapes and hues of their places. The dog is from a life event.
 */
import { BLUE, BONE, GREEN, INK, ORANGE, PAPER, PURPLE, RED } from './palette.ts'
import { ball, both, box, ellipse, Pix, polygon, type Ramp, stroke, without } from './pix.ts'

export type FolkId = 'explore' | 'groups' | 'chat' | 'notifications' | 'seedling' | 'halves' | 'dog'

const c = (ramp: Ramp, i: number) => ramp[i] as string

function limbs(p: Pix, bob: number, arms = true): void {
  p.rect(8, 18, 2, 6, INK).rect(7, 23, 3, 1, INK)
  p.rect(14, 18, 2, 6, INK).rect(14, 23, 3, 1, INK)
  if (!arms) return
  p.fill(
    stroke(
      [
        [5, 12 + bob],
        [2.5, 16 + bob],
      ],
      1.7,
    ),
    INK,
  )
  p.fill(
    stroke(
      [
        [19, 12 + bob],
        [21.5, 16 + bob],
      ],
      1.7,
    ),
    INK,
  )
}
function face(p: Pix, x: number, y: number, colour = INK): void {
  p.rect(x - 3, y, 1, 3, colour).rect(x + 2, y, 1, 3, colour)
  p.rect(x - 2, y + 4, 4, 1, colour)
}

/** 24 by 26, feet at the bottom. Two frames: they bob a little as they stand. */
export function folk(id: FolkId, frame: number): Pix {
  const p = new Pix(24, 26)
  const b = frame % 2
  switch (id) {
    case 'explore': {
      limbs(p, b)
      p.fill(
        ellipse(12, 11 + b, 8),
        ball(
          12,
          11 + b,
          8,
          8,
          [c(ORANGE, 1), c(ORANGE, 2), c(ORANGE, 2), c(ORANGE, 2), c(ORANGE, 3)],
          0.1,
        ),
      )
      face(p, 12, 9 + b)
      // The needle, worn as a hat
      p.fill(
        polygon([
          [17, 0 + b],
          [14, 6 + b],
          [8, 8 + b],
          [11, 3 + b],
        ]),
        INK,
      )
      p.set(12, 4 + b, c(ORANGE, 2)).set(13, 4 + b, c(ORANGE, 2))
      break
    }
    case 'groups': {
      p.rect(6, 19, 2, 5, INK)
        .rect(16, 19, 2, 5, INK)
        .rect(5, 23, 3, 1, INK)
        .rect(16, 23, 3, 1, INK)
      const green = [c(GREEN, 1), c(GREEN, 2), c(GREEN, 2), c(GREEN, 2), c(GREEN, 3)]
      for (const [x, y] of [
        [12, 6 + b],
        [6.5, 15],
        [17.5, 15],
      ] as const) {
        p.fill(ellipse(x, y, 5.2), ball(x, y, 5.2, 5.2, green, 0.1))
        const left = Math.floor(x) - 2
        p.rect(left, Math.floor(y) - 2, 1, 2, INK).rect(left + 3, Math.floor(y) - 2, 1, 2, INK)
        p.rect(left + 1, Math.floor(y) + 1, 2, 1, INK)
      }
      break
    }
    case 'chat': {
      limbs(p, b)
      const paint = ball(
        12,
        11 + b,
        8.5,
        8.5,
        [c(PURPLE, 1), c(PURPLE, 2), c(PURPLE, 2), c(PURPLE, 2), c(PURPLE, 3)],
        0.1,
      )
      p.fill(ellipse(12, 11 + b, 8), paint)
      p.rect(4, 11 + b, 8, 8, paint)
      face(p, 13, 8 + b)
      break
    }
    case 'notifications': {
      limbs(p, b)
      p.fill(ellipse(12, 11 + b, 8.4), c(RED, 2))
      p.fill(ellipse(12, 11 + b, 6.4), PAPER)
      p.fill(ellipse(12, 11 + b, 4.6), c(RED, 2))
      p.rect(10, 9 + b, 1, 2, INK)
        .rect(13, 9 + b, 1, 2, INK)
        .rect(11, 13 + b, 2, 1, INK)
      break
    }
    case 'seedling': {
      // The stop, with its two speech-bubble leaves
      p.rect(8, 20, 2, 4, INK)
        .rect(7, 23, 3, 1, INK)
        .rect(14, 20, 2, 4, INK)
        .rect(14, 23, 3, 1, INK)
      p.rect(11, 8 + b, 2, 6, INK)
      p.fill(ellipse(17, 4.5 + b, 4.4), INK)
      p.fill(
        polygon([
          [12, 10 + b],
          [13, 4 + b],
          [19, 8 + b],
        ]),
        INK,
      )
      p.fill(ellipse(7, 6 + b, 3.2), INK)
      p.fill(
        polygon([
          [12, 10 + b],
          [10, 5 + b],
          [6, 9 + b],
        ]),
        INK,
      )
      p.fill(
        ellipse(12, 16, 5.6),
        ball(12, 16, 5.6, 5.6, [c(RED, 1), c(RED, 2), c(RED, 2), c(RED, 2), c(RED, 3)], 0.1),
      )
      p.rect(10, 14, 1, 2, INK).rect(13, 14, 1, 2, INK).rect(11, 18, 2, 1, INK)
      break
    }
    case 'halves': {
      p.rect(8, 18, 2, 6, INK)
        .rect(7, 23, 3, 1, INK)
        .rect(15, 20, 2, 4, INK)
        .rect(15, 23, 3, 1, INK)
      p.fill(both(ellipse(11.5, 9 + b, 8), box(0, 0, 11.5, 30)), INK)
      p.fill(both(ellipse(12.5, 13 - b, 8), box(12.5, 0, 12, 30)), c(RED, 2))
      p.rect(8, 7 + b, 1, 3, PAPER).rect(8, 12 + b, 3, 1, PAPER)
      p.rect(15, 11 - b, 1, 3, INK).rect(13, 16 - b, 3, 1, INK)
      break
    }
    case 'dog': {
      p.rect(9, 15, 12, 6, PAPER)
      for (const x of [9, 12, 17, 20]) p.rect(x, 20, 2, 4, PAPER)
      p.fill(
        stroke(
          [
            [21, 15],
            [23, 11 + b],
          ],
          1.6,
        ),
        INK,
      )
      p.fill(ellipse(8, 12, 6, 5.4), PAPER)
      p.fill(ellipse(13, 12, 2, 4), c(ORANGE, 2))
      p.rect(4, 10, 1, 2, INK).rect(8, 10, 1, 2, INK).rect(4, 13, 3, 2, INK)
      p.rect(9, 17, 5, 1, c(BLUE, 2))
      return p.outline(INK)
    }
  }
  return p
}

/** A stall with a striped awning, 64 by 52, that whoever keeps the shop stands behind. */
export function stall(): Pix {
  const p = new Pix(64, 52)
  p.rect(5, 16, 3, 34, INK).rect(56, 16, 3, 34, INK)
  p.rect(4, 32, 56, 18, INK).rect(5, 33, 54, 4, PAPER).rect(5, 38, 54, 11, c(BONE, 3))
  for (let x = 10; x < 56; x += 9) p.rect(x, 38, 1, 11, c(BONE, 1))
  // What's for sale: pens in a pot, books, tea
  p.rect(10, 26, 7, 7, INK).rect(11, 27, 5, 5, c(BLUE, 2))
  p.rect(11, 20, 1, 7, c(ORANGE, 2)).rect(13, 18, 1, 9, c(PURPLE, 2)).rect(15, 21, 1, 6, c(RED, 2))
  p.rect(44, 28, 11, 5, INK).rect(45, 29, 9, 1, c(GREEN, 2)).rect(45, 31, 9, 1, c(ORANGE, 2))
  // Awning
  for (let i = 0; i < 8; i++) {
    const colour = i % 2 ? PAPER : c(RED, 2)
    p.rect(i * 8, 3, 8, 12, colour)
    p.fill(ellipse(i * 8 + 4, 15, 4, 4), colour)
  }
  p.rect(0, 2, 64, 1, INK)
  p.fill(
    without(box(0, 12, 64, 8), (x, y) => p.solid(Math.floor(x), Math.floor(y))),
    () => undefined,
  )
  return p.outline(INK)
}
