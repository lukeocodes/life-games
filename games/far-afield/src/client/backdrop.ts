import type { Guide } from '../play/data.ts'
import { type Land, TILE } from '../world/land.ts'
import { el } from './dom.ts'
import { sceneOf } from './photo.ts'

/** The New Forest, on a fine day when the trees are out */
export const MAP = 'GB-ENG-05'
const FINE = { day: 150, hour: 11 }

/** Somewhere to stand with nothing in the way, and trees behind */
export function clearing({ size, things, wet, path }: Land): { x: number; y: number } {
  let best = { x: (size * TILE) / 2, y: (size * TILE) / 2, score: -Infinity }
  for (let ty = 8; ty < size - 8; ty += 2)
    for (let tx = 8; tx < size - 8; tx += 2) {
      const [x, y] = [tx * TILE, ty * TILE]
      let score = path[ty * size + tx] ? -3 : 0
      for (let dy = -3; dy <= 2; dy++)
        for (let dx = -3; dx <= 3; dx++)
          if ((wet[(ty + dy) * (size + 1) + tx + dx] ?? 0) > -20) score -= 2
      for (const thing of things) {
        const [dx, dy] = [Math.abs(thing.x - x), thing.y - y]
        if (dx > 190 || dy < -150 || dy > 190) continue
        // A tree in front would hide them, and one right behind would grow out of their head
        if (dy > -24) score -= dx < 130 ? 12 : 1
        else if (dx < 34) score -= 3
        else score += thing.kind === 'tree' ? 2 : 1
      }
      if (score > best.score) best = { x, y, score }
    }
  return best
}

/** A bit of the game's own countryside, to stand someone in front of. It's drawn once, then moved. */
export function backdrop(guide: Guide) {
  const canvas = el('canvas', { className: 'land' })
  canvas.setAttribute('aria-hidden', 'true')
  return {
    canvas,
    /** Draw it for a canvas this many dots across, with `up` in the middle and `tall` showing. */
    draw(width: number, height: number, up: number, tall: number) {
      if (canvas.width === width && canvas.height === height) return
      canvas.width = width
      canvas.height = height
      const scene = sceneOf(guide, MAP)
      const at = clearing(scene.land)
      const k = height / tall
      const wide = width / k
      const [x, y] = [at.x - wide / 2, at.y - up - tall / 2]
      const brush = canvas.getContext('2d') as CanvasRenderingContext2D
      brush.setTransform(k, 0, 0, k, -x * k, -y * k)
      scene.draw(brush, { x, y, wide, tall }, k, FINE, [], { weather: false, still: true })
      // Their shadow, and a little haze so that they stand out
      brush.setTransform(1, 0, 0, 1, 0, 0)
      brush.fillStyle = 'rgb(238 244 222 / 0.28)'
      brush.fillRect(0, 0, width, height)
      brush.setTransform(k, 0, 0, k, width / 2, height / 2 + up * k)
      brush.fillStyle = 'rgb(30 45 25 / 0.28)'
      brush.beginPath()
      brush.ellipse(0, 0, 24, 7, 0, 0, Math.PI * 2)
      brush.fill()
    },
    /** Keep behind someone as the view moves in on them. */
    move(up: number, from: number, closer: number) {
      const k = canvas.clientHeight / 185
      canvas.style.transform = `translateY(${(up - from) * k * closer}px) scale(${closer})`
    },
  }
}
