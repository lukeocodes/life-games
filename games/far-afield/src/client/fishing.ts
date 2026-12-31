import type { Spot } from '../play/spots.ts'
import type { Answer } from './api.ts'
import type { Context } from './context.ts'
import { play } from './sound.ts'

/** How long a bite lasts. If they miss it, another comes along. */
const BITE = 5000

/**
 * Someone at the water's edge with a line out. One press casts and one reels in, and nothing's lost
 * by being slow: it's a way to photograph a fish, not a test.
 */
export class Fishing {
  readonly spot: Spot
  private readonly context: Context
  private readonly me: { x: number; y: number }
  private readonly done: (caught?: Answer<'land'>) => void
  private state: 'casting' | 'waiting' | 'biting' | 'reeling' | 'over' = 'casting'
  private note = ''
  private since = performance.now()
  private until = 0

  constructor(
    context: Context,
    me: { x: number; y: number },
    spot: Spot,
    done: (caught?: Answer<'land'>) => void,
  ) {
    this.context = context
    this.me = me
    this.spot = spot
    this.done = done
    void this.start()
  }

  private async start() {
    const { spot, me } = this
    const cast = await this.context.act('cast', { spot: spot.i, x: me.x, y: me.y })
    if (this.state === 'over') return
    if (!cast) return this.stop()
    this.note = cast.note
    play('splash')
    this.context.say('Your line’s in the water')
    this.wait(cast.bite)
  }

  private wait(long: number) {
    this.state = 'waiting'
    this.until = performance.now() + long
  }

  get biting() {
    return this.state === 'biting'
  }

  /** What to say while there's nothing to press */
  get words() {
    return this.state === 'reeling' ? 'Got it!' : 'Wait for a bite. Walk away to stop'
  }

  /** Reel it in, if there's something on the line. */
  async pull() {
    if (this.state !== 'biting') return
    this.state = 'reeling'
    this.since = performance.now()
    play('splash')
    const caught = await this.context.act('land', { note: this.note })
    this.stop(caught)
  }

  stop(caught?: Answer<'land'>) {
    if (this.state === 'over') return
    this.state = 'over'
    this.done(caught)
  }

  step(now: number) {
    if (now < this.until) return
    if (this.state === 'waiting') {
      this.state = 'biting'
      this.until = now + BITE
      play('bite')
      this.context.say('A bite! Reel it in')
    } else if (this.state === 'biting') this.wait(1800)
  }

  /** The rod, the line, and the float at the end of it */
  draw(context: CanvasRenderingContext2D, now: number, flip: boolean) {
    const { spot, me, biting } = this
    const bob = biting ? Math.sin(now / 45) * 4 + 5 : Math.sin(now / 500) * 1.5
    const t = this.state === 'reeling' ? Math.min(0.75, (now - this.since) / 700) : 0
    const [x, y] = [spot.x + (me.x - spot.x) * t, spot.y + (me.y - spot.y) * t - 4 + bob]
    const [hx, hy] = [me.x + (flip ? -46 : 46), me.y - 76]
    context.lineCap = 'round'
    context.strokeStyle = '#7d5533'
    context.lineWidth = 3
    context.beginPath()
    context.moveTo(me.x + (flip ? -10 : 10), me.y - 32)
    context.lineTo(hx, hy)
    context.stroke()
    context.strokeStyle = 'rgb(255 255 255 / 0.85)'
    context.lineWidth = 1.2
    context.beginPath()
    context.moveTo(hx, hy)
    context.quadraticCurveTo((hx + x) / 2, (hy + y) / 2 + (biting || t ? 6 : 46), x, y)
    context.stroke()
    context.fillStyle = '#e2532b'
    context.beginPath()
    context.arc(x, y, 5, 0, 7)
    context.fill()
    context.fillStyle = '#ffffff'
    context.beginPath()
    context.arc(x, y, 5, Math.PI, 0)
    context.fill()
    if (!biting) return
    context.fillStyle = '#ffd45e'
    context.strokeStyle = '#23302b'
    context.lineWidth = 3
    context.beginPath()
    context.arc(x, y - 40, 17, 0, 7)
    context.stroke()
    context.fill()
    context.font = '800 24px system-ui, sans-serif'
    context.textAlign = 'center'
    context.fillStyle = '#23302b'
    context.fillText('!', x, y - 31)
  }
}
