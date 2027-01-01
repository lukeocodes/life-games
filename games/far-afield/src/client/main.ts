// First, so that anything with styles of its own comes after them
import '@fontsource-variable/national-park'
import './styles.css'
import type { Drawings } from '../art/beasts.ts'
import { BUILD } from '../build.ts'
import { type GameData, type Guide, guideTo } from '../play/data.ts'
import type { News } from '../play/save.ts'
import type { PlaceFile, WorldFile } from '../seeds/types.ts'
import type { SignedIn } from '../server/app.ts'
import { ApiError, createApi, problemOf } from './api.ts'
import { createAtlas } from './atlas.ts'
import { Surface } from './canvas.ts'
import type { Context } from './context.ts'
import { button, el } from './dom.ts'
import { Game } from './game.ts'
import { getFile, loadingBar, meter } from './loading.ts'
import { Log } from './log.ts'
import { coins } from './panels.ts'
import { drawPoster } from './photo.ts'
import { profile, whoIs } from './profile.ts'
import { providerHere } from './providers/here.ts'
import { reloadInto, returning, type Standing } from './return.ts'
import { isCalm, onSettings, settings } from './settings.ts'
import { Sheet } from './sheet.ts'
import { Shots } from './shots.ts'
import { play as sound, wake, wakeWhenPressed } from './sound.ts'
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
  const provider = providerHere()
  const api = createApi(provider)
  const view = find('#view')
  view.tabIndex = 0
  const sheet = new Sheet()
  const title = find('#title')
  const status = find('[role=status]')
  const say = (text: string) => {
    status.textContent = text
  }

  // Empty if someone else says who they are, such as Life
  if (profile.name && provider.id === 'direct')
    find('#title > p').textContent = `Welcome back, ${profile.name}.`

  const problem = el('p', { className: 'problem' })
  const play = button('Play', () => void start(), 'main')
  const again = button('Try again', () => void load(), 'main')
  title.append(problem)
  const bar = find('#loading')
  const loading = loadingBar(bar)

  type Files = [WorldFile, Drawings, PlaceFile, PlaceFile]
  let files: Files
  // They pressed Reload in the middle of a game, so they go straight back to it
  const back = returning()
  void load()

  /** Get everything the game needs, then offer to play. */
  async function load() {
    problem.textContent = ''
    again.replaceWith(bar)
    const { came, done } = meter(__TO_LOAD__, loading.show)
    try {
      files = await Promise.all([
        getFile<WorldFile>('world', came),
        getFile<Drawings>('drawings', came),
        getFile<PlaceFile>('GB', came),
        getFile<PlaceFile>('KE', came),
      ])
    } catch {
      problem.textContent = 'The game didn’t load. Check your connection, then try again.'
      bar.replaceWith(again)
      return
    }
    done()
    if (back) {
      wakeWhenPressed()
      loading.say('Going back to your game…')
      return void start(false)
    }
    offerPlay()
  }

  function offerPlay() {
    const [world, drawings, ...places] = files
    drawPoster(find<HTMLCanvasElement>('#poster'), guideFrom(world, places), drawings)
    bar.replaceWith(play)
  }

  /** Sign in, and make a character if it's their first time. */
  async function start(pressed = true) {
    play.disabled = true
    problem.textContent = ''
    if (pressed) wake()
    play.textContent = provider.signingIn
    try {
      const signedIn = await api.signIn()
      const [world, drawings, ...places] = files
      title.hidden = true
      open(world, drawings, places, signedIn, back?.standing)
    } catch (error) {
      const denied = !(error instanceof ApiError) && (error as { code?: string }).code
      problem.textContent = (denied && provider.denied) || problemOf(error)
      play.textContent = 'Play'
      play.disabled = false
      // Pressing Play from here still goes back to where they were
      if (!pressed) offerPlay()
    }
  }

  async function open(
    world: WorldFile,
    drawings: Drawings,
    files: PlaceFile[],
    first: SignedIn,
    standing?: Standing,
  ) {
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
      const reload = button('Reload', () => void renew(), 'main')
      const renew = async () => {
        reload.disabled = true
        // Photos that haven't been sent would be lost, but don't wait for them for ever
        await Promise.race([shots.send(), new Promise((done) => setTimeout(done, 4000))])
        reloadInto(game?.standing())
      }
      messages.prepend(el('div', { className: 'newer' }, el('p', { textContent: words }), reload))
      say(words)
    }

    let game: Game | undefined
    const shared = {
      provider,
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
      provider,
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
    const atlas = () => {
      game?.pause()
      showAtlas()
    }
    game = new Game(context, surface, view, sheet, atlas, standing)
  }
}
