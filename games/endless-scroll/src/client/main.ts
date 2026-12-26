import { connectToLife, isFramed } from '@life-games/life/frame'
import { createApi } from './api.ts'
import { run } from './game.ts'
import { Input } from './input.ts'
import { HEIGHT, Screen, WIDTH } from './screen.ts'
import { Sound } from './sound.ts'
import { Stage } from './stage.ts'
import './styles.css'

const canvas = document.querySelector('canvas') as HTMLCanvasElement
const status = document.querySelector('[role=status]') as HTMLElement

if (isFramed()) {
  /** Whole screen pixels to each of ours, so every pixel is the same size. */
  const fit = () => {
    const dots = devicePixelRatio || 1
    const scale = Math.max(
      1,
      Math.floor(Math.min((innerWidth * dots) / WIDTH, (innerHeight * dots) / HEIGHT)),
    )
    canvas.style.width = `${(WIDTH * scale) / dots}px`
    canvas.style.height = `${(HEIGHT * scale) / dots}px`
  }
  addEventListener('resize', fit)
  fit()

  const input = new Input(canvas)
  const sound = new Sound()
  input.onFirst = () => sound.wake()
  const stage = new Stage(new Screen(canvas), input, sound, (text) => {
    status.textContent = text
  })
  stage.start()
  const life = connectToLife(__LIFE_ORIGIN__)
  void run(stage, life, createApi(life))
} else {
  const link = document.createElement('a')
  link.href = `${__LIFE_ORIGIN__}/games/endless-scroll`
  link.textContent = 'Play on Life'
  const heading = document.createElement('h1')
  heading.textContent = 'Dot and the Endless Scroll is played on Life'
  const main = document.createElement('main')
  main.append(heading, link)
  document.body.replaceChildren(main)
}
