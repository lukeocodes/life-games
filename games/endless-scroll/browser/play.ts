/**
 * Plays the whole game in a real browser, inside pretend Life: signs in, shops, wins all
 * eight fights, saves the score and shares it. It builds the game first and runs that build.
 *
 * The page's clock is ours, so ten minutes of play take about one. The player here knows only
 * what a real one would: what the game says aloud, and the run it saves in the browser.
 */
import assert from 'node:assert/strict'
import { execSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { pretendLife } from '@life-games/dev/pretend-life'
import { chromium } from 'playwright'
import { MAPS, type MapId, route, type Thing, thingAt } from '../src/client/maps.ts'
import type { Place, Ticket } from '../src/client/play.ts'
import { BOOSTS, FIGHTS } from '../src/game/data.ts'
import { type Action, intentOf, known, newRun, type Run, replay, stats } from '../src/game/rules.ts'
import { serveOutput } from './serve.ts'

const LIFE = 'http://localhost:4411'
const GAME = 'http://localhost:5191'
const settings = {
  LIFE_ORIGIN: LIFE,
  LIFE_API: LIFE,
  LIFE_CLIENT_ID: 'endless-scroll',
  LIFE_CLIENT_SECRET: 'pretend-secret',
  SESSION_SECRET: 'only-for-this-test-only-for-this-test',
}
Object.assign(process.env, settings)
const root = `${import.meta.dirname}/..`
const pictures = `${root}/test-results`
mkdirSync(pictures, { recursive: true })
execSync('pnpm build', { cwd: root, stdio: 'inherit' })

const pretend = pretendLife({
  slug: 'endless-scroll',
  name: 'Dot and the Endless Scroll',
  url: GAME,
  clientId: settings.LIFE_CLIENT_ID,
  clientSecret: settings.LIFE_CLIENT_SECRET,
})
const servers = [await pretend.listen(4411), await serveOutput(5191)]
const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1100, height: 900 } })
const problems: string[] = []
page.on('console', (message) => {
  if (message.type() === 'error') problems.push(message.text())
})
page.on('pageerror', (error) => problems.push(String(error)))
const frame = page.frameLocator('iframe')

const step = async (name: string, run: () => Promise<void>) => {
  await run()
  console.log(`✓ ${name}`)
}

let played = 0
/** Let the game run, and count it as time a player spent. */
async function pass(seconds: number) {
  played += seconds
  await page.clock.runFor(Math.round(seconds * 1000))
}
/** Life's page holds the keyboard until the player clicks into the game. */
const takeKeyboard = async () => {
  await frame.locator('body').click({ position: { x: 5, y: 5 } })
  await frame.locator('#game').focus()
}
const heard = () => frame.locator('[role=status]').innerText()
const picture = (name: string) => page.screenshot({ path: `${pictures}/${name}.png` })

async function press(key: string, seconds = 0.12) {
  await page.keyboard.down(key)
  await pass(0.05)
  await page.keyboard.up(key)
  await pass(seconds)
}

/** Tap a place on the game's own 256 by 224 screen. */
async function tap(x: number, y: number) {
  const box = await frame.locator('canvas').boundingBox()
  assert(box)
  await page.mouse.click(box.x + (x / 256) * box.width, box.y + (y / 224) * box.height)
  await pass(0.12)
}

async function until(what: string, ready: (text: string) => boolean | Promise<boolean>) {
  for (let i = 0; i < 400; i++) {
    if (await ready(await heard())) return
    await pass(0.1)
    // Our clock is ahead of the network, so give that a moment too.
    if (i > 100) await new Promise((done) => setTimeout(done, 10))
  }
  await picture('stuck')
  throw new Error(`Waited for ${what}, but heard: ${await heard()}`)
}

/** Read what's said, at the pace people read, until these words have gone by. */
async function read(last: string) {
  let before = ''
  for (let i = 0; i < 40; i++) {
    const text = await heard()
    if (text !== before) {
      await pass(0.6 + text.length / 18)
      before = text
      await press('Enter')
      if (text.endsWith(last)) return
    } else await pass(0.1)
  }
  await picture('stuck')
  throw new Error(`Never heard "${last}", only: ${before}`)
}

/** Move down a menu to a choice and take it. */
async function pick(label: string, think = 0.8) {
  await pass(think)
  for (let i = 0; i < 12; i++) {
    if ((await heard()).startsWith(label)) return press('Enter')
    await press('ArrowDown')
  }
  await picture('stuck')
  throw new Error(`No choice called ${label}`)
}

/** The same in a menu two wide. */
async function pickAt(from: number, to: number) {
  if (to % 2 > from % 2) await press('ArrowRight')
  if (to % 2 < from % 2) await press('ArrowLeft')
  if (to - (to % 2) > from - (from % 2)) await press('ArrowDown')
  if (to - (to % 2) < from - (from % 2)) await press('ArrowUp')
  await press('Enter')
}

type Saved = { ticket: Ticket; actions: Action[]; place: Place }
async function saved(): Promise<Saved & { run: Run }> {
  const kept = await frame
    .locator('body')
    .evaluate(() => localStorage.getItem('endless-scroll:run'))
  assert(kept, 'Nothing is saved')
  const { ticket, actions, place } = JSON.parse(kept) as Saved
  return { ticket, actions, place, run: replay(ticket.seed, actions) as Run }
}

const KEYS = { '0,-1': 'ArrowUp', '0,1': 'ArrowDown', '-1,0': 'ArrowLeft', '1,0': 'ArrowRight' }
const keyTo = (from: { x: number; y: number }, to: { x: number; y: number }) =>
  KEYS[`${Math.sign(to.x - from.x)},${Math.sign(to.y - from.y)}` as keyof typeof KEYS]

/** Walk to a thing and face it, or onto it if it's a way out. */
async function walkTo(find: (thing: Thing) => boolean) {
  const { place, run } = await saved()
  const map = MAPS[place.map]
  const thing = map.things.find(find)
  assert(thing, `Nothing like that in ${map.name}`)
  const steps = route(map, run.won, place, thing)
  assert(steps, `No way to ${thing.kind} in ${map.name}`)
  let at = { x: place.x, y: place.y }
  for (const next of steps) {
    await press(keyTo(at, next), 0.2)
    at = next
  }
  if (thing.kind === 'way') return
  const now = (await saved()).place
  assert.deepEqual({ x: now.x, y: now.y }, at, 'Lost the way')
  // Things are wider than the tile they're named for, so face whichever side we're on.
  for (const [by, key] of Object.entries(KEYS)) {
    const [dx = 0, dy = 0] = by.split(',').map(Number)
    if (thingAt(map, run.won, at.x + dx, at.y + dy) === thing) return press(key, 0.1)
  }
}

async function goDown(to: MapId) {
  await walkTo((thing) => thing.kind === 'way' && thing.to === to)
  await until(to, async () => (await saved()).place.map === to)
  await pass(1)
}

/** Someone sensible, who guards when they see a big hit coming. */
function decide(run: Run): Action {
  const { battle, bag, ink, health } = run
  assert(battle)
  const skills = known(run)
  const can = (id: 'fullstop' | 'comma' | 'exclaim', cost: number) =>
    skills.includes(id) && ink >= cost && battle.last !== id
  if (intentOf(battle) === 'heavy') return 'guard'
  if (health < stats(run).health * 0.45) {
    if (bag.tea > 0) return 'use:tea'
    if (can('comma', 5)) return 'skill:comma'
  }
  if (!battle.shielded && can('exclaim', 9)) return 'skill:exclaim'
  if (!battle.shielded && can('fullstop', 4)) return 'skill:fullstop'
  if (battle.enemy === 'algorithm' && battle.last === 'attack') return 'guard'
  return 'attack'
}

const MENU = ['attack', 'skill', 'guard', 'use']
const isMenu = (text: string) => /^(Attack\. Hit|Skill\. |Guard\. |Item\. )/.test(text)

/** Fight whoever we're facing, until one side is done. */
async function win(fight: number) {
  let at = 0
  let shot = false
  while (true) {
    await until('a turn', async (text) => isMenu(text) || !(await saved()).run.battle)
    const { run, actions } = await saved()
    if (!run.battle) return
    if (!shot && run.battle.turn > 0) {
      await picture(`fight-${fight + 1}`)
      shot = true
    }
    // Long enough to read what's coming and decide.
    await pass(1.6)
    const action = decide(run)
    const [verb = '', what = ''] = action.split(':')
    const to = MENU.indexOf(verb)
    await pickAt(at, to)
    at = to
    if (verb === 'skill') await pickAt(0, known(run).indexOf(what as never))
    if (verb === 'use') await press('Enter')
    await until('the turn to count', async () => (await saved()).actions.length > actions.length)
    await until('the round to start', (text) => !isMenu(text))
  }
}

try {
  await page.clock.install()

  await step('asks permission, and explains itself when refused', async () => {
    await page.goto(`${LIFE}/games/endless-scroll`)
    await page.getByRole('button', { name: "Don't allow" }).click()
    await until('why', (text) => text.startsWith('The game needs your permission'))
    await takeKeyboard()
    await read('scores.')
    await pick('Try again')
    await page.getByRole('button', { name: 'Allow', exact: true }).click()
    await until('the menu', (text) => text.startsWith('New game'))
    await takeKeyboard()
    await picture('title')
  })

  await step('starts, and buys gear with the starting gold', async () => {
    played = 0
    await pick('New game')
    await until('the story', (text) => text.startsWith('People in'))
    await pass(1)
    await picture('story')
    await read('very round.')
    await until('the town', (text) => text.startsWith('Arrows'))
    await read('a pencil.')
    await picture('town')
    await walkTo((thing) => thing.kind === 'folk' && thing.id === 'groups')
    await press('Enter')
    await read('Nobody can.')
    await walkTo((thing) => thing.kind === 'shop')
    await press('Enter')
    await read('good things.')
    await picture('shop')
    // By tap this time. The first only picks it out, and says so.
    await pass(3)
    await tap(120, 55)
    await until('a hint', (text) => text.endsWith('Tap again to buy.'))
    assert.deepEqual((await saved()).run.gear, {})
    await tap(120, 55)
    await pick('Paperback', 2)
    await pick('Leave', 1)
    await read('Mind how you go.')
    const { run } = await saved()
    assert.deepEqual(run.gear, { pen: 'biro', cover: 'paperback' })
    assert.equal(run.gold, newRun('').gold - 80)
  })

  await step('goes down, and wins every fight', async () => {
    await walkTo((thing) => thing.kind === 'folk' && thing.id === 'notifications')
    await press('Enter')
    await read('Mix it up.')
    await goDown('home')
    for (let fight = 0; fight < FIGHTS.length; ) {
      const { place, run } = await saved()
      const map = MAPS[place.map]
      const here = map.things.find((thing) => thing.kind === 'enemy' && thing.fight === fight)
      if (!here) {
        const chest = map.things.find((thing) => thing.kind === 'chest')
        if (chest?.kind === 'chest' && !run.opened.includes(chest.id)) {
          await walkTo((thing) => thing === chest)
          await press('Enter')
          await read('.')
        }
        if (map.things.some((thing) => thing.kind === 'fire')) {
          await walkTo((thing) => thing.kind === 'fire')
          await picture('late')
          await press('Enter')
          await read('for a while.')
          await pick('Rest')
          await until('rest', (text) => text.startsWith('Health and ink'))
          await read('full.')
        }
        const on = map.things.find((thing) => thing.kind === 'way' && thing.on)
        assert(on?.kind === 'way')
        await goDown(on.to)
        await picture(on.to)
        continue
      }
      // On its head, which is over the tile behind it
      if (fight === 0) {
        await tap(144, 98)
        await until('the first fight', async () => (await saved()).run.battle !== null)
      } else await walkTo((thing) => thing === here)
      if (fight === FIGHTS.length - 1) {
        await read('expects everything.')
        await pick('Switch it off')
      }
      await win(fight)
      const after = (await saved()).run
      if (after.finished) break
      if (after.won === fight) {
        await until('waking up', (text) => text.startsWith('You come round'))
        await read('out too.')
        continue
      }
      assert(after.growing, 'A win brings a level')
      await until('the level', (text) => text.startsWith(BOOSTS.attack.name))
      await pass(3)
      await picture(`level-${after.level}`)
      if (fight === 2)
        await step('keeps the run through a reload', async () => {
          await page.reload()
          await until('the menu', (text) => text.startsWith('Continue'))
          await takeKeyboard()
          await pick('Continue')
          await until('the level', (text) => text.startsWith(BOOSTS.attack.name))
        })
      await pick(BOOSTS[fight % 2 ? 'defence' : 'attack'].name)
      await until('the boost', async () => !(await saved()).run.growing)
      await pass(1)
      fight++
      assert.equal(after.level, fight + 1)
    }
  })

  await step('ends, and saves a score the server worked out', async () => {
    const { run } = await saved()
    await until('the ending', (text) => text.startsWith('Down in the dark'))
    await read('very quiet.')
    await until('the square', (text) => text.startsWith('Then'))
    await picture('ending')
    await read('to somebody.')
    await until('the score', (text) => text.startsWith('Share on Life'))
    await picture('score')
    const minutes = played / 60
    console.log(`  ${minutes.toFixed(1)} minutes, ${run.turns} turns, fainted ${run.faints} times`)
  })

  await step('shares it through Life’s own dialog, and is on the leaderboard', async () => {
    await press('Enter')
    await page.getByRole('button', { name: 'Post' }).click()
    await takeKeyboard()
    await until('the menu', (text) => text.startsWith('Leaderboard'))
    await press('Enter')
    await pass(0.5)
    await until('the leaderboard', (text) => text.startsWith('Close'))
    await picture('leaderboard')
    await press('Enter')
    await pick('Finish')
    await until('the title', (text) => text.startsWith('New game'))
  })

  assert.deepEqual(problems, [])
} finally {
  await browser.close()
  for (const server of servers) server.close()
}
