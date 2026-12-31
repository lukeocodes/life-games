/**
 * Plays the game in a real browser, inside pretend Life: makes a character, finds an animal,
 * photographs and sells it, buys kit, spots a bird, catches a fish, flies to Kenya and goes to
 * sea. It runs the finished build, with saves kept in memory so that it can skip ahead.
 */
import assert from 'node:assert/strict'
import { execSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { pretendLife } from '@life-games/dev/pretend-life'
import { chromium } from 'playwright'
import { guideTo, landAt, type Where, whereIs } from '../src/play/data.ts'
import type { Save } from '../src/play/save.ts'
import { type SpotKind, spotsOn } from '../src/play/spots.ts'
import { gameData, readSeeds } from '../src/seeds/read.ts'
import { TILE } from '../src/world/land.ts'
import { routeTo } from '../src/world/route.ts'
import { serveOutput } from './serve.ts'

const LIFE = 'http://localhost:4412'
const GAME = 'http://localhost:5192'
const YOU = '3f0c8f3e-5a0b-4c57-9d55-0e6b1f1f6a01'
const settings = {
  LIFE_ORIGIN: LIFE,
  LIFE_API: LIFE,
  LIFE_CLIENT_ID: 'far-afield',
  LIFE_CLIENT_SECRET: 'pretend-secret',
  SESSION_SECRET: 'only-for-this-test-only-for-this-test',
}
Object.assign(process.env, settings)
const root = `${import.meta.dirname}/..`
const pictures = `${root}/test-results`
mkdirSync(pictures, { recursive: true })
if (!process.argv.includes('--built')) execSync('pnpm build', { cwd: root, stdio: 'inherit' })

const pretend = pretendLife({
  slug: 'far-afield',
  name: 'Far Afield',
  url: GAME,
  clientId: settings.LIFE_CLIENT_ID,
  clientSecret: settings.LIFE_CLIENT_SECRET,
})
const { server, store } = await serveOutput(5192)
const servers = [await pretend.listen(4412), server]
const browser = await chromium.launch()
const page = await browser.newPage({
  viewport: { width: 1200, height: 860 },
  deviceScaleFactor: 1,
  reducedMotion: 'reduce',
})
page.setDefaultTimeout(8000)
const problems: string[] = []
const refusals: string[] = []
page.on('console', (message) => {
  // The browser logs every refusal, and being refused is part of the game
  if (message.type() === 'error' && !message.text().includes('Failed to load resource'))
    problems.push(message.text())
})
page.on('response', async (answer) => {
  // Which refusals were met, in case something fails
  if (answer.status() >= 400 && answer.url().startsWith(`${GAME}/api/`))
    refusals.push(`${answer.url().slice(GAME.length)} ${await answer.text().catch(() => '')}`)
})
page.on('pageerror', (error) => problems.push(String(error)))
const game = page.frameLocator('iframe')
const view = game.locator('#view')
const sheet = game.locator('.sheet')
const place = game.locator('.where h2')
const picture = (name: string) => page.screenshot({ path: `${pictures}/${name}.png` })
const press = (name: string | RegExp) => game.getByRole('button', { name }).first().click()
const step = async (name: string, run: () => Promise<void>) => {
  await run()
  console.log(`✓ ${name}`)
}

const guide = guideTo(gameData(readSeeds()))
const mapOf = (id: string) => {
  const where = whereIs(guide, id) as Where
  const land = landAt(guide, where)
  return { where, land, spots: spotsOn(where, land) }
}

/** Where they are, from the map in the corner */
async function standing(size: number) {
  const style = (await game.locator('.marker').getAttribute('style')) ?? ''
  const [x = 0, y = 0] = [/left: ([\d.]+)/, /top: ([\d.]+)/].map((part) =>
    Number(style.match(part)?.[1]),
  )
  return { x: (x / 100) * size * TILE, y: (y / 100) * size * TILE }
}

/** Walk to a point by tapping the ground, as someone playing would. */
async function walkTo(id: string, to: { x: number; y: number }, close = 40) {
  const { land } = mapOf(id)
  const long = land.size * TILE
  for (let tries = 0; tries < 60; tries++) {
    const me = await standing(land.size)
    if (Math.hypot(me.x - to.x, me.y - to.y) < close) return
    const box = await view.boundingBox()
    assert(box)
    const wide = Math.min(
      1080,
      Math.max(560, box.width * 0.86),
      long,
      (long * box.width) / box.height,
    )
    const zoom = box.width / wide
    const tall = box.height / zoom
    const keep = (middle: number, seen: number) =>
      Math.max(0, Math.min(long - seen, middle - seen / 2))
    const [left, top] = [keep(me.x, wide), keep(me.y - 30, tall)]
    const next = routeTo(land, me, to).find(({ x, y }) => Math.hypot(x - me.x, y - me.y) > 20) ?? to
    const far = Math.hypot(next.x - me.x, next.y - me.y)
    const share = Math.min(1, 230 / far)
    const [x, y] = [me.x + (next.x - me.x) * share, me.y + (next.y - me.y) * share]
    await view.click({ position: { x: (x - left) * zoom, y: (y - top) * zoom }, force: true })
    await page.waitForTimeout(Math.max(120, (far * share * 1000) / 165))
  }
  throw new Error(`Couldn't walk to ${JSON.stringify(to)} on ${id}`)
}

async function open() {
  await page.goto(`${LIFE}/games/far-afield`)
  await press('Play')
}
/** Change the save, then load the game again. */
async function skip(change: (save: Save) => void) {
  const kept = await store.load(YOU)
  assert(kept)
  change(kept.save)
  await store.keep(YOU, kept.save, kept.version)
  await open()
  await place.waitFor()
}
const saved = async () => (await store.load(YOU))?.save as Save

/** Stand beside a kind of spot that has something in it. */
async function standBy(id: string, kind: SpotKind, busy: number[] | undefined, away = 90) {
  const { land, spots } = mapOf(id)
  for (const spot of spots.filter(
    (each) => each.kind === kind && (!busy || busy.includes(each.i)),
  )) {
    for (let angle = 0; angle < 6.3; angle += 0.4) {
      const [x, y] = [spot.x + Math.cos(angle) * away, spot.y + Math.sin(angle) * away]
      const tile = Math.floor(y / TILE) * land.size + Math.floor(x / TILE)
      if (land.solid[tile]) continue
      await skip((save) => {
        save.place = id
        save.spot = [Math.round(x), Math.round(y), 1]
      })
      return spot
    }
  }
  throw new Error(`No ${kind} to stand by on ${id}`)
}

try {
  await step('starts with a title, and signs in with Life', async () => {
    await page.goto(`${LIFE}/games/far-afield`)
    await game.getByRole('button', { name: 'Play' }).waitFor()
    await page.waitForTimeout(700)
    await picture('1-title')
    await press('Play')
    await page.locator('#consent button[value=yes]').click()
    await sheet.getByText('Welcome to Far Afield').waitFor()
  })

  await step('makes a character and picks a town', async () => {
    await press('Make your character')
    await sheet.getByRole('radio', { name: 'Curly' }).check({ force: true })
    await sheet.getByRole('radio', { name: 'Purple' }).first().check({ force: true })
    await picture('2-character')
    await press('Choose where to start')
    await picture('3-towns')
    await press('Start in London')
    await place.getByText('London').waitFor()
    await page.setViewportSize({ width: 390, height: 780 })
    await page.waitForTimeout(400)
    await picture('4-town-phone')
    await page.setViewportSize({ width: 1200, height: 860 })
    assert.equal((await saved()).looks.hair, 'curly')
    await page.waitForTimeout(500)
    await picture('4-town')
  })

  await step('looks round the shops', async () => {
    const { land } = mapOf('GB-ENG-T1')
    for (const id of ['camera', 'home', 'airport', 'station', 'harbour', 'passport']) {
      const door = land.doors?.find((each) => each.id === id)
      assert(door)
      await skip((save) => (save.spot = [Math.round(door.x), Math.round(door.y + 12), 1]))
      await game.locator('.prompt').click()
      await sheet.locator('h2').waitFor()
      await picture(`5-${id}`)
      await sheet.getByRole('button', { name: 'Close' }).click()
    }
  })

  await step('walks out of town and into the country', async () => {
    const { land } = mapOf('GB-ENG-T1')
    await skip((save) => (save.spot = [400, 27 * TILE + 16, 1]))
    await walkTo('GB-ENG-T1', { x: 20, y: 27 * TILE + 16 }, 30).catch(() => {})
    await page.keyboard.down('ArrowLeft')
    await place.getByText('The Weald').waitFor()
    await page.keyboard.up('ArrowLeft')
    assert(land)
    await page.waitForTimeout(600)
    await picture('6-country')
  })

  await step('finds an animal and photographs it', async () => {
    const [spot] = mapOf('GB-ENG-07').spots
    assert(spot)
    await walkTo('GB-ENG-07', { x: spot.x - 90, y: spot.y + 10 }, 60)
    await game.getByRole('button', { name: 'Raise your camera' }).waitFor()
    await page.waitForTimeout(600)
    await picture('7-found')
    await view.press('c')
    await page.waitForTimeout(500)
    await picture('8-camera')
    await game.getByRole('button', { name: 'Take the photo' }).click()
    await game.locator('.shown strong').waitFor()
    await page.waitForTimeout(400)
    await picture('9-photo')
    assert.equal(Object.keys((await saved()).best).length, 1)
    await view.press('Escape')
  })

  await step('sells it at the picture desk', async () => {
    const { land } = mapOf('GB-ENG-07')
    await skip((save) => (save.spot = [land.start.x + 40, land.start.y + 10, 1]))
    await press('Go into London')
    await place.getByText('London').waitFor()
    const door = mapOf('GB-ENG-T1').land.doors?.find(({ id }) => id === 'picture')
    assert(door)
    await skip((save) => (save.spot = [Math.round(door.x), Math.round(door.y + 12), 1]))
    await press('Go into the picture desk')
    await picture('10-desk')
    await sheet.getByRole('button', { name: /^Sell for/ }).click()
    await sheet.getByText('Nothing to sell yet').waitFor()
    assert((await saved()).coins >= 200, 'Finishing the first steps pays')
  })

  await step('buys binoculars and a rod', async () => {
    const door = mapOf('GB-ENG-T1').land.doors?.find(({ id }) => id === 'outdoor')
    assert(door)
    await skip((save) => {
      save.coins = 5000
      save.spot = [Math.round(door.x), Math.round(door.y + 12), 1]
    })
    await press('Go into the outdoor shop')
    for (const name of ['Binoculars', 'First rod', 'Better lures'])
      await sheet.locator('li', { hasText: name }).getByRole('button', { name: /^Buy/ }).click()
    await sheet.locator('li', { hasText: 'First rod' }).getByText('Yours').waitFor()
    await picture('11-shop')
  })

  await step('spots a bird through binoculars, then photographs it', async () => {
    let song: Awaited<ReturnType<typeof standBy>> | undefined
    await skip((save) => {
      save.kit.push('long-lens')
      save.lens = 'long-lens'
      save.waited += (((34 - ((Date.now() / 60_000) % 24)) % 24) + 24) % 24
    })
    const { spots } = mapOf('GB-ENG-07')
    for (const each of spots.filter(({ kind }) => kind === 'song')) {
      song = await standBy('GB-ENG-07', 'song', [each.i], 150)
      await page.waitForTimeout(500)
      if (await game.locator('.prompt', { hasText: 'Look for the bird' }).isVisible()) break
      song = undefined
    }
    assert(song, 'No birds sang')
    await picture('12-song')
    await press('Look for the bird')
    await page.waitForTimeout(300)
    await picture('13-binoculars')
    // It starts 130 to one side
    const me = (await saved()).spot
    const side = song.x > me[0] ? 'ArrowRight' : 'ArrowLeft'
    await page.keyboard.down(side)
    await page.waitForTimeout(640)
    await page.keyboard.up(side)
    await page.keyboard.down('ArrowUp')
    await page.waitForTimeout(330)
    await page.keyboard.up('ArrowUp')
    await game.locator('.found', { hasText: 'Switch to your camera' }).waitFor({ timeout: 6000 })
    await picture('14-bird')
    await game.locator('.finder').getByRole('button', { name: 'Camera' }).click()
    await page.waitForTimeout(400)
    await picture('15-long-lens')
    await game.getByRole('button', { name: 'Take the photo' }).click()
    await game.locator('.shown strong').waitFor()
    await view.press('Escape')
  })

  await step('catches a fish', async () => {
    await standBy('GB-ENG-07', 'river', undefined, 110)
    // Nobody can cast in the same second as taking a photo
    await page.waitForTimeout(900)
    let caught = false
    for (let tries = 0; tries < 6 && !caught; tries++) {
      await press('Fish here')
      await game.locator('.easy input').check()
      if (!tries) {
        await page.waitForTimeout(300)
        await picture('16-fishing')
      }
      await game.locator('.fishing').waitFor({ state: 'detached', timeout: 40_000 })
      caught = await game.locator('.shown strong').isVisible()
      await page.waitForTimeout(2600)
    }
    assert(caught, 'Nothing was caught')
    await picture('17-catch')
  })

  await step('flies to Kenya, after dark', async () => {
    const door = mapOf('GB-ENG-T1').land.doors?.find(({ id }) => id === 'airport')
    assert(door)
    await skip((save) => {
      save.place = 'GB-ENG-T1'
      save.kit.push('passport')
      save.spot = [Math.round(door.x), Math.round(door.y + 12), 1]
    })
    await press('Go into the airport')
    await sheet.locator('li', { hasText: 'Nairobi' }).getByRole('button').click()
    await place.getByText('Nairobi').waitFor()
    await press('Wait')
    await press('Until dusk')
    await page.waitForTimeout(300)
    await press('Wait')
    await press('3 hours')
    await page.waitForTimeout(500)
    await picture('18-nairobi-night')
  })

  await step('goes to sea', async () => {
    const door = mapOf('KE-T2').land.doors?.find(({ id }) => id === 'harbour')
    assert(door)
    await skip((save) => {
      save.place = 'KE-T2'
      save.waited += 15
      save.spot = [Math.round(door.x), Math.round(door.y + 12), 1]
    })
    await press('Go to the harbour')
    await picture('19-harbour')
    await sheet.locator('li', { hasText: 'Mombasa Reefs' }).getByRole('button').click()
    await place.getByText('Mombasa Reefs').waitFor()
    await page.waitForTimeout(500)
    await picture('20-sea')
    await press('Back to port')
    await place.getByText('Mombasa', { exact: true }).waitFor()
  })

  await step('opens everything in the menu', async () => {
    for (const [name, wait] of [
      ['Album', '.photo'],
      ['Field guide', '.guide li'],
      ['Bag', '.shop li'],
      ['Jobs', '.jobs li'],
      ['Achievements', '.tag'],
      ['Leaderboard', '.board li'],
      ['How to play', 'h3'],
      ['Settings', 'h3'],
    ] as const) {
      await game.locator('.hud').getByRole('button', { name: 'Menu' }).click()
      await sheet.locator('.menu').getByRole('button', { name }).click()
      await sheet.locator(wait).first().waitFor()
      await page.waitForTimeout(500)
      await picture(`21-${name.toLowerCase().replaceAll(' ', '-')}`)
      await sheet.getByRole('button', { name: 'Close' }).click()
    }
  })

  await step('looks at the world, where only the UK and Kenya open', async () => {
    const panel = game.locator('#panel')
    await press('Menu')
    await press('World map')
    assert.equal(await panel.locator('.places li').count(), 249)
    await picture('22-world')
    await panel.getByRole('searchbox').fill('fra')
    await panel.getByRole('button', { name: 'France' }).click()
    await panel.getByText('Not open yet').waitFor()
    await panel.getByRole('button', { name: 'See its outline' }).click()
    await panel.getByText(/isn.t open yet/).waitFor()
    const file = await page.request.get(`${GAME}/seeds/FR.json`)
    assert.deepEqual(Object.keys(await file.json()), ['open', 'outline'])
    await panel.getByRole('button', { name: 'Globe' }).click()
    await panel.getByRole('searchbox').fill('kenya')
    await panel.locator('.places button', { hasText: 'Kenya' }).click()
    await panel.getByRole('button', { name: 'Open Kenya' }).click()
    await panel.locator('[data-map]').first().waitFor()
    assert.equal(await panel.locator('[data-map]').count(), 19)
    await picture('23-kenya')
    await panel.getByRole('button', { name: 'Globe' }).click()
    await panel.getByRole('button', { name: 'Back to the game' }).click()
    await place.getByText('Mombasa', { exact: true }).waitFor()
  })

  await step('fits a phone', async () => {
    await page.setViewportSize({ width: 390, height: 780 })
    await standBy('KE-15', 'open', undefined, 170)
    await page.waitForTimeout(700)
    await picture('24-phone')
    await press('Camera')
    await page.waitForTimeout(400)
    await picture('25-phone-camera')
    await press('Lower')
    await press('Menu')
    await picture('26-phone-menu')
    const wide = await game.locator('html').evaluate((html) => html.scrollWidth - innerWidth)
    assert(wide <= 0, `The page is ${wide}px too wide`)
  })

  await step('sends people to Life when it’s opened anywhere else', async () => {
    await page.goto(GAME)
    await page.getByRole('link', { name: 'Play on Life' }).waitFor()
  })

  assert.deepEqual(problems, [])
} catch (error) {
  await picture('problem')
  console.error(problems, refusals.slice(-6))
  throw error
} finally {
  await browser.close()
  for (const each of servers) each.close()
}
