/** The whole evening in order: title, story, town, dungeon, ending, score. */

import { PURPLE, RED } from '@life-games/art/rpg'
import { FrameError, type LifeFrame } from '@life-games/life/frame'
import type { Leaderboard, Player } from '@life-games/life/server'
import { tally } from '../game/rules.ts'
import type { Finished } from '../server/app.ts'
import type { Api } from './api.ts'
import { wrap } from './font.ts'
import { MAPS } from './maps.ts'
import { Play } from './play.ts'
import { HEIGHT, HUE, WIDTH } from './screen.ts'
import {
  bigDot,
  dawn,
  folk,
  house,
  lookOf,
  smallDot,
  thingSprite,
  tree,
  wordmark,
} from './sprites.ts'
import type { Layer, Stage } from './stage.ts'
import { World } from './world.ts'

const PLAIN = { pen: 'pencil', cover: undefined, charm: false } as const

const WHY: Record<string, string> = {
  access_denied:
    'The game needs your permission. It uses your Life name for the leaderboard, and saves your scores.',
  login_required: 'Sign in to Life to play, then come back to this page.',
}

/** The hills outside town, with Dot on the way up. */
function titleLayer(stage: Stage, words: () => string | undefined): Layer {
  return {
    draw: (screen) => {
      screen.theme = 'light'
      screen.draw(dawn(), 0, 0)
      screen.draw(house(PURPLE), 6, 118)
      screen.draw(house(RED), 190, 112)
      screen.draw(tree(1), 72, 122)
      screen.draw(tree(4), 160, 118)
      const word = wordmark(30, '#0a0a0a')
      screen.draw(word, 18, 14)
      screen.text('Dot and the', 20, 54)
      screen.text('Endless Scroll', 20, 66, { size: 2, bold: true })
      const step = Math.floor(stage.time / 10) % 4
      screen.draw(smallDot('right', stage.calm ? 0 : step, false), 100, 176)
      screen.draw(folk('dog', Math.floor(stage.time / 24)), 76, 173)
      const say = words()
      if (say) {
        const lines = wrap(say, 200)
        screen.card(18, 150, 220, 16 + lines.length * 12)
        screen.lines(lines, 28, 159)
      }
    },
  }
}

export async function run(stage: Stage, life: LifeFrame, api: Api): Promise<never> {
  let words: string | undefined = 'Asking Life who you are'
  const title = titleLayer(stage, () => words)
  stage.show(title)
  stage.sound.music('town')

  let you: Player | undefined
  while (!you) {
    try {
      you = await api.signIn()
    } catch (error) {
      words = undefined
      const code = error instanceof FrameError ? error.code : ''
      await stage.say(WHY[code] ?? 'We can\u2019t reach Life just now. Try again in a moment.')
      await stage.choose([{ label: 'Try again' }], { x: 78, y: 170, w: 100 }, false)
      words = 'Asking Life who you are'
    }
  }
  words = undefined

  while (true) {
    stage.show(title)
    stage.sound.music('town')
    const play = await menu(stage, api, you)
    await adventure(stage, play)
    await ending(stage, life, api, play)
  }
}

async function menu(stage: Stage, api: Api, you: Player): Promise<Play> {
  let start = 0
  while (true) {
    const saved = Play.load(you.id)
    const ongoing = saved && !saved.run.finished ? saved : undefined
    const choices = [
      ...(ongoing
        ? [{ id: 'continue', label: 'Continue', note: `Level ${ongoing.run.level}` }]
        : []),
      { id: 'new', label: 'New game' },
      { id: 'scores', label: 'Leaderboard' },
      { id: 'sound', label: stage.sound.on ? 'Sound on' : 'Sound off' },
    ]
    const picked =
      choices[(await stage.choose(choices, { x: 128, y: 152, w: 118, start }, false)) ?? 0]
    if (picked?.id === 'continue' && ongoing) return ongoing
    if (picked?.id === 'sound') {
      stage.sound.toggle()
      start = choices.length - 1
    }
    if (picked?.id === 'scores') await showLeaderboard(stage, api, you)
    if (picked?.id === 'new') {
      try {
        const ticket = await api.begin()
        Play.forget()
        return Play.begin(you.id, ticket, {
          map: 'town',
          x: MAPS.town.start.x,
          y: MAPS.town.start.y,
        })
      } catch {
        await stage.say('A new game couldn\u2019t start. Check your connection and try again.')
      }
    }
  }
}

/** Until the Algorithm is off. */
async function adventure(stage: Stage, play: Play): Promise<void> {
  if (play.run.finished) return
  const fresh = play.actions.length === 0
  if (fresh) {
    await stage.fade(() => stage.show(storyLayer(stage, 'before')))
    await stage.say(
      'People in Fullstop used to talk to each other. You could hear it from the hill.',
    )
    await stage.say(
      'Then the Endless Scroll opened under the rocks, and one by one they went to have a quick look.',
    )
    await stage.say(
      'Somebody has to go down and switch it off. Somebody small, red and very round.',
    )
  }
  await new Promise<void>((finished) => {
    void stage.fade(() => {
      const world = new World(stage, play, finished)
      stage.show(world)
      if (fresh)
        void world.during(async () => {
          await stage.wait(40)
          await stage.say(
            'Arrows or a tap to walk. Enter, or a tap on someone, to talk. You have 120 gold, and a pencil.',
          )
        })
    })
  })
}

function storyLayer(stage: Stage, when: 'before' | 'after', withDot = true): Layer {
  return {
    draw: (screen) => {
      screen.theme = 'light'
      const calm = when === 'after'
      screen.fill(0, 0, WIDTH, HEIGHT, calm ? '#ffecd1' : '#e0e4ff')
      screen.fill(0, 128, WIDTH, HEIGHT, calm ? '#ffdcae' : '#c7ceff')
      screen.draw(house(PURPLE), 20, 72)
      screen.draw(house(RED), 172, 72)
      const beat = Math.floor(stage.time / 26)
      if (calm) {
        const all = [
          'explore',
          'groups',
          'chat',
          'notifications',
          'seedling',
          'halves',
          'dog',
        ] as const
        all.forEach((id, i) => {
          screen.draw(folk(id, beat + i), 14 + i * 34, 126 + (i % 2) * 8)
        })
        if (withDot) screen.draw(bigDot('cheer', PLAIN, false), 84, 44)
      } else {
        const cave = thingSprite({ kind: 'cave', x: 0, y: 0 }, undefined, false, 0)
        if (cave) screen.draw(cave, 104, 90)
        // The hill's glow, and a queue going in
        screen.fill(120, 128, 16, 2, HUE.blue)
        screen.draw(folk('chat', beat), 96, 118)
        screen.draw(folk('explore', beat + 1), 74, 122)
      }
    },
  }
}

async function ending(stage: Stage, life: LifeFrame, api: Api, play: Play): Promise<void> {
  stage.sound.music('ending')
  await stage.fade(() => stage.show(storyLayer(stage, 'after')))
  await stage.say('Down in the dark, the screens go off one at a time. It is very quiet.')
  await stage.say('Then, up in the square, somebody says hello to somebody.')

  let result: Finished | 'saving' | 'failed' = 'saving'
  let shared = false
  const { lines, score } = tally(play.run)
  const card: Layer = {
    draw: (screen) => {
      screen.dim(0.25)
      screen.draw(bigDot('cheer', lookOf(play.run), false), 84, -10)
      screen.card(28, 66, 200, 98)
      lines.forEach(({ label, points }, i) => {
        screen.text(label, 40, 74 + i * 12, { colour: screen.look.quiet })
        screen.right(points.toLocaleString('en-GB'), 216, 74 + i * 12)
      })
      screen.fill(40, 135, 176, 1, screen.look.edge)
      screen.text('Score', 40, 140, { bold: true })
      screen.right(score.toLocaleString('en-GB'), 216, 140, { bold: true })
      const { saved } = typeof result === 'object' ? result : {}
      const news =
        result === 'saving'
          ? 'Saving your score'
          : result === 'failed'
            ? 'Your score isn\u2019t saved yet.'
            : shared
              ? 'Shared on your profile.'
              : saved?.isBest
                ? saved.previousBest === null
                  ? `Your first score. You are number ${saved.rank}.`
                  : `New best, up from ${saved.previousBest.toLocaleString('en-GB')}. Number ${saved.rank}.`
                : `Your best is still ${saved?.best.toLocaleString('en-GB')}.`
      screen.text(news, 40, 151, { colour: screen.look.quiet })
    },
  }
  // Dot moves up onto the card.
  stage.show(storyLayer(stage, 'after', false))
  stage.push(card)

  const save = async () => {
    result = 'saving'
    try {
      result = await api.finish(play.ticket.note, play.actions)
      // Only now is it safe to lose the run.
      Play.forget()
    } catch {
      result = 'failed'
    }
  }
  await save()

  while (true) {
    const now = result as Finished | 'saving' | 'failed'
    const best = typeof now === 'object' && now.saved.isBest && !shared
    const choices = [
      ...(now === 'failed' ? [{ id: 'save', label: 'Try saving again' }] : []),
      ...(best ? [{ id: 'share', label: 'Share on Life' }] : []),
      { id: 'scores', label: 'Leaderboard' },
      { id: 'title', label: 'Finish' },
    ]
    const picked = choices[(await stage.choose(choices, { x: 76, y: 168, w: 104 }, false)) ?? 0]
    if (picked?.id === 'save') await save()
    if (picked?.id === 'scores') await showLeaderboard(stage, api)
    if (picked?.id === 'title') return
    if (picked?.id === 'share' && typeof now === 'object') {
      try {
        shared = (await life.share(now.saved.id)) === 'posted'
      } catch {
        await stage.say('Sharing didn\u2019t work. Try again.')
      }
    }
  }
}

async function showLeaderboard(stage: Stage, api: Api, _you?: Player): Promise<void> {
  let board: Leaderboard | undefined
  let words: string | undefined = 'Loading'
  const layer: Layer = {
    draw: (screen) => {
      screen.dim(0.4)
      screen.card(28, 16, 200, 150)
      screen.name('Leaderboard', 40, 25, 'red')
      if (words) screen.text(words, 40, 46, { colour: screen.look.quiet })
      const rows = board?.entries ?? []
      const { you } = board ?? {}
      const shown =
        you && !rows.some(({ rank }) => rank === you.rank)
          ? [...rows.slice(0, 7), you]
          : rows.slice(0, 8)
      shown.forEach(({ rank, score, player }, i) => {
        const y = 44 + i * 14
        const mine = player.id === you?.player.id
        if (mine) screen.fill(34, y - 3, 188, 13, screen.look.field)
        screen.right(`${rank}`, 52, y, { colour: screen.look.quiet })
        screen.person(mine ? 'You' : player.displayName, 60, y, 108)
        screen.right(score.toLocaleString('en-GB'), 216, y)
      })
    },
  }
  stage.push(layer)
  try {
    board = await api.leaderboard()
    words = board.entries.length ? undefined : 'No scores yet. Yours can be first.'
  } catch {
    words = 'The leaderboard can\u2019t be loaded just now.'
  }
  await stage.choose([{ label: 'Close' }], { x: 88, y: 176, w: 80 })
  stage.remove(layer)
}
