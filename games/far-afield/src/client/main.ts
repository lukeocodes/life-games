import { connectToLife, isFramed } from '@life-games/life/frame'
import type { Drawings } from '../art/beasts.ts'
import { type GameData, type Guide, guideTo } from '../play/data.ts'
import type { News } from '../play/save.ts'
import type { PlaceFile, WorldFile } from '../seeds/types.ts'
import type { Acted } from '../server/app.ts'
import { ApiError, createApi, problemOf } from './api.ts'
import { createAtlas, get } from './atlas.ts'
import { Surface } from './canvas.ts'
import type { Context } from './context.ts'
import { button, el } from './dom.ts'
import { Game } from './game.ts'
import { coins } from './panels.ts'
import { drawPoster } from './photo.ts'
import { Sheet } from './sheet.ts'
import { begin } from './start.ts'
import './styles.css'

const find = <T extends HTMLElement>(selector: string) => document.querySelector(selector) as T

if (isFramed()) void run()
else
  document.body.replaceChildren(
    el(
      'main',
      { className: 'elsewhere' },
      el('h1', { textContent: 'Far Afield is played on Life' }),
      el('a', { href: `${__LIFE_ORIGIN__}/games/far-afield`, textContent: 'Play on Life' }),
    ),
  )

function guideFrom(world: WorldFile, files: PlaceFile[]): Guide {
  const places: GameData['places'] = {}
  files.forEach((file, i) => {
    if (file.open) places[i ? 'KE' : 'GB'] = { maps: file.maps, animals: file.animals }
  })
  return guideTo({ world, places })
}

async function run() {
  const life = connectToLife(__LIFE_ORIGIN__)
  const api = createApi(life)
  const view = find('#view')
  view.tabIndex = 0
  const sheet = new Sheet()
  const title = find('#title')
  const status = find('[role=status]')
  const say = (text: string) => {
    status.textContent = text
  }
  const player = find('#player')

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

  const problem = el('p', { className: 'problem' })
  const play = button('Play', () => void start(), 'main')
  title.append(problem, play)

  /** They pressed Play: sign in, and make a character if it's their first time. */
  async function start() {
    play.disabled = true
    problem.textContent = ''
    play.textContent = 'Signing in with Life…'
    try {
      const [[world, drawings, ...places], signedIn] = await Promise.all([loading, api.signIn()])
      player.textContent = signedIn.player.displayName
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

  async function open(
    world: WorldFile,
    drawings: Drawings,
    files: PlaceFile[],
    first: { me: Acted['me'] | null; now: number },
  ) {
    const guide = guideFrom(world, files)
    const surface = new Surface(find<HTMLCanvasElement>('#view canvas'))
    let ahead = first.now - Date.now()

    const messages = find('#messages')
    const tell = (text: string, kind = '') => {
      const line = el('p', { textContent: text, className: kind })
      messages.append(line)
      while (messages.children.length > 4) messages.firstElementChild?.remove()
      setTimeout(() => line.remove(), kind ? 6500 : 4200)
      say(text)
    }
    const announce = ({ kind, id, pay }: News) => {
      const job = world.jobs.find((each) => each.id === id)
      const achievement = world.achievements.find((each) => each.id === id)
      tell(
        {
          job: `Job done: ${job?.text}. ${coins(pay)}`,
          achievement: `Achievement: ${achievement?.name}`,
          steps: `First steps done. ${coins(pay)} to spend`,
          tenth: `${id} species photographed. ${coins(pay)}`,
        }[kind],
        'good',
      )
    }

    let game: Game | undefined
    const shared = {
      life,
      api,
      guide,
      drawings,
      now: () => Date.now() + ahead,
      say,
      tell,
    }
    const context = shared as unknown as Context
    context.act = async (name, body, quiet = []) => {
      try {
        const answer = await api.call<Acted>(name, body)
        context.me = answer.me
        ahead = answer.now - Date.now()
        for (const each of answer.news ?? []) announce(each)
        game?.refresh()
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
      been: () => context.me && { place: context.me.place, maps: context.me.maps },
      close: () => game?.resume(),
    })

    if (first.me) context.me = first.me
    else {
      const begun = await begin(context, sheet)
      context.me = begun.me
      ahead = begun.now - Date.now()
    }
    find('#purse').hidden = false
    game = new Game(context, surface, view, sheet, () => {
      game?.pause()
      showAtlas()
    })
  }
}
