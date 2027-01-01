// First, so that anything with styles of its own comes after them
import '@fontsource-variable/national-park'
import './styles.css'
import { connectToLife, isFramed } from '@life-games/life/frame'
import type { Drawings } from '../art/beasts.ts'
import { BUILD } from '../build.ts'
import { type GameData, type Guide, guideTo } from '../play/data.ts'
import type { News } from '../play/save.ts'
import type { PlaceFile, WorldFile } from '../seeds/types.ts'
import type { SignedIn } from '../server/app.ts'
import { ApiError, createApi, problemOf } from './api.ts'
import { createAtlas, get } from './atlas.ts'
import { Surface } from './canvas.ts'
import type { Context } from './context.ts'
import { button, el } from './dom.ts'
import { Game } from './game.ts'
import { Log } from './log.ts'
import { coins } from './panels.ts'
import { drawPoster } from './photo.ts'
import { profile, whoIs } from './profile.ts'
import { isCalm, onSettings, settings } from './settings.ts'
import { Sheet } from './sheet.ts'
import { Shots } from './shots.ts'
import { play as sound, wake } from './sound.ts'
import { begin } from './start.ts'
import { holdStill } from './touch.ts'

const find = <T extends HTMLElement>(selector: string) => document.querySelector(selector) as T

/** Text size and movement, for the styles to follow */
function dress() {
  document.documentElement.dataset.text = settings.text
  document.documentElement.classList.toggle('calm', isCalm())
}
dress()
onSettings(dress)
holdStill()
// Anyone with a keyboard sees which keys do what
window.addEventListener('keydown', () => document.body.classList.add('typed'), { once: true })
void run()

function guideFrom(world: WorldFile, files: PlaceFile[]): Guide {
  const places: GameData['places'] = {}
  files.forEach((file, i) => {
    if (file.open)
      places[i ? 'KE' : 'GB'] = { maps: file.maps, animals: file.animals, plants: file.plants }
  })
  return guideTo({ world, places })
}

async function run() {
  // In Life's frame, people play as themselves. Anywhere else it's a game of its own
  const life = isFramed() ? connectToLife(__LIFE_ORIGIN__) : undefined
  const api = createApi(life)
  const view = find('#view')
  view.tabIndex = 0
  const sheet = new Sheet()
  const title = find('#title')
  const status = find('[role=status]')
  const say = (text: string) => {
    status.textContent = text
  }

  // Everything loads while they read the title
  const loading = Promise.all([
    get<WorldFile>('world'),
    get<Drawings>('drawings'),
    get<PlaceFile>('GB'),
    get<PlaceFile>('KE'),
  ])

  void loading.then(([world, drawings, ...files]) =>
    drawPoster(find<HTMLCanvasElement>('#poster'), guideFrom(world, files), drawings),
  )

  if (!life && profile.name) find('#title p').textContent = `Welcome back, ${profile.name}.`

  const problem = el('p', { className: 'problem' })
  const play = button('Play', () => void start(), 'main')
  title.append(problem, play)

  /** They pressed Play: sign in, and make a character if it's their first time. */
  async function start() {
    play.disabled = true
    problem.textContent = ''
    wake()
    play.textContent = life ? 'Signing in with Life…' : 'Loading…'
    try {
      const [[world, drawings, ...places], signedIn] = await Promise.all([loading, api.signIn()])
      title.hidden = true
      open(world, drawings, places, signedIn)
    } catch (error) {
      const denied = !(error instanceof ApiError) && (error as { code?: string }).code
      problem.textContent = denied
        ? 'Far Afield needs you to sign in with Life, so it can save your game.'
        : problemOf(error)
      play.textContent = 'Play'
      play.disabled = false
    }
  }

  async function open(world: WorldFile, drawings: Drawings, files: PlaceFile[], first: SignedIn) {
    const guide = guideFrom(world, files)
    const surface = new Surface(find<HTMLCanvasElement>('#view canvas'))
    let ahead = first.now - Date.now()

    const messages = find('#messages')
    const log = new Log()
    const tell = (text: string, kind = '') => {
      const line = el('p', { textContent: text, className: kind })
      messages.append(line)
      for (const old of [...messages.querySelectorAll(':scope > p')].slice(0, -4)) old.remove()
      setTimeout(() => line.remove(), kind ? 7500 : 4600)
      say(text)
    }
    const announce = ({ kind, id, pay }: News) => {
      const job = world.jobs.find((each) => each.id === id)
      const achievement = world.achievements.find((each) => each.id === id)
      const words = {
        job: `Job done: ${job?.text}. ${coins(pay)}`,
        achievement: `Achievement: ${achievement?.name}`,
        quest: `Quest finished: ${id}. ${coins(pay)}`,
        step: `Next: ${id}`,
        tenth: `${id} species photographed. ${coins(pay)}`,
      }[kind]
      tell(words, 'good')
      log.add(words, 'good')
      if (kind !== 'step') sound('good')
    }

    /** This page is older than the server, so say so until they load it again. */
    let offered = false
    const offerNew = () => {
      if (offered) return
      offered = true
      const words = 'There’s a new version of the game.'
      messages.prepend(
        el(
          'div',
          { className: 'newer' },
          el('p', { textContent: words }),
          button('Reload', () => location.reload(), 'main'),
        ),
      )
      say(words)
    }

    let game: Game | undefined
    const shared = {
      life,
      api,
      who: whoIs(first.player.displayName),
      guide,
      drawings,
      outlines: [world, ...files].map(({ outline }) => outline),
      now: () => Date.now() + ahead,
      say,
      tell,
      log,
    }
    const context = shared as unknown as Context
    const shots = new Shots(context)
    context.shots = shots
    api.carry(shots)
    context.act = async (name, body, quiet = []) => {
      try {
        const answer = await api.act(name, body)
        context.me = shots.on(answer.me)
        ahead = answer.now - Date.now()
        if (answer.build !== BUILD) offerNew()
        for (const each of answer.news ?? []) announce(each)
        if (answer.missed) tell('The last photo couldn’t be saved.')
        game?.refresh()
        if (answer.refused) throw new ApiError(answer.refused)
        return answer as never
      } catch (error) {
        const code = error instanceof ApiError ? error.code : ''
        if (!quiet.includes(code)) tell(problemOf(error))
        return
      }
    }

    const showAtlas = createAtlas({
      life,
      world,
      surface,
      say,
      been: () => context.me,
      close: () => game?.resume(),
    })

    if (first.me) context.me = first.me
    else {
      const begun = await begin(context, sheet)
      context.me = begun.me
      ahead = begun.now - Date.now()
    }
    game = new Game(context, surface, view, sheet, () => {
      game?.pause()
      showAtlas()
    })
  }
}
