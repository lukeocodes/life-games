import type { Drawings } from '../art/beasts.ts'
import { paint } from '../art/pen.ts'
import type { AnimalSeed } from '../seeds/types.ts'
import { pictureOf } from './scene.ts'

/** Draw an animal as big as the canvas allows, or just its outline in one colour. */
export function cutOut(
  canvas: HTMLCanvasElement,
  animal: AnimalSeed,
  drawings: Drawings,
  outline?: string,
) {
  const { width, height } = canvas
  const brush = canvas.getContext('2d') as CanvasRenderingContext2D
  const { marks, box, palette } = pictureOf(animal.look, animal.colours, drawings)
  const [left, top, right, bottom] = box
  const k = 0.88 * Math.min(width / (right - left), height / (bottom - top))
  const [x, y] = [width / 2 - ((left + right) / 2) * k, height / 2 - ((top + bottom) / 2) * k]
  brush.setTransform(k, 0, 0, k, x, y)
  paint(brush, marks, { bark: '#6d4a34', leaf: '#6f9148', ...palette })
  brush.setTransform(1, 0, 0, 1, 0, 0)
  if (!outline) return
  brush.globalCompositeOperation = 'source-in'
  brush.fillStyle = outline
  brush.fillRect(0, 0, width, height)
}
