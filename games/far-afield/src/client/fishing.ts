import type { Hooked } from '../play/nature.ts'
import type { Spot } from '../play/spots.ts'
import type { Context } from './context.ts'
import type { Answer } from './home.ts'
import { play } from './sound.ts'

/** How long the line takes to come in */
const REEL = 900

/**
 * Someone at the water's edge with a line out. They cast, and in a few seconds a fish comes up by
 * itself: finding out which one is the point, and then photographing it.
 */
export class Fishing {
  readonly spot: Spot
  private readonly context: Context
  private readonly me: { x: number; y: number }
  private readonly done: (caught?: Answer<'land'>) => void
  private state: 'casting' | 'waiting' | 'reeling' | 'landing' | 'over' = 'casting'
  private note: Hooked | undefined
  private since = 0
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
    this.state = 'waiting'
    this.until = performance.now() + cast.bite
  }

  get words() {
    return this.state === 'casting' || this.state === 'waiting'
      ? 'Waiting for a bite. Walk away to stop'
      : 'You’ve got one!'
  }

  private async land() {
    const caught = await this.context.act('land', { note: this.note })
    this.stop(caught)
  }

  stop(caught?: Answer<'land'>) {
    if (this.state === 'over') return
    this.state = 'over'
    this.done(caught)
  }

  step(now: number) {
    if (this.state === 'waiting' && now > this.until) {
      this.state = 'reeling'
      this.since = now
      play('bite')
      this.context.say('You’ve got one!')
    } else if (this.state === 'reeling' && now > this.since + REEL) {
      this.state = 'landing'
      play('splash')
      void this.land()
    }
  }

  /** The rod, the line, and the float at the end of it */
  draw(context: CanvasRenderingContext2D, now: number, flip: boolean) {
    const { spot, me } = this
    const on = this.state === 'reeling' || this.state === 'landing'
    const t = on ? Math.min(0.8, (now - this.since) / REEL) : 0
    const bob = on ? Math.sin(now / 45) * 3 : Math.sin(now / 500) * 1.5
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
    context.quadraticCurveTo((hx + x) / 2, (hy + y) / 2 + (on ? 6 : 46), x, y)
    context.stroke()
    context.fillStyle = '#e2532b'
    context.beginPath()
    context.arc(x, y, 5, 0, 7)
    context.fill()
    context.fillStyle = '#ffffff'
    context.beginPath()
    context.arc(x, y, 5, Math.PI, 0)
    context.fill()
  }
}
