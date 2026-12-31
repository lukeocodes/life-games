import { paint } from '../../games/far-afield/src/art/pen.ts'
import type { Drawn } from './recipe.ts'
import { frameOf } from './svg.ts'

/** Draw on a canvas, `size` pixels on its longest side, so a page needs nothing else to make a PNG. */
export function toCanvas(
  { marks, box }: Drawn,
  size: number,
  background?: string,
  canvas = document.createElement('canvas'),
): HTMLCanvasElement {
  const [left, top, right, bottom] = frameOf(box)
  const k = size / Math.max(right - left, bottom - top)
  canvas.width = Math.round((right - left) * k)
  canvas.height = Math.round((bottom - top) * k)
  const context = canvas.getContext('2d') as CanvasRenderingContext2D
  if (background) {
    context.fillStyle = background
    context.fillRect(0, 0, canvas.width, canvas.height)
  }
  context.setTransform(k, 0, 0, k, -left * k, -top * k)
  paint(context, marks, {})
  return canvas
}
