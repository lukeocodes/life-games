import { at as chance } from '../world/random.ts'
import type { Weather } from '../world/weather.ts'
import type { View } from './scene.ts'

/** Drops are kept in squares this big, so the same ones fall wherever someone looks from */
const SQUARE = 160
const share = (seed: number, x: number, y: number) => chance(seed, x, y) / 2 ** 32

function squares(view: View, spare: number, each: (x: number, y: number) => void) {
  const from = (n: number) => Math.floor((n - spare) / SQUARE)
  const to = (n: number) => Math.floor((n + spare) / SQUARE)
  for (let y = from(view.y); y <= to(view.y + view.tall); y++)
    for (let x = from(view.x); x <= to(view.x + view.wide); x++) each(x, y)
}

type How = {
  /** Leave out what moves */
  still: boolean
  /** How much falls, next to what's normal */
  falling: number
  /** Whether fog comes in banks, or as one even haze */
  banks: boolean
}

/** Rain and snow in the air, and fog */
export function drawWeather(
  context: CanvasRenderingContext2D,
  view: View,
  weather: Weather,
  how: How,
) {
  context.save()
  context.lineCap = 'round'
  if (weather.rain > 0.02) drawRain(context, view, weather, how)
  if (weather.snow > 0.02) drawSnow(context, view, weather, how)
  if (weather.fog > 0.02 || weather.snow > 0.3) drawFog(context, view, weather, how)
  context.restore()
}

function drawRain(
  context: CanvasRenderingContext2D,
  view: View,
  { rain, strong, way, at }: Weather,
  { still, falling }: How,
) {
  const many = Math.round((2 + Math.round(rain * 9)) * falling)
  const lean = way[0] * strong * 0.8
  const [fall, long] = [260, 20 + 20 * rain]
  const drops = new Path2D()
  const splashes = new Path2D()
  squares(view, 120, (x, y) => {
    for (let i = 0; i < many; i++) {
      const own = share(81, x * 64 + i, y)
      const turn = still ? own * 0.99 + 1 : at / (430 - 90 * rain) + own * 17
      const time = Math.floor(turn)
      const down = turn - time
      // Each lands somewhere new
      const px = (x + share(82, x * 64 + i, y * 977 + (time % 9973))) * SQUARE
      const py = (y + share(83, x * 64 + i, y * 977 + (time % 9973))) * SQUARE
      if (down < 0.8) {
        const up = (0.8 - down) * fall
        drops.moveTo(px - up * lean, py - up)
        drops.lineTo(px - (up + long) * lean, py - up - long)
      } else {
        const wide = 2 + (down - 0.8) * 24
        splashes.moveTo(px + wide, py)
        splashes.ellipse(px, py, wide, wide * 0.45, 0, 0, 7)
      }
    }
  })
  context.lineWidth = 1.5
  context.strokeStyle = `rgb(226 238 246 / ${0.32 + 0.2 * rain})`
  if (!still) context.stroke(drops)
  context.lineWidth = 1.2
  context.strokeStyle = 'rgb(236 245 250 / 0.42)'
  context.stroke(splashes)
}

function drawSnow(
  context: CanvasRenderingContext2D,
  view: View,
  { snow, strong, way, at }: Weather,
  { still, falling }: How,
) {
  const many = Math.round((3 + Math.round(snow * (12 + 12 * strong))) * falling)
  const flakes = new Path2D()
  squares(view, 200, (x, y) => {
    for (let i = 0; i < many; i++) {
      const own = share(84, x * 64 + i, y)
      const turn = still ? own : at / (3400 - 1500 * strong) + own * 13
      const time = Math.floor(turn)
      const left = 1 - (turn - time)
      const px = (x + share(85, x * 64 + i, y * 977 + (time % 9973))) * SQUARE
      const py = (y + share(86, x * 64 + i, y * 977 + (time % 9973))) * SQUARE
      const wave = still ? 0 : Math.sin(at / 500 + own * 30) * 7 * (1 - strong)
      const fx = px - left * 330 * strong * way[0] + wave
      const fy = py - left * (210 + 90 * strong * way[1])
      // They grow a little as they come, and melt into what's lying
      const size = (1.3 + own * 1.9) * Math.min(1, left * 8, (1 - left) * 8)
      flakes.moveTo(fx + size, fy)
      flakes.arc(fx, fy, size, 0, 7)
    }
  })
  context.fillStyle = 'rgb(255 255 255 / 0.9)'
  context.fill(flakes)
}

let bank: HTMLCanvasElement | undefined
/** One soft bank of fog, drawn once and used again */
function bankOf(): HTMLCanvasElement {
  if (bank) return bank
  bank = document.createElement('canvas')
  bank.width = bank.height = 128
  const brush = bank.getContext('2d') as CanvasRenderingContext2D
  const fade = brush.createRadialGradient(64, 64, 0, 64, 64, 64)
  fade.addColorStop(0, 'rgb(236 241 243 / 0.75)')
  fade.addColorStop(0.5, 'rgb(236 241 243 / 0.4)')
  fade.addColorStop(1, 'rgb(236 241 243 / 0)')
  brush.fillStyle = fade
  brush.fillRect(0, 0, 128, 128)
  return bank
}

function drawFog(
  context: CanvasRenderingContext2D,
  view: View,
  { fog, snow, strong, way, at }: Weather,
  { still, banks }: How,
) {
  const thick = Math.max(fog, (snow - 0.3) * 0.5)
  // Without its banks it's a little thicker, so that it hides as much
  context.fillStyle = `rgb(228 235 239 / ${(banks ? 0.38 : 0.6) * thick})`
  context.fillRect(view.x, view.y, view.wide, view.tall)
  if (!banks) return
  const picture = bankOf()
  context.globalAlpha = 0.75 * thick
  const step = 460
  const drift = still ? 0 : at / 1000
  // It rolls along the way the wind blows, but it doesn't matter where it began
  const [dx, dy] = [drift * way[0] * (6 + 40 * strong), drift * 3]
  const wrap = (n: number) => ((n % step) + step) % step
  for (let y = Math.floor(view.y / step) - 1; y * step < view.y + view.tall + step; y++)
    for (let x = Math.floor(view.x / step) - 1; x * step < view.x + view.wide + step; x++) {
      const px = x * step + wrap(dx + (y & 1) * 230)
      context.drawImage(picture, px - 380, y * step + wrap(dy) - 230, 760, 460)
    }
}
