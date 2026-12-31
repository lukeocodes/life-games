import type { Spot } from '../play/spots.ts'
import type { Answer } from './api.ts'
import type { Context } from './context.ts'
import { button, el } from './dom.ts'
import { change, settings } from './settings.ts'
import { play } from './sound.ts'

/** Someone at the water's edge with a line out: wait for a bite, then reel it in. */
export class Fishing {
  readonly spot: Spot
  private readonly context: Context
  private readonly me: { x: number; y: number }
  private readonly done: (caught?: Answer<'land'>) => void
  private state: 'casting' | 'waiting' | 'biting' | 'reeling' | 'over' = 'casting'
  private readonly words = el('p', { className: 'found' })
  private readonly tension = el('meter', { min: 0, max: 100, high: 78, low: 0, optimum: 30 })
  private readonly line = el('progress', { max: 100, value: 0 })
  private readonly act: HTMLButtonElement
  private readonly bar: HTMLElement
  private readonly hands = new AbortController()
  private cast: Answer<'cast'> | undefined
  private until = 0
  private pulling = false
  private tight = 30
  private reeled = 0
  private seed = Math.random() * 10
  /** Reels by itself once it's hooked, for anyone who'd rather not hold a button */
  private easy = settings.easyFishing

  constructor(
    context: Context,
    me: { x: number; y: number },
    spot: Spot,
    view: HTMLElement,
    done: (caught?: Answer<'land'>) => void,
  ) {
    this.context = context
    this.me = me
    this.spot = spot
    this.done = done
    this.act = el('button', { type: 'button', className: 'main reel', textContent: 'Wait…' })
    const easy = el('input', { type: 'checkbox', checked: this.easy })
    easy.onchange = () => {
      this.easy = easy.checked
      change({ easyFishing: easy.checked })
    }
    this.tension.setAttribute('aria-label', 'How tight the line is')
    this.line.setAttribute('aria-label', 'How far you’ve reeled it in')
    this.bar = el(
      'div',
      { className: 'fishing' },
      this.words,
      el('label', { className: 'meter' }, 'Line', this.tension),
      el('label', { className: 'meter' }, 'Reeled in', this.line),
      el(
        'div',
        { className: 'finder-bar' },
        button('Stop fishing', () => this.stop()),
        this.act,
        el('label', { className: 'easy' }, easy, ' One button'),
      ),
    )
    view.after(this.bar)
    const { signal } = this.hands
    const press = (event: Event) => {
      if (event instanceof KeyboardEvent) {
        if (event.key === 'Escape') return this.stop()
        if (event.key !== ' ' && event.key !== 'Enter') return
        if ((event.target as HTMLElement).closest('input, .fishing button:not(.reel)')) return
      }
      event.preventDefault()
      if (this.state === 'biting') this.hook()
      this.pulling = true
    }
    const release = () => (this.pulling = false)
    this.act.addEventListener('pointerdown', press, { signal })
    window.addEventListener('pointerup', release, { signal })
    window.addEventListener('keydown', press, { signal })
    window.addEventListener('keyup', release, { signal })
    this.act.focus()
    void this.start()
  }

  private async start() {
    this.tell('You cast your line…')
    const cast = await this.context.act('cast', {
      spot: this.spot.i,
      x: this.me.x,
      y: this.me.y,
    })
    if (this.state === 'over') return
    if (!cast) return this.stop()
    this.cast = cast
    play('splash')
    this.state = 'waiting'
    this.until = performance.now() + cast.bite
    this.tell('Wait for a bite')
  }

  private hook() {
    this.state = 'reeling'
    this.act.textContent = 'Reel'
    this.tight = 35
    this.tell(
      this.easy
        ? 'It’s on! Reeling it in'
        : 'It’s on! Hold to reel, and let go when the line gets tight',
    )
  }

  stop(caught?: Answer<'land'>) {
    if (this.state === 'over') return
    this.state = 'over'
    this.hands.abort()
    this.bar.remove()
    this.done(caught)
  }

  step(seconds: number, now: number) {
    if (this.state === 'waiting' && now > this.until) {
      this.state = 'biting'
      this.until = now + 2600
      this.act.textContent = 'Strike!'
      this.tell('A bite! Press Strike')
      if (this.easy) this.hook()
    } else if (this.state === 'biting' && now > this.until) this.lose('It took the bait and went')
    else if (this.state === 'reeling' && this.cast) {
      const { fight, rod } = this.cast
      const strong = fight / rod
      // It runs in bursts, and tires as it comes in
      const run = Math.max(0, Math.sin(now / 520 + this.seed)) * (1 - this.reeled / 170)
      const pull = this.easy ? this.tight < 66 : this.pulling
      this.tight += (pull ? 34 + run * 62 * strong : -58) * seconds
      this.tight = Math.max(0, this.tight)
      if (pull) this.reeled += (30 / (0.65 + strong)) * seconds * (1 - run * 0.55)
      else this.reeled = Math.max(0, this.reeled - 3 * seconds * strong)
      if (strong > 1 && this.reeled > 45)
        this.lose('It was too strong, and the line snapped. A stronger rod might do it')
      else if (this.tight > 100) this.lose('Too tight, and the line snapped')
      else if (this.reeled >= 100) void this.land()
    }
    this.tension.value = this.tight
    this.line.value = this.reeled
  }

  private lose(words: string) {
    this.context.tell(words)
    this.stop()
  }

  private async land() {
    this.state = 'casting'
    this.tell('Got it! Hold it up for the camera…')
    const caught = await this.context.act('land', { note: this.cast?.note ?? '' })
    this.stop(caught)
  }

  private tell(words: string) {
    this.words.textContent = words
    this.context.say(words)
  }

  /** The line, and the float at the end of it */
  draw(context: CanvasRenderingContext2D, now: number, flip: boolean) {
    const { spot, me } = this
    const bob = this.state === 'biting' ? Math.sin(now / 45) * 4 + 4 : Math.sin(now / 500) * 1.5
    const t = this.state === 'reeling' ? this.reeled / 130 : 0
    const [x, y] = [spot.x + (me.x - spot.x) * t, spot.y + (me.y - spot.y) * t]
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
    const slack = this.state === 'reeling' ? (100 - this.tight) * 0.4 : 46
    context.quadraticCurveTo((hx + x) / 2, (hy + y) / 2 + slack, x, y - 4 + bob)
    context.stroke()
    context.fillStyle = '#e2532b'
    context.beginPath()
    context.arc(x, y - 4 + bob, 4.5, 0, 7)
    context.fill()
    context.fillStyle = '#ffffff'
    context.beginPath()
    context.arc(x, y - 4 + bob, 4.5, Math.PI, 0)
    context.fill()
  }
}
