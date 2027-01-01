/**
 * Plays the game in a real browser, inside pretend Life: makes a character, finds an animal,
 * photographs and sells it, buys kit, spots a bird, catches a fish, flies to Kenya, goes to
 * sea, follows a quest, and plays again without Life and on another device. It runs the finished build, and
 * changes the save in the browser's database to skip ahead.
 */
import assert from 'node:assert/strict'
import { execSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { pretendLife } from '@life-games/dev/pretend-life'
import { chromium, type Locator, type Page } from 'playwright'
import { dataOf, hashOf, openBase } from '../src/base.ts'
import { livingAt } from '../src/play/chapters.ts'
import { guideTo, landAt, type Where, whereIs } from '../src/play/data.ts'
import { createNature } from '../src/play/nature.ts'
import type { Save } from '../src/play/save.ts'
import { type SpotKind, spotsOn } from '../src/play/spots.ts'
import { newTrips, travelled } from '../src/play/trips.ts'
import { baseFiles } from '../src/seeds/plugin.ts'
import { readSeeds } from '../src/seeds/read.ts'
import { momentAt } from '../src/world/clock.ts'
import { blocked, type Land, TILE, underfoot } from '../src/world/land.ts'
import { BUILDINGS } from '../src/world/town.ts'
import { weatherAt } from '../src/world/weather.ts'
import { routeTo } from './route.ts'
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
const { server, store, changed } = await serveOutput(5192)
const servers = [await pretend.listen(4412), server]
const browser = await chromium.launch()
const looks = {
  viewport: { width: 1200, height: 860 },
  deviceScaleFactor: 1,
  reducedMotion: 'reduce',
  // Only the step about playing offline needs one
  serviceWorkers: 'block',
} as const
const device = await browser.newContext(looks)
// Lets a step hold up what's at a spot, as a slow phone would
await device.addInitScript(() => {
  try {
    if (!localStorage.getItem('hold')) return
  } catch {
    return
  }
  const digest = crypto.subtle.digest.bind(crypto.subtle)
  const before = new Set<string>()
  const held = new Promise((done) =>
    addEventListener('message', ({ data }) => data === 'go' && done(0)),
  )
  crypto.subtle.digest = async (kind, text) => {
    // Signing in with Life needs one of these too, so only hold the ones about animals. The first time
    // it asks about each spot is only to put out the signs
    const asked = new TextDecoder().decode(text)
    if (before.has(asked)) await held
    else if (asked.includes('|spot|')) before.add(asked)
    return digest(kind, text)
  }
})
// Notes each animal's call that's played. Nothing else is made at this rate
await device.addInitScript(() => {
  const start = AudioBufferSourceNode.prototype.start
  AudioBufferSourceNode.prototype.start = function (...when) {
    if (this.context instanceof AudioContext && this.buffer?.sampleRate === 32_000)
      document.documentElement.dataset.heard = `${this.buffer.duration}`
    start.apply(this, when)
  }
})
const page = await device.newPage()
page.setDefaultTimeout(8000)
// Stands in for Wikipedia and GBIF, so the test needs neither
let looked = 0
let refusing = false
const cors = { 'access-control-allow-origin': '*' }
await page.route('https://api.gbif.org/**', (route) =>
  route.fulfill({
    headers: cors,
    json: route.request().url().includes('/match')
      ? { usageKey: 1, rank: 'SPECIES' }
      : { category: 'VULNERABLE' },
  }),
)
await page.route('https://en.wikipedia.org/**', (route) => {
  looked++
  if (refusing) return route.fulfill({ status: 429, headers: cors, body: 'Too many requests' })
  const title = new URL(route.request().url()).searchParams.get('titles') ?? ''
  if (title.startsWith('File:')) {
    const extmetadata = {
      Artist: { value: '<a href="https://example.com">Pretend Person</a>' },
      LicenseShortName: { value: 'CC BY-SA 4.0' },
      Categories: { value: 'Pretend photos' },
    }
    const descriptionurl = `https://commons.wikimedia.org/wiki/${title}`
    const page = { title, missing: true, imageinfo: [{ descriptionurl, extmetadata }] }
    return route.fulfill({ headers: cors, json: { query: { pages: [page] } } })
  }
  const words = `This is a pretend article about ${title}, with just enough words in it to read. `
  const extract = `${words.repeat(3)}\n\n\n== Habitat ==\n${words.repeat(2)}\n\n\n== References ==\n${words}`
  const thumbnail = { source: 'https://thumb.wikimedia.org/pretend.png' }
  const about = { title, extract, pageimage: 'Pretend.png', thumbnail }
  return route.fulfill({ headers: cors, json: { query: { pages: [about] } } })
})
await page.route('https://thumb.wikimedia.org/**', (route) => {
  looked++
  const path = `${root}/public/screenshots/wide-1920x1080-2-exploring.png`
  return route.fulfill({ headers: cors, path })
})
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
/** Press a key and let go, long enough for the game to see it */
const tap = (key: string) => page.keyboard.press(key, { delay: 60 })
/** `--only=bird,fish` plays the start and then just the steps with those words in their names */
const only = process.argv.find((each) => each.startsWith('--only='))?.slice(7)
let played = 0
const step = async (name: string, run: () => Promise<void>) => {
  if (only && played++ > 1 && !only.split(',').some((word) => name.includes(word))) return
  await run()
  console.log(`✓ ${name}`)
}

const data = dataOf(openBase(baseFiles(readSeeds())))
const guide = guideTo(data)
const nature = createNature(data)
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

/** Walk to a point with the arrow keys, as someone playing would: hold them, and turn as they go. */
async function walkTo(id: string, to: { x: number; y: number }, close = 40) {
  const { land } = mapOf(id)
  let down: string[] = []
  const hold = async (keys: string[]) => {
    for (const key of down.filter((each) => !keys.includes(each))) await page.keyboard.up(key)
    for (const key of keys.filter((each) => !down.includes(each))) await page.keyboard.down(key)
    down = keys
  }
  await view.focus()
  try {
    for (let tries = 0; tries < 900; tries++) {
      const me = await standing(land.size)
      if (Math.hypot(me.x - to.x, me.y - to.y) < close) return
      const next =
        routeTo(land, me, to).find((each) => Math.hypot(each.x - me.x, each.y - me.y) > 14) ?? to
      const far = Math.hypot(next.x - me.x, next.y - me.y)
      const [dx, dy] = [(next.x - me.x) / far, (next.y - me.y) / far]
      await hold([
        ...(dx > 0.38 ? ['ArrowRight'] : dx < -0.38 ? ['ArrowLeft'] : []),
        ...(dy > 0.38 ? ['ArrowDown'] : dy < -0.38 ? ['ArrowUp'] : []),
      ])
      await page.waitForTimeout(40)
    }
  } finally {
    await hold([])
  }
  throw new Error(`Couldn't walk to ${JSON.stringify(to)} on ${id}`)
}

async function open() {
  await page.goto(`${LIFE}/games/far-afield`)
  await press('Play')
}
/** A page from the same place as the game, but without the game in it, to reach what it keeps */
const aside = await device.newPage()
await aside.goto(`${GAME}/seeds/FR.json`)
const SAVE = `save/${YOU}`
/** Read something from the browser's database, or put something there */
const onDisk = <T>(name: string, value?: unknown) =>
  aside.evaluate(
    ([name, value]) =>
      new Promise<T>((resolve, reject) => {
        const opening = indexedDB.open('far-afield')
        opening.onerror = () => reject(opening.error)
        opening.onsuccess = () => {
          const work = opening.result.transaction('things', 'readwrite')
          const things = work.objectStore('things')
          const asked = value === undefined ? things.get(name) : things.put(value, name)
          work.onerror = () => reject(work.error)
          work.oncomplete = () => {
            opening.result.close()
            resolve(asked.result as T)
          }
        }
      }),
    [name, value] as [string, unknown],
  )
/** Change the save, then load the game again. */
async function skip(change: (save: Save) => void) {
  // Leave first, or a page that's still looking for animals can put them back where they were
  await page.goto('about:blank')
  const kept = await onDisk<{ version: number; save: Save }>(SAVE)
  assert(kept)
  change(kept.save)
  await onDisk(SAVE, { ...kept, version: kept.version + 1 })
  await open()
  await place.waitFor()
}
const saved = async () => (await onDisk<{ save: Save }>(SAVE))?.save as Save

/** Stand at a shop's door, then push up into it. */
async function goIn(town: string, id: string, change: (save: Save) => void = () => {}) {
  const door = mapOf(town).land.doors?.find((each) => each.id === id)
  assert(door)
  await skip((save) => {
    save.place = town
    save.spot = [Math.round(door.x), Math.round(door.y + 12), 1]
    change(save)
  })
  await page.waitForTimeout(150)
  await tap('w')
  await sheet.locator('h2').waitFor()
}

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
    // Hold one file back to see the bar part full, then lose it, and try again
    let lost = false
    const { files } = await (await fetch(`${GAME}/api/base?format=4`)).json()
    await page.route(`**/api/base/${files['place-KE'].hash}`, async (route) => {
      if (lost) return route.continue()
      lost = true
      await page.waitForTimeout(900)
      await picture('0-loading')
      const full = Number(await game.getByRole('progressbar').getAttribute('aria-valuenow'))
      assert(full > 40 && full < 100, `The bar says ${full}% with one file to come`)
      assert.equal(await game.getByRole('button', { name: 'Play' }).count(), 0)
      await route.abort()
    })
    await page.goto(`${LIFE}/games/far-afield`)
    await press('Try again')
    await game.getByRole('button', { name: 'Play' }).waitFor()
    await page.waitForTimeout(700)
    await picture('1-title')
    await press('Play')
    await page.locator('#consent button[value=yes]').click()
    await sheet.getByText('Welcome to Far Afield').waitFor()
    // Life says who they are, so there's no profile to make
    await sheet.getByText(/^Hello, \S/).waitFor()
    assert.equal(await sheet.getByRole('button', { name: 'Make your profile' }).count(), 0)
  })

  await step('makes a character and picks a town', async () => {
    await press('Make your character')
    const tab = (name: string) => sheet.getByRole('tab', { name }).click()
    await picture('2-character')
    // A surprise can be undone, and there's nothing to undo before it
    const undo = sheet.getByRole('button', { name: 'Undo' })
    assert(await undo.isDisabled())
    await press('Surprise me')
    await undo.click()
    assert(await undo.isDisabled())
    assert(await sheet.getByRole('radio', { name: 'Tone 3' }).isChecked())
    await tab('Hair')
    await sheet.getByRole('radio', { name: 'Curly' }).check({ force: true })
    await picture('2-hair')
    await tab('Face')
    await sheet.getByRole('checkbox', { name: 'Beard', exact: true }).check({ force: true })
    await sheet.getByRole('checkbox', { name: 'Freckles' }).check({ force: true })
    // An outfit changes their clothes and nothing else
    await tab('Outfit')
    assert.equal(await sheet.locator('.outfits button').count(), 4)
    await press('Birder')
    await picture('2-outfits')
    await page.setViewportSize({ width: 390, height: 780 })
    await page.waitForTimeout(400)
    await picture('2-character-phone')
    const wide = await sheet.evaluate((each) => each.scrollWidth - each.clientWidth)
    assert(wide <= 0, 'Making a character fits across a phone')
    await page.setViewportSize({ width: 1200, height: 860 })
    await press('Choose where to start')
    await picture('3-towns')
    await press('Start in London')
    await place.getByText('London').waitFor()
    await page.setViewportSize({ width: 390, height: 780 })
    await page.waitForTimeout(400)
    await picture('4-town-phone')
    await page.setViewportSize({ width: 1200, height: 860 })
    const { looks } = await saved()
    assert.equal(looks.hair, 'curly')
    assert.equal(looks.hat, 'flat-cap')
    assert.equal(looks.face?.split(' ').length, 2, 'Freckles and a beard go together')
    await page.waitForTimeout(500)
    await picture('4-town')
  })

  await step('looks round the shops', async () => {
    for (const id of [
      'camera',
      'home',
      'airport',
      'station',
      'harbour',
      'passport',
      'outdoor',
      'clothes',
      'picture',
    ]) {
      await goIn('GB-ENG-T1', id)
      await page.waitForTimeout(400)
      await picture(`5-${id}`)
      await tap('Escape')
      await sheet.waitFor({ state: 'hidden' })
    }
    // The till's always in reach on a phone, and nothing's wider than the screen
    await page.setViewportSize({ width: 390, height: 780 })
    for (const id of ['outdoor', 'clothes', 'station', 'passport', 'harbour']) {
      await goIn('GB-ENG-T1', id)
      const [room, across] = await sheet
        .locator('.floor')
        .evaluate((floor) => [floor.scrollWidth, floor.clientWidth])
      assert(room === across, `${id} is ${room} wide, in ${across}`)
      if (id !== 'harbour') {
        const till = await sheet.locator('.till button').last().boundingBox()
        assert(till && till.y + till.height <= 780, `The till's off the screen in ${id}`)
        await picture(`5-${id}-phone`)
      }
      await tap('Escape')
    }
    await goIn('GB-ENG-T1', 'home')
    await page.waitForTimeout(400)
    await picture('5-home-phone')
    // There's no going back to how they look, only to what they wear
    assert.equal(await sheet.getByRole('tab').count(), 0)
    await sheet.getByRole('button', { name: 'Change your clothes' }).click()
    await sheet.locator('.bag').getByRole('button', { name: 'Green top' }).waitFor()
    await picture('5-kit-clothes-phone')
    await tap('Escape')
    await page.setViewportSize({ width: 1200, height: 860 })
    // Walking up to a door and stopping doesn't go in, and tapping the building does
    const door = mapOf('GB-ENG-T1').land.doors?.find(({ id }) => id === 'camera')
    assert(door)
    await skip((save) => (save.spot = [Math.round(door.x) + 60, Math.round(door.y + 60), 1]))
    const box = await view.boundingBox()
    assert(box)
    await walkTo('GB-ENG-T1', { x: door.x, y: door.y + 40 }, 30)
    assert(!(await sheet.isVisible()))
    await page.keyboard.down('w')
    await sheet.getByText('Camera shop').waitFor()
    await page.keyboard.up('w')
    await tap('Escape')
  })

  await step('walks out of town and into the country', async () => {
    const { land } = mapOf('GB-ENG-T1')
    const out = (land.ways[0]?.y ?? 0) * TILE + 16
    await skip((save) => (save.spot = [400, out, 1]))
    await walkTo('GB-ENG-T1', { x: 20, y: out }, 30).catch(() => {})
    await page.keyboard.down('ArrowLeft')
    await place.getByText('The Weald').waitFor()
    await page.keyboard.up('ArrowLeft')
    assert(land)
    await page.waitForTimeout(600)
    await picture('6-country')
  })

  await step('finds an animal and photographs it', async () => {
    const { land, spots } = mapOf('GB-ENG-07')
    const [spot] = spots
    assert(spot)
    // Come at it from downwind and not past it, or it smells or hears them
    const wind = await game.locator('.log').getByText('Wind from the').last().innerText()
    const right = /west/.test(wind) ? 1 : /east/.test(wind) ? -1 : 0
    const down = /north/.test(wind) ? 1 : /south/.test(wind) ? -1 : 0
    const from = [0, 0.4, -0.4, 0.8, -0.8]
      .map((turn) => Math.atan2(down, right) + turn)
      .map((turn) => ({ x: spot.x + Math.cos(turn) * 120, y: spot.y + Math.sin(turn) * 120 }))
      .find(({ x, y }) => !land.solid[Math.floor(y / TILE) * land.size + Math.floor(x / TILE)])
    assert(from, 'Somewhere downwind to stand')
    await skip((save) => (save.spot = [Math.round(from.x), Math.round(from.y), 1]))
    await game.getByRole('button', { name: 'Raise your camera' }).waitFor()
    await page.waitForTimeout(600)
    await picture('7-found')
    await tap('1')
    await page.waitForTimeout(500)
    await picture('8-camera')
    assert.equal(await game.locator('.finder').getByRole('slider').inputValue(), '50')
    await tap('r')
    await page.waitForTimeout(150)
    await picture('8-portrait')
    await tap('r')
    await game.getByRole('button', { name: 'Take photo' }).click()
    await game.locator('.shown strong').first().waitFor()
    await page.waitForTimeout(400)
    await picture('9-photo')
    // There can be another that happened to be beside it
    const inPhoto = await game.locator('.shown strong').count()
    assert.equal(Object.keys((await saved()).best).length, inPhoto)
    // The log says what was found and what's in the photo, and nothing says what it's worth yet
    const log = game.locator('.log')
    // Older lines fold away when there's more to say
    for (const words of ['Found: ', 'Photo taken: ', 'Wind from the'])
      await log.getByText(words).first().waitFor({ state: 'attached' })
    assert.doesNotMatch(await game.locator('.shown').innerText(), /point|coin/)
    // The photo leads to its page, and what they've earned leads to where it's listed
    const name = await game.locator('.shown strong').first().innerText()
    await game.locator('.shown button').click()
    await game.getByRole('dialog', { name: 'Guidebook' }).waitFor()
    await sheet.locator('.animal-page h3').getByText(name, { exact: true }).waitFor()
    await sheet.locator('.stuck .polaroid').waitFor()
    await tap('Escape')
    await sheet.waitFor({ state: 'hidden' })
    await picture('9-earned')
    await page.setViewportSize({ width: 390, height: 780 })
    await page.waitForTimeout(300)
    await picture('9-earned-phone')
    await page.setViewportSize({ width: 1200, height: 860 })
    for (const at of [game.locator('#messages'), log]) {
      await at.getByRole('button', { name: 'Achievement: First light' }).click()
      await game.getByRole('dialog', { name: 'Achievements' }).waitFor()
      const row = sheet.locator('li[aria-current]')
      await row.getByText('First light').waitFor()
      const drawn = (each: Element) => (each as HTMLImageElement).naturalWidth > 0
      assert(await row.locator('.badge').evaluate(drawn), 'its badge is drawn')
      assert(await row.evaluate((each) => each === document.activeElement))
      await picture('9-achievement')
      await tap('Escape')
      await sheet.waitFor({ state: 'hidden' })
    }
  })

  await step('uses every key with the camera up', async () => {
    const finder = game.locator('.finder')
    const zoom = finder.getByRole('slider', { name: 'Zoom' })
    for (const [key, title] of [
      ['i', 'Kit'],
      ['q', 'Quests'],
      ['g', 'Guidebook'],
      ['p', 'Album'],
      ['t', 'Achievements'],
      ['z', 'Wait'],
    ] as const) {
      await tap(key)
      await game.getByRole('dialog', { name: title }).waitFor()
      await tap('Escape')
      await sheet.waitFor({ state: 'hidden' })
      assert(await finder.isVisible(), `The camera's still up after ${title}`)
    }
    // Using the mouse doesn't take the keys away
    await zoom.click({ position: { x: 20, y: 8 } })
    const before = await zoom.inputValue()
    await tap('ArrowRight')
    assert.equal(await zoom.inputValue(), before, 'Arrows aim rather than zoom')
    await tap('=')
    assert(Number(await zoom.inputValue()) > Number(before), 'Keys zoom')
    await picture('9-keys')
    await tap('c')
    await finder.waitFor({ state: 'hidden' })
    await tap('1')
    await finder.waitFor()
    await tap('m')
    await finder.waitFor({ state: 'hidden' })
    await tap('Escape')
    await game.locator('.hud').waitFor()
  })

  await step('uses whatever they point at, when two things are in reach', async () => {
    const { land, spots } = mapOf('GB-WLS-05')
    const [spot] = spots
    assert(spot)
    const stop = { x: land.start.x + 76, y: land.start.y - 10 }
    const far = Math.hypot(spot.x - stop.x, spot.y - stop.y)
    const [x, y] = [
      stop.x + ((spot.x - stop.x) / far) * 80,
      stop.y + ((spot.y - stop.y) / far) * 80,
    ]
    const prompt = game.locator('.prompt')
    const box = await view.boundingBox()
    assert(box)
    let found = false
    // On some winds the animal smells them and runs, so point straight at where it lives, and try again
    const zoom = box.width / Math.max(560, box.width * 0.86)
    const from = [box.width / 2 + (spot.x - x) * zoom, box.height / 2 + (spot.y - y + 30) * zoom]
    const near = [0, -25, 25, -50, 50, -80, 80]
    const points = near
      .flatMap((dy) => near.map((dx) => [dx, dy] as const))
      .sort((a, b) => Math.hypot(...a) - Math.hypot(...b))
    search: for (let tries = 0; tries < 4; tries++) {
      await skip((save) => {
        save.place = 'GB-WLS-05'
        save.spot = [Math.round(x), Math.round(y), 1]
      })
      await game.locator('.log', { hasText: 'Found: ' }).waitFor()
      await prompt.getByText('Go into Cardiff').waitFor()
      if (!tries) await picture('9-glow-near')
      for (const [dx, dy] of points) {
        await page.mouse.move(box.x + (from[0] ?? 0) + dx, box.y + (from[1] ?? 0) + dy)
        await page.waitForTimeout(40)
        found = (await prompt.textContent())?.includes('Raise your camera') ?? false
        if (found) break search
      }
    }
    assert(found, 'Pointing at the animal chooses it')
    await picture('9-glow-pointed')
    await page.mouse.move(box.x + 5, box.y + box.height - 5)
    await prompt.getByText('Go into Cardiff').waitFor()
  })

  await step('sells it at the picture desk', async () => {
    const { land } = mapOf('GB-ENG-07')
    await skip((save) => {
      save.place = 'GB-ENG-07'
      save.spot = [land.start.x + 40, land.start.y + 10, 1]
    })
    await press('Go into London')
    await place.getByText('London').waitFor()
    await goIn('GB-ENG-T1', 'picture')
    await sheet.locator('.shot button').first().waitFor()
    await picture('10-desk')
    await sheet.locator('.shot button').first().click()
    await sheet.locator('.animal-page').waitFor()
    await sheet.locator('header').getByRole('button', { name: 'Back' }).click()
    await sheet.getByRole('button', { name: /^Sell (it|both|all \d+) for/ }).click()
    await sheet.getByText('Nothing to sell yet').waitFor()
    assert((await saved()).coins > 100, 'Selling pays')
  })

  await step('buys binoculars and a rod', async () => {
    await goIn('GB-ENG-T1', 'outdoor', (save) => (save.coins = 5000))
    for (const name of ['Binoculars', 'First rod', 'Better lures', 'Red torch', 'Quiet boots']) {
      await sheet.locator('li', { hasText: name }).getByRole('button').click()
      await sheet.getByRole('button', { name: `Buy ${name} for` }).click()
      await sheet.locator('.till').getByText('Yours').waitFor()
    }
    // Anything can go back before they leave
    const { coins } = await saved()
    await sheet.getByRole('button', { name: 'Take it back' }).click()
    await sheet.getByRole('button', { name: 'Buy Quiet boots for' }).click()
    await sheet.locator('.till').getByText('Yours').waitFor()
    assert.equal((await saved()).coins, coins)
    await sheet.locator('li', { hasText: 'First rod' }).getByText('Yours').waitFor()
    await picture('11-shop')
  })

  await step('drags things between their kit, slots and body', async () => {
    await tap('Escape')
    await tap('i')
    const drag = async (from: ReturnType<typeof sheet.locator>, to: typeof from) => {
      const [a, b] = [await from.boundingBox(), await to.boundingBox()]
      assert(a && b)
      await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2)
      await page.mouse.down()
      await page.mouse.move(a.x + a.width / 2 + 20, a.y + a.height / 2 + 9, { steps: 3 })
      await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 5 })
      await picture('11-dragging')
      await page.mouse.up()
      await page.waitForTimeout(300)
    }
    const bag = sheet.locator('.bag')
    await drag(bag.getByRole('button', { name: 'Binoculars' }), sheet.locator('[data-slot="6"]'))
    assert.equal((await saved()).slots[6], 'binoculars')
    await sheet.getByRole('button', { name: 'Clothes' }).click()
    await drag(bag.getByRole('button', { name: 'Quiet boots' }), sheet.locator('[data-part=feet]'))
    assert.equal((await saved()).looks.feet, 'quiet-boots')
    // The same without dragging
    await bag.getByRole('button', { name: 'Brown waistcoat' }).click()
    await sheet.getByRole('button', { name: 'Take it off' }).click()
    await page.waitForTimeout(300)
    assert.equal((await saved()).looks.coat, 'none')
    await sheet.getByRole('button', { name: 'Wear it' }).click()
    await page.waitForTimeout(300)
    assert.equal((await saved()).looks.coat, 'waistcoat')
    await picture('11-kit')
    await tap('i')
    await sheet.waitFor({ state: 'hidden' })
  })

  await step('buys an outfit and wears it, then earns some more clothes', async () => {
    await goIn('GB-ENG-T1', 'clothes', (save) => (save.coins += 1000))
    await sheet.locator('li', { hasText: 'Midwinter' }).getByRole('button').click()
    await sheet.getByRole('button', { name: 'Buy Midwinter for' }).click()
    await sheet.getByRole('button', { name: 'Wear it' }).click()
    await sheet.getByText('You’re wearing it').waitFor()
    await picture('11-outfit')
    await sheet.getByRole('button', { name: 'Coats' }).click()
    await sheet.getByRole('button', { name: /^Red jacket/ }).click()
    await page.waitForTimeout(400)
    await picture('11-coats')
    await sheet.getByRole('button', { name: 'Buy Red jacket for' }).click()
    await sheet.locator('.till').getByText('Yours').waitFor()
    const { looks } = await saved()
    assert.equal(looks.hat, 'woolly-hat')
    assert.equal(looks.hair, 'curly')
    await goIn('GB-ENG-T1', 'home', (save) => (save.earned = 20_000))
    await sheet.getByRole('button', { name: 'Until dusk' }).click()
    await game.locator('#messages').getByText('New in your clothes: Gold jacket').waitFor()
    await page.waitForTimeout(300)
    await picture('11-gift')
  })

  await step('spots a bird through binoculars, then photographs it', async () => {
    let song: Awaited<ReturnType<typeof standBy>> | undefined
    const { where, spots } = mapOf('GB-ENG-07')
    const minutes = guide.world.minutesPerGameDay
    await skip((save) => {
      save.kit = [...new Set([...save.kit, 'long-lens', 'binoculars', 'first-rod'])]
      save.lens = 'long-lens'
      save.waited += (((34 - ((Date.now() / 60_000) % 24)) % 24) + 24) % 24
      // Birds keep quiet in heavy rain, so go on to a morning that stays dry for this whole step
      const pours = (later: number) => {
        const moment = momentAt(Date.now(), save.waited + later, minutes, where.at)
        return weatherAt(moment, where).rain > 0.5
      }
      while ([0, 1, 2].some(pours)) save.waited += 24
    })
    for (const each of spots.filter(({ kind }) => kind === 'song')) {
      song = await standBy('GB-ENG-07', 'song', [each.i], 150)
      await page.waitForTimeout(500)
      if (await game.locator('.prompt', { hasText: 'Look for the bird' }).isVisible()) break
      song = undefined
    }
    assert(song, 'No birds sang')
    await game.locator('html[data-heard]').waitFor({ state: 'attached' })
    await picture('12-song')
    await press('Look for the bird')
    await page.waitForTimeout(300)
    await picture('13-binoculars')
    // It starts 130 to one side of whichever bird's nearest, and a little low
    const hold = async (key: string, ms: number) => {
      await page.keyboard.down(key)
      await page.waitForTimeout(ms)
      await page.keyboard.up(key)
    }
    const spotted = game.locator('.found', { hasText: 'Switch to your camera' })
    await hold('ArrowUp', 330)
    await hold('ArrowRight', 640)
    if (
      !(await spotted.waitFor({ timeout: 2500 }).then(
        () => true,
        () => false,
      ))
    ) {
      await hold('ArrowLeft', 1280)
      await spotted.waitFor({ timeout: 6000 })
    }
    await picture('14-bird')
    await game.locator('.finder').getByRole('button', { name: 'Camera' }).click()
    await page.waitForTimeout(400)
    await picture('15-long-lens')
    await game.getByRole('button', { name: 'Take photo' }).click()
    await game.locator('.shown strong').first().waitFor()
    await tap('Escape')
  })

  await step('catches a fish', async () => {
    // An animal in reach comes before the water, so fish where there isn't one
    let quiet = false
    let loud: [spot: number, away: number] | undefined
    const { where, spots } = mapOf('GB-ENG-07')
    const live = await nature.rising(YOU, where, Date.now())
    const rivers = spots.filter(({ i, kind }) => kind === 'river' && live.has(i))
    for (const [each, away] of [110, 80, 140, 60, 165].flatMap((far) =>
      rivers.map((river) => [river, far] as const),
    )) {
      await standBy('GB-ENG-07', 'river', [each.i], away)
      // Nobody can cast in the same second as taking a photo
      await page.waitForTimeout(900)
      quiet = await game.locator('.prompt', { hasText: 'Fish here' }).isVisible()
      if (quiet) break
      // It has to be an animal that turned up. A bird that's singing is there from the start, and so
      // is the bus, where they're put when they couldn't stand here
      if (await game.locator('.prompt', { hasText: 'Raise your camera' }).isVisible())
        loud ??= [each.i, away]
    }
    if (!quiet) await picture('16-no-water')
    assert(quiet, 'Nowhere quiet to fish')
    await press('Fish here')
    await game.getByText('Waiting for a bite').waitFor()
    await game.locator('.log', { hasText: 'You cast your line' }).waitFor()
    await picture('16-fishing')
    // It comes up by itself if it does, and then taking the photo is up to them
    const caught = game.locator('.log', { hasText: 'Caught: ' })
    for (let casts = 1; casts < 12; casts++) {
      await game.getByText('Waiting for a bite').waitFor({ state: 'hidden', timeout: 60_000 })
      await page.waitForTimeout(1500)
      if (await caught.count()) break
      await game.locator('.log', { hasText: 'Nothing took the bait' }).waitFor()
      await picture('16-no-bite')
      await press('Fish here')
      await game.getByText('Waiting for a bite').waitFor()
    }
    await caught.waitFor()
    await game.locator('.finder').waitFor()
    const { photos } = (await saved()).counts
    await page.waitForTimeout(400)
    await picture('17-pose')
    await tap('r')
    for (let i = 0; i < 6; i++) await tap('=')
    await page.waitForTimeout(200)
    await picture('17-pose-portrait')
    await tap(' ')
    await game.locator('.shown strong').first().waitFor()
    assert.equal((await saved()).counts.photos, photos + 1)
    await page.waitForTimeout(500)
    await picture('17-catch')
    await tap('r')
    await tap('Escape')
    await game.locator('.log', { hasText: 'You let the fish go' }).waitFor()
    // Walking off puts the rod away
    await page.waitForTimeout(900)
    await press('Fish here')
    await game.getByText('Waiting for a bite').waitFor()
    await tap('d')
    await game.getByText('Waiting for a bite').waitFor({ state: 'hidden' })
    await game.locator('.log', { hasText: 'You reeled your line in' }).waitFor()
    // Once they've caught everything in one place, there's nowhere there to cast
    const [river] = rivers
    assert(river)
    await standBy('GB-ENG-07', 'river', [river.i])
    await skip((save) => {
      for (const { i } of spots) save.fished[`GB-ENG-07:${i}`] = [9, Date.now()]
    })
    await page.waitForTimeout(900)
    assert.equal(await game.locator('.prompt', { hasText: 'Fish here' }).isVisible(), false)
    await skip((save) => {
      save.fished = {}
    })
    // A button does what it said when they pressed it, even if an animal turns up under their finger
    if (loud) {
      // Without binoculars, so that no bird comes before the water
      await skip((save) => {
        save.kit = save.kit.filter((id) => id !== 'binoculars')
      })
      await aside.evaluate(() => localStorage.setItem('hold', 'yes'))
      await standBy('GB-ENG-07', 'river', [loud[0]], loud[1])
      await page.waitForTimeout(900)
      await game.getByRole('button', { name: 'Fish here' }).hover()
      await page.mouse.down()
      await game.locator('body').evaluate(() => postMessage('go', '*'))
      await aside.evaluate(() => localStorage.removeItem('hold'))
      await game.getByRole('button', { name: 'Fish here' }).waitFor({ state: 'hidden' })
      await page.waitForTimeout(500)
      await page.mouse.up()
      await game.getByText('Waiting for a bite').waitFor()
      await tap('d')
      await skip((save) => save.kit.push('binoculars'))
    }
  })

  await step('flies to Kenya, after dark', async () => {
    await goIn('GB-ENG-T1', 'airport', (save) => save.kit.push('passport'))
    await sheet
      .locator('li', { hasText: 'Edinburgh' })
      .getByRole('button', { name: /^See the way/ })
      .click()
    await sheet.getByRole('img', { name: /flight from London to Edinburgh/ }).waitFor()
    await sheet.locator('li', { hasText: 'Nairobi' }).getByRole('button', { name: /^Fly/ }).click()
    await place.getByText('Nairobi').waitFor()
    await press('Menu')
    await sheet.getByRole('button', { name: /^Wait/ }).click()
    await press('Until dusk')
    await page.waitForTimeout(300)
    await tap('z')
    await press('3 hours')
    await page.waitForTimeout(500)
    await picture('18-nairobi-night')
  })

  await step('goes to sea', async () => {
    await goIn('KE-T2', 'harbour', (save) => (save.waited += 15))
    await picture('19-harbour')
    await sheet
      .locator('li', { hasText: 'Mombasa Reefs' })
      .getByRole('button', { name: /^Hire/ })
      .click()
    await place.getByText('Mombasa Reefs').waitFor()
    await page.waitForTimeout(500)
    await picture('20-sea')
    await press('Back to port')
    await place.getByText('Mombasa', { exact: true }).waitFor()
  })

  await step('reads about an animal and a habitat', async () => {
    let n = 0
    await skip((save) => {
      n = ++save.counts.photos
      save.best['red-fox'] = { points: 1, stars: 2, times: 3, n }
    })
    const at = { x: 1010, y: 1585, w: 330, day: 110, hour: 12, at: Date.now() }
    const seen = ['red-fox', 'european-hedgehog'].map((id) => ({
      id,
      many: 1,
      stars: 2,
      seed: 1,
      spot: ['grass', 1010, 1600],
    }))
    const photo = { n, map: 'GB-ENG-07', ...at, camera: 'phone', film: false, points: 1, seen }
    await onDisk(`photo/${YOU}/${String(n).padStart(9, '0')}`, photo)
    await tap('p')
    // It's the best one of a fox, so it's on that page, and the hedgehog in it is a press away
    const title = sheet.locator('.animal-page h3')
    await sheet.locator('.photo').first().click()
    await title.getByText('Red fox', { exact: true }).waitFor()
    const also = sheet.getByRole('navigation', { name: 'Also featured on' })
    await also.waitFor()
    await sheet.locator('.real').waitFor()
    await page.waitForTimeout(500)
    await picture('20-also')
    await page.setViewportSize({ width: 390, height: 780 })
    await also.waitFor()
    await page.waitForTimeout(300)
    await picture('20-also-phone')
    await page.setViewportSize({ width: 1200, height: 860 })
    await also.getByRole('button', { name: 'European hedgehog' }).click()
    await title.getByText('European hedgehog', { exact: true }).waitFor()
    // Back to the album, then into the photo itself from its page
    await sheet.locator('header').getByRole('button', { name: 'Back' }).click()
    await sheet.locator('.photo').first().click()
    await sheet.locator('.stuck .polaroid').click()
    const [animal, habitat] = [sheet.locator('.learn').first(), sheet.locator('.learn').last()]
    await animal.getByText('Learn more').click()
    await animal.getByText('Vulnerable').waitFor()
    await animal.getByText('Habitat', { exact: true }).click()
    assert.equal(await animal.getByText('References').count(), 0)
    assert.equal(await animal.locator('a, iframe').count(), 0, 'Only Life can open a link')
    // The first try is refused, and then it works
    refusing = true
    await habitat.getByText('Learn more').click()
    await habitat.getByRole('button', { name: 'Try again' }).waitFor()
    refusing = false
    await habitat.getByRole('button', { name: 'Try again' }).click()
    await habitat.getByText('This is a pretend article').first().waitFor()
    await picture('20-learn-photo')
    await tap('Escape')
    await sheet.waitFor({ state: 'hidden' })
  })

  await step('reads the guidebook, and turns its pages', async () => {
    const title = sheet.locator('.leaf h3').first()
    const turnTo = (name: string) => title.getByText(name, { exact: true }).waitFor()
    const look = sheet.getByRole('searchbox')
    await tap('g')
    await sheet.getByRole('button', { name: 'United Kingdom' }).click()
    // It's still open where the last photo took them
    await turnTo('Red fox')
    await sheet.locator('.edges').getByText('Contents').click()
    await turnTo('United Kingdom')
    await picture('20-book-contents')
    await sheet.locator('.edges').getByText('Broadleaf woodland').click()
    await turnTo('Broadleaf woodland')
    await sheet.locator('.reading .words p').first().waitFor()
    await picture('20-book-habitat')
    // Every area has a view of what it's known for, pages for each kind, then the real place
    const areaOf = (name: string) => sheet.locator('.contents li button', { hasText: name }).first()
    const goToArea = async (name: string) => {
      await areaOf(name).click()
      await turnTo(name)
      await sheet.locator('.lives').first().waitFor()
      await page.waitForTimeout(300)
    }
    await goToArea('The Weald')
    const living = livingAt(guide, 'GB-ENG-07', guide.animalsIn('GB')).filter(
      ({ rarity }) => rarity !== 'Once in a lifetime',
    )
    const shown = await sheet.locator('.lives').count()
    assert(shown > 9 && shown <= 16, `${shown} animals in the view of the Weald`)
    await picture('20-book-scene')
    // Every animal is on one of the pages after it
    const listed = new Set<string>()
    const place = sheet.locator('.area-page')
    for (let turns = 0; turns < 12; turns++) {
      await tap('ArrowRight')
      await sheet.locator('.area-page, .page.kinds').first().waitFor()
      await page.waitForTimeout(300)
      if (await place.count()) break
      if (!turns) await picture('20-book-kinds')
      for (const name of await sheet.locator('.kind button').allInnerTexts())
        listed.add(name.trim())
    }
    const missing = living.filter(({ name }) => !listed.has(name)).map(({ name }) => name)
    assert.deepEqual(missing, [], 'Every animal has its place')
    await sheet.getByText('This is a pretend article about Weald').first().waitFor()
    // Their own best view is beside the real one
    await place.getByText('Your best view').waitFor()
    await place.getByText('In real life').waitFor()
    await picture('20-book-area')
    // Pressing an animal goes to its page, and there's a way back to the same place
    await sheet.locator('.edges').getByText('Broadleaf woodland').click()
    await goToArea('The Weald')
    await tap('ArrowRight')
    await sheet.locator('.kind').getByRole('button', { name: 'European badger' }).click()
    await turnTo('European badger')
    await sheet.getByRole('button', { name: 'Back to the Weald' }).click()
    await turnTo('Mammals')
    // Look one up, and there's their best photo, stuck in, beside something to read
    await look.fill('fox mammal')
    await turnTo('Looking up “fox mammal”')
    await sheet.locator('.plates').getByText('Red fox').click()
    await turnTo('Red fox')
    assert.equal(await look.inputValue(), '')
    await sheet.locator('.stuck .polaroid').waitFor()
    await sheet.locator('.reading').getByText('Vulnerable').waitFor()
    // The real one is a little behind theirs, and comes to the front when it's pressed
    const real = sheet.getByRole('button', { name: 'Red fox in real life, in front' })
    await real.waitFor()
    await sheet.locator('.animal-page').getByText('Real photo by Pretend Person').waitFor()
    await page.waitForTimeout(400)
    await picture('20-book-fox')
    await real.click()
    assert.equal(await real.getAttribute('aria-pressed'), 'true')
    await picture('20-book-fox-real')
    await real.click()
    assert.equal(await real.getAttribute('aria-pressed'), 'false')
    assert.equal(await sheet.locator('.reading a, iframe').count(), 0, 'Only Life can open a link')
    await sheet.locator('.parts').getByText('Habitat').click()
    // Going back to a page asks for nothing
    await tap('ArrowRight')
    await sheet.locator('.reading .words p').first().waitFor()
    const before = looked
    await tap('ArrowLeft')
    await turnTo('Red fox')
    await sheet.locator('.reading .words p').first().waitFor()
    assert.equal(looked, before)
    // Too much reading makes anyone's eyes blurry
    refusing = true
    await look.fill('kingfisher')
    await sheet.locator('.plates').getByText('Common kingfisher').click()
    await sheet.getByText('Our eyes have gone blurry').waitFor()
    await picture('20-book-blurry')
    refusing = false
    await sheet.getByRole('button', { name: 'Look again' }).click()
    await sheet.locator('.reading .words p').first().waitFor()
    // A phone shows a page at a time
    await page.setViewportSize({ width: 390, height: 780 })
    await turnTo('Common kingfisher')
    await picture('20-book-phone')
    // Without a photo there's only a shape, and nothing about how big it is
    assert.equal(await sheet.locator('.holder canvas').count(), 1)
    assert.equal(await sheet.locator('.animal-page').getByText('Size').count(), 0)
    await sheet.getByRole('button', { name: 'Next page' }).click()
    await sheet.locator('.reading .words p').first().waitFor()
    await picture('20-book-phone-reading')
    await sheet.locator('.edges').getByText('Broadleaf woodland').click()
    await goToArea('The Weald')
    // With one page showing, every animal's on it, and none is cut off or under the name
    const onPage = await sheet.locator('.page.scene').evaluate((scene) => {
      const edge = scene.getBoundingClientRect()
      const name = scene.querySelector('.plaque')?.getBoundingClientRect() as DOMRect
      const all = [...scene.querySelectorAll('.lives canvas')].map((one) =>
        one.getBoundingClientRect(),
      )
      const isOn = ({ left, right, top, bottom }: DOMRect) =>
        left >= edge.left - 1 &&
        right <= edge.right + 1 &&
        bottom <= edge.bottom + 1 &&
        (top >= name.bottom - 4 || left >= name.right - 4)
      return { all: all.length, on: all.filter(isOn).length }
    })
    assert.deepEqual(onPage, { all: shown, on: shown }, 'Every animal is on the one page')
    await picture('20-book-phone-scene')
    // It's clear there's more: the page number and both ways to turn
    const [back, next] = ['Back', 'Next'].map((words) =>
      sheet.locator('.corner', { hasText: words }),
    )
    await next?.getByText('Next').waitFor()
    const number = sheet.locator('.book .number')
    const was = await number.innerText()
    await next?.click()
    assert.notEqual(await number.innerText(), was)
    await picture('20-book-phone-scene-2')
    await back?.click()
    assert.equal(await number.innerText(), was)
    await sheet.locator('.edges').getByText('Contents').click()
    await turnTo('United Kingdom')
    await back?.waitFor({ state: 'hidden' })
    await picture('20-book-phone-contents')
    await page.setViewportSize({ width: 1200, height: 860 })
    // Kenya has a book of its own
    await sheet.getByRole('button', { name: 'Kenya' }).click()
    await turnTo('Kenya')
    await sheet.locator('.edges').getByText('Savanna').click()
    await goToArea('Masai Mara')
    await picture('20-book-kenya')
    // What's been read is still there after coming back to the game
    await skip(() => {})
    const asked = looked
    await tap('g')
    await sheet.getByRole('button', { name: 'United Kingdom' }).click()
    await look.fill('red fox')
    await sheet.locator('.plates').getByText('Red fox').click()
    await sheet.locator('.reading').getByText('Vulnerable').waitFor()
    await sheet.locator('.real').waitFor()
    assert.equal(looked, asked)
    await page.emulateMedia({ colorScheme: 'dark' })
    await picture('20-book-dark')
    await page.emulateMedia({ colorScheme: 'light' })
    await tap('Escape')
    await sheet.waitFor({ state: 'hidden' })
  })

  await step('opens every screen, by button and by key', async () => {
    for (const [name, key, wait] of [
      ['Quests', 'q', '.quest'],
      ['Guidebook', 'g', '.book h3'],
      ['Album', 'p', '.photo'],
      ['Achievements', 't', '.tag'],
      ['Menu', 'Escape', '.menu li'],
    ] as const) {
      await game.locator('.dock').getByRole('button', { name }).click()
      await sheet.locator(wait).first().waitFor()
      await page.waitForTimeout(500)
      await picture(`21-${name.toLowerCase()}`)
      await tap(key)
      await sheet.waitFor({ state: 'hidden' })
      await tap(key)
      await sheet.waitFor()
      await tap('Escape')
      await sheet.waitFor({ state: 'hidden' })
    }
    for (const [name, wait] of [
      ['Jobs', '.jobs li'],
      ['Leaderboard', '.board li'],
      ['How to play', 'h3'],
      ['Credits', '.links button'],
      ['Backup and restore', 'h3'],
      ['Settings', '.keys li'],
    ] as const) {
      await press('Menu')
      await sheet.locator('.menu').getByRole('button', { name }).click()
      await sheet.locator(wait).first().waitFor()
      await picture(`21-${name.toLowerCase().replaceAll(' ', '-')}`)
      if (name !== 'Settings') await sheet.getByRole('button', { name: 'Close' }).click()
    }
    // Graphics, which the game chooses until they do
    const graphics = sheet.getByRole('slider', { name: 'Graphics quality' })
    await sheet.getByText('Chosen for your device').waitFor()
    const dotsAt = async (level: string) => {
      await graphics.fill(level)
      await page.waitForTimeout(200)
      return game
        .locator('#view canvas')
        .evaluate((canvas) => (canvas as HTMLCanvasElement).width / canvas.clientWidth)
    }
    assert((await dotsAt('1')) <= 1.01, 'The lowest graphics draw one dot for each pixel')
    await sheet.locator('.quality output', { hasText: 'Lowest' }).waitFor()
    await picture('21-graphics')
    await sheet.getByRole('button', { name: 'Choose for me' }).click()
    await sheet.getByText('Chosen for your device').waitFor()
    // Turn the music off
    await sheet.getByRole('slider', { name: 'Music' }).fill('0')
    await sheet.locator('.volume output', { hasText: 'Off' }).waitFor()
    // Give the kit another key, and use it
    await sheet.getByRole('button', { name: /^Kit: I/ }).click()
    await page.keyboard.press('j')
    await sheet.getByRole('button', { name: /^Kit: J/ }).waitFor()
    await tap('Escape')
    await tap('j')
    await sheet.locator('.doll').waitFor()
    await tap('Escape')
    // M makes the little map bigger, and Escape puts it back
    await tap('m')
    await game.locator('.small.big').waitFor()
    await picture('21-map')
    await tap('m')
    await game.locator('.small:not(.big)').waitFor()
    await tap('m')
    await tap('Escape')
    await game.locator('.small:not(.big)').waitFor()
    await page.setViewportSize({ width: 900, height: 700 })
    await tap('c')
    await page.waitForTimeout(300)
    await picture('21-narrow-camera')
    await tap('Escape')
    await page.setViewportSize({ width: 1200, height: 860 })
  })

  await step('draws no more than it needs to, so phones stay cool', async () => {
    await skip(() => {})
    await page.waitForTimeout(1500)
    /** How many pictures it draws in a second */
    const pictures = () =>
      game.locator('#view canvas').evaluate(async (canvas) => {
        const brush = (canvas as HTMLCanvasElement).getContext('2d') as CanvasRenderingContext2D
        let many = 0
        brush.clearRect = (...area) => {
          many++
          CanvasRenderingContext2D.prototype.clearRect.apply(brush, area)
        }
        await new Promise((done) => setTimeout(done, 1000))
        Reflect.deleteProperty(brush, 'clearRect')
        return many
      })
    const standing = await pictures()
    assert(standing > 2 && standing < 36, `Drew ${standing} pictures in a second, standing still`)
    await game.locator('.dock').getByRole('button', { name: 'Kit' }).click()
    await sheet.getByRole('heading', { name: 'Kit' }).waitFor()
    await page.waitForTimeout(600)
    const behind = await pictures()
    assert(behind < 2, `Drew ${behind} pictures in a second behind a panel`)
    await tap('Escape')
    await sheet.waitFor({ state: 'hidden' })
    assert((await pictures()) > 2, 'Draws again once the panel’s closed')
  })

  await step('follows a quest to the end, and is offered more', async () => {
    await skip((save) => {
      const steps = [{ rule: 'sell', words: 'Sell a photo', place: 'KE-T2' }]
      const quest = save.quest.now ?? save.quest.offers[0]
      assert(quest)
      save.quest.now = { ...quest, steps, step: 0 }
      save.quest.offers = []
    })
    await goIn('KE-T2', 'picture')
    await sheet.getByRole('button', { name: /^Sell (it|both|all \d+) for/ }).click()
    await sheet.getByText('Nothing to sell yet').waitFor()
    await tap('Escape')
    await tap('q')
    assert.equal(await sheet.getByRole('button', { name: 'Follow this one' }).count(), 3)
    await picture('21-offers')
    await sheet.getByRole('button', { name: 'Follow this one' }).first().click()
    await sheet.locator('.quest-steps [aria-current]').waitFor()
    await picture('21-following')
    await tap('q')
  })

  await step('sees farm animals in a field, and reads about a landmark', async () => {
    for (const [id, name] of [
      ['GB-ENG-T1', 'Big Ben'],
      ['GB-SCT-T1', 'Edinburgh Castle'],
      ['KE-T2', 'Mombasa Tusks'],
    ] as const) {
      const { land, spots } = mapOf(id)
      const field = spots.find(({ kind }) => kind === 'pen')
      const [x0 = 0, y0 = 0, x1 = 0] = land.pens?.[0] ?? []
      assert(field)
      // By the gate, on the outside of the fence
      await skip((save) => {
        save.place = id
        save.spot = [((x0 + x1 + 1) / 2) * TILE, (y0 - 2) * TILE + 16, 1]
      })
      await game.getByRole('button', { name: 'Raise your camera' }).waitFor()
      await page.waitForTimeout(700)
      await picture(`21-field-${id}`)
      // Walking right up to them doesn't scare them
      await walkTo(id, { x: field.x, y: field.y }, 60)
      await page.waitForTimeout(600)
      assert.equal(await game.locator('.log').getByText('scared off').count(), 0)
      const famous = land.things.find(({ kind }) => BUILDINGS[kind]?.high)
      assert(famous)
      await skip((save) => (save.spot = [famous.x, famous.y + 40, 1]))
      await page.waitForTimeout(500)
      await picture(`21-landmark-${id}`)
      await page.setViewportSize({ width: 390, height: 780 })
      await page.waitForTimeout(400)
      await picture(`21-landmark-${id}-phone`)
      await page.setViewportSize({ width: 1200, height: 860 })
      const read = game.getByRole('button', { name: `Read about ${name}` })
      if (await read.isVisible()) await read.click()
      // Something nearer can be what the button's for, so it can be pressed on the map too
      else continue
      await game.getByRole('dialog', { name }).waitFor()
      await picture(`21-about-${id}`)
      await tap('Escape')
    }
    // Leave things as they were
    await skip((save) => {
      save.place = 'KE-T2'
      save.spot = [0, 0, 0]
    })
  })

  await step('looks at the world, where only the UK and Kenya open', async () => {
    const panel = game.locator('#panel')
    // Sailing from London, back and forth to Nairobi, and through Belfast without stopping
    await skip((save) => {
      save.towns = ['GB-ENG-T1', 'GB-SCT-T1', 'KE-T1', 'KE-T2']
      save.trips = newTrips('GB-ENG-T1')
      for (const [to, by] of [
        ['SEA-02', 'boat'],
        ['GB-ENG-T1', 'port'],
        ['GB-NIR-T1', 'flight'],
        ['GB-SCT-T1', 'flight'],
        ['GB-ENG-T1', 'train'],
        ['KE-T1', 'flight'],
        ['GB-ENG-T1', 'flight'],
        ['KE-T1', 'flight'],
        ['KE-T2', 'train'],
      ] as const)
        travelled(save.trips, to, by)
      assert.equal(save.trips.lines.length, 6)
    })
    await press('Menu')
    await press('World map')
    assert.deepEqual(await panel.locator('.key li').allTextContents(), ['Plane', 'Boat', 'Land'])
    assert.equal(await panel.locator('.places li').count(), 249)
    await picture('22-world')
    await panel.getByRole('searchbox').fill('united k')
    await panel.locator('.places button', { hasText: 'United Kingdom' }).click()
    for (let i = 0; i < 6; i++) await press('Zoom in')
    await page.waitForTimeout(800)
    await picture('22-world-close')
    await panel.getByRole('button', { name: 'Open United Kingdom' }).click()
    await panel.locator('[data-map]').first().waitFor()
    await picture('22-uk')
    await panel.getByRole('button', { name: 'Globe' }).click()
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
    await tap('Escape')
    await place.getByText('Mombasa', { exact: true }).waitFor()
  })

  await step('fades a panel when they walk up to it, and not before', async () => {
    await page.setViewportSize({ width: 640, height: 360 })
    for (const [name, x, y] of [
      ['beside', 72, 72],
      // By the edge, where the map stops and they're nearer that side of the screen
      ['clear', 1872, 1272],
    ] as const) {
      await skip((save) => {
        save.place = 'GB-SCT-T1'
        save.spot = [x, y, 1]
      })
      await game.locator(name === 'beside' ? '.side.faint' : '.side:not(.faint)').waitFor()
      await page.waitForTimeout(400)
      await picture(`19-panels-${name}`)
      assert.equal(await game.locator('.small.faint').count(), 0)
    }
  })

  await step('fits a phone', async () => {
    await page.setViewportSize({ width: 390, height: 780 })
    await standBy('KE-15', 'open', undefined, 170)
    await page.waitForTimeout(700)
    await picture('24-phone')
    await tap('c')
    await page.waitForTimeout(400)
    await picture('25-phone-camera')
    await press('Put away')
    await press('Screens')
    await picture('26-phone-screens')
    await press('Menu')
    await picture('26-phone-menu')
    const wide = await game.locator('html').evaluate((html) => html.scrollWidth - innerWidth)
    assert(wide <= 0, `The page is ${wide}px too wide`)
  })

  await step('pushes through a shrub, and wades until it’s too deep', async () => {
    const before = await saved()
    const middle = (x: number, y: number) => ({ x: (x + 0.5) * TILE, y: (y + 0.5) * TILE })
    const soft = (land: Land, x: number, y: number) => {
      const at = middle(x, y)
      return blocked(land, at.x, at.y) ? 'no' : (underfoot(land, at.x, at.y) ?? 'open')
    }
    /** The first place where the tiles going right are like these, one letter for each */
    const find = (like: RegExp, long: number) => {
      for (const id of guide.maps.keys()) {
        const { land } = mapOf(id)
        const { size } = land
        for (let y = 5; y < size - 5; y++)
          for (let x = 5; x < size - 5 - long; x++) {
            const row = Array.from({ length: long }, (_, i) => soft(land, x + i, y)[0]).join('')
            if (like.test(row)) return { id, size, ...middle(x, y) }
          }
      }
      throw new Error(`Nowhere like ${like}`)
    }
    const line = (words: string) => game.locator('.log').getByText(words).last().waitFor()
    /** How far right they get in some time */
    const goes = async (size: number, ms: number) => {
      const from = await standing(size)
      await page.keyboard.down('d')
      await page.waitForTimeout(ms)
      await page.keyboard.up('d')
      return (await standing(size)).x - from.x
    }
    const stand = ({ id, x, y }: ReturnType<typeof find>) =>
      skip((save) => {
        save.place = id
        save.spot = [Math.round(x), Math.round(y), 1]
        save.looks = { ...save.looks, feet: 'shoes' }
        save.off = ['bicycle']
      })
    const shrub = find(/^oosoo$/, 5)
    await stand(shrub)
    const walked = await goes(shrub.size, 900)
    await picture('18-shrub')
    assert(walked > 64 && walked < 135, `Through the shrub, and slower: ${walked}`)

    const shore = find(/^oowwww?n/, 7)
    await stand(shore)
    await page.keyboard.down('d')
    await line('You’re wading. It’s slow')
    await picture('18-wading')
    await line('You’re getting wet')
    await line('It’s too deep to go any further')
    const deepest = await standing(shore.size)
    await page.waitForTimeout(400)
    await page.keyboard.up('d')
    assert((await standing(shore.size)).x - deepest.x < 4, 'Nobody walks into deep water')
    await picture('18-too-deep')
    await page.keyboard.down('a')
    await line('You’re out of the water')
    await page.keyboard.up('a')
    await picture('18-out')
    // The steps after this carry on from where they were
    const { place: where, spot, looks, off } = before
    await skip((save) => Object.assign(save, { place: where, spot, looks, off }))
  })

  await step('goes twice as fast on a bicycle', async () => {
    await skip((save) => {
      if (!save.kit.includes('bicycle')) save.kit.push('bicycle')
      save.slots[7] = 'bicycle'
      save.off = ['bicycle']
    })
    const { land } = mapOf('KE-15')
    const slot = game.getByRole('button', { name: 'Slot 8: Bicycle' })
    /** How far they go in half a second, there and back */
    const goes = async () => {
      const from = await standing(land.size)
      await page.keyboard.down('ArrowDown')
      await page.waitForTimeout(500)
      const to = await standing(land.size)
      await page.keyboard.up('ArrowDown')
      await page.keyboard.down('ArrowUp')
      await page.waitForTimeout(500)
      await page.keyboard.up('ArrowUp')
      return Math.hypot(to.x - from.x, to.y - from.y)
    }
    const walked = await goes()
    await tap('v')
    await game.locator('[aria-label="Slot 8: Bicycle"][aria-pressed=true]').waitFor()
    await picture('23-bicycle')
    const rode = await goes()
    assert(rode > walked * 1.6 && rode < walked * 2.4, `Walked ${walked} and rode ${rode}`)
    await slot.click()
    await game.locator('[aria-label="Slot 8: Bicycle"][aria-pressed=false]').waitFor()
  })

  await step('walks with a thumb on a phone, and uses buttons with the other', async () => {
    if (await sheet.isVisible()) await tap('Escape')
    const { land } = mapOf('KE-15')
    const wire = await page.context().newCDPSession(page)
    await wire.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 2 })
    /** Move the fingers that are down */
    const fingers = async (...at: [x: number, y: number][]) => {
      const touchPoints = at.map(([x, y], id) => ({ x, y, id }))
      await wire.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints })
    }
    const down = (...at: [x: number, y: number][]) =>
      wire.send('Input.dispatchTouchEvent', {
        type: 'touchStart',
        touchPoints: at.map(([x, y], id) => ({ x, y, id })),
      })
    const up = () => wire.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    /** How far they go with the thumb pushed this far, there and back so that they end up near the start */
    const goes = async (push: number) => {
      const from = await standing(land.size)
      await down([200, 480])
      await fingers([200, 480 + push / 2])
      await fingers([200, 480 + push])
      await page.waitForTimeout(500)
      const to = await standing(land.size)
      await fingers([200, 480 - push])
      await page.waitForTimeout(500)
      await up()
      return Math.hypot(to.x - from.x, to.y - from.y)
    }
    const [little, far] = [await goes(14), await goes(90)]
    assert(little > 4, `They only went ${little}`)
    assert(Math.abs(far - little) < far * 0.25, `A little push went ${little} and a big one ${far}`)

    // A press on the ground doesn't take them anywhere
    const still = await standing(land.size)
    await down([120, 420])
    await up()
    await page.waitForTimeout(400)
    assert.deepEqual(await standing(land.size), still, 'A press walks nowhere')
    // Though it raises their camera, if there was an animal under it
    if (await game.locator('.finder').isVisible()) await press('Put away')

    // The feed and where they are let a thumb through
    await down([60, 110])
    await fingers([60, 170])
    await game.locator('.stick span').waitFor()
    // The other thumb still works the buttons
    const box = await game.locator('.more').boundingBox()
    assert(box)
    await down([60, 170], [box.x + 20, box.y + 20])
    const other = { x: box.x + 20, y: box.y + 20, id: 1 }
    await wire.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [other] })
    await game.locator('.screens').waitFor()
    await up()
    await game.locator('.stick span').waitFor({ state: 'hidden' })
    await press('Screens')
    await game.locator('.screens').waitFor({ state: 'hidden' })
    await wire.send('Emulation.setTouchEmulationEnabled', { enabled: false })
  })

  await step('pinches the camera and the maps, and keeps clear of the notch', async () => {
    const wire = await page.context().newCDPSession(page)
    await wire.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 2 })
    const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', at: [number, number][]) =>
      wire.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: at.map(([x, y], id) => ({ x, y, id })),
      })
    /** What Life says when a phone's notch is over the frame */
    const covered = (area: Record<string, number>) =>
      page.evaluate((area) => {
        const to = document.querySelector('iframe')
        const message = { life: 1, type: 'safe-area', ...area }
        to?.contentWindow?.postMessage(message, new URL(to.src).origin)
      }, area)
    /** Two fingers either side of a point, from this far apart to that */
    const pinch = async (x: number, y: number, from: number, to: number) => {
      const at = (apart: number): [number, number][] => [
        [x - apart / 2, y],
        [x + apart / 2, y],
      ]
      await send('touchStart', at(from))
      for (let i = 1; i <= 8; i++) await send('touchMove', at(from + ((to - from) * i) / 8))
      await send('touchEnd', [])
      await page.waitForTimeout(150)
    }
    await page.setViewportSize({ width: 390, height: 780 })
    await skip((save) => {
      save.camera = 'everyday-camera'
      save.lens = ''
    })
    await tap('1')
    const zoom = game.getByRole('slider', { name: 'Zoom' })
    await zoom.waitFor()
    const at = async () => Number(await zoom.inputValue())
    assert.equal(await at(), 50)
    await picture('28-before-pinch')
    await pinch(200, 380, 100, 130)
    const closer = await at()
    assert(closer > 60, `Spreading two fingers zooms in, and it went to ${closer}`)
    await picture('28-pinched')
    await pinch(200, 380, 130, 100)
    assert(Math.abs((await at()) - 50) < 1, 'And back again')
    await press('Put away')

    // On its side, with the notch on the left
    await page.setViewportSize({ width: 844, height: 390 })
    await covered({ top: 0, right: 59, bottom: 21, left: 59 })
    await page.waitForTimeout(300)
    const clear = async (what: string) => {
      for (const each of await game.locator(what).all()) {
        const box = (await each.isVisible()) && (await each.boundingBox())
        if (box) assert(box.x >= 59 && box.x + box.width <= 785, `${what} is under the notch`)
      }
    }
    const map = await view.boundingBox()
    assert(map?.x === 0 && map.width === 844, 'The map runs under the notch')
    await clear('.hud button')
    await picture('28-notch')
    await tap('1')
    await clear('.finder')
    await picture('28-notch-camera')
    await press('Put away')
    await press('Screens')
    await clear('.screens')
    await press('Kit')
    await game.getByRole('dialog', { name: 'Kit' }).waitFor()
    await clear('.sheet')
    await picture('28-notch-kit')
    await tap('Escape')

    // The world, then one country
    await page.setViewportSize({ width: 390, height: 780 })
    await covered({ top: 0, right: 0, bottom: 0, left: 0 })
    await press('Screens')
    await press('Menu')
    await press('World map')
    await page.waitForTimeout(300)
    await picture('28-globe')
    await pinch(200, 250, 80, 240)
    await picture('28-globe-pinched')
    await game
      .locator('#panel')
      .getByRole('button', { name: /^Open / })
      .click()
    await game.locator('[data-map]').first().waitFor()
    await page.waitForTimeout(200)
    await picture('28-country')
    await pinch(200, 250, 80, 240)
    await picture('28-country-pinched')
    // A press still finds the map under it
    await send('touchStart', [[200, 250]])
    await send('touchEnd', [])
    await game.locator('#chosen h3').waitFor()
    await picture('28-country-pressed')
    await press('Globe')
    await tap('Escape')
    await wire.send('Emulation.setTouchEmulationEnabled', { enabled: false })
    await page.setViewportSize({ width: 1200, height: 860 })
  })

  await step('holds still under a finger, whichever way up the phone is', async () => {
    // The last step left the menu open
    if (await sheet.isVisible()) await tap('Escape')
    /** Whether a swipe that starts on something could move the page */
    const moves = (selector: string) =>
      game
        .locator(selector)
        .first()
        .evaluate((on) => {
          const swipe = (type: string) => new Event(type, { bubbles: true, cancelable: true })
          const at = (type: string) => Object.assign(swipe(type), { touches: [{}] })
          on.dispatchEvent(at('touchstart'))
          return on.dispatchEvent(at('touchmove'))
        })
    for (const [width, height] of [
      [390, 780],
      [375, 560],
      [874, 402],
    ] as const) {
      await page.setViewportSize({ width, height })
      await page.waitForTimeout(300)
      const size = `${width} by ${height}`
      const over = await game.locator('body').evaluate(() => {
        const { scrollWidth, scrollHeight } = document.documentElement
        const out = [
          ...document.querySelectorAll(
            '.where, .tracker, .small, .log, .more, .slot-bar, .hud .middle',
          ),
        ].filter((each) => {
          const { left, top, right, bottom } = each.getBoundingClientRect()
          return left < 0 || top < 0 || right > innerWidth || bottom > innerHeight
        })
        const scrolls = scrollWidth > innerWidth || scrollHeight > innerHeight
        return [...out.map(({ className }) => className), ...(scrolls ? ['the page'] : [])]
      })
      assert.deepEqual(over, [], `Off the screen at ${size}`)
      for (const each of ['#view canvas', '.slot-bar', '.where'])
        assert(!(await moves(each)), `A swipe on ${each} moves the page at ${size}`)
    }
    await press('Screens')
    await game.locator('.dock').getByRole('button', { name: 'Menu' }).click()
    await sheet.locator('.menu').getByRole('button', { name: 'How to play' }).click()
    await sheet.locator('h3').first().waitFor()
    assert(await moves('.sheet .inside h3'), 'Help scrolls under a finger')
    assert(!(await moves('.sheet header')), 'and its heading doesn’t')
    await tap('Escape')
    await page.setViewportSize({ width: 1200, height: 860 })
  })

  await step('goes straight back to the same spot when they reload for a new version', async () => {
    // Pretend that the server has moved on, which the page hears when it sends a backup
    await page.route('**/api/backup', async (route) => {
      const response = await route.fetch()
      await route.fulfill({ response, json: { ...(await response.json()), newer: true } })
    })
    await skip((save) => {
      save.place = 'GB-ENG-07'
      save.spot = [0, 0, 0]
    })
    const { land } = mapOf('GB-ENG-07')
    const reload = game.getByRole('button', { name: 'Reload' })
    await press('Menu')
    await press('Leaderboard')
    await sheet.locator('.board li').first().waitFor()
    // Their name on Life stays there, so they pick one for here
    await sheet.getByText('You', { exact: true }).waitFor()
    assert.equal(await sheet.getByText('Sam Rivers').count(), 0)
    await picture('26-board-naming')
    await sheet.getByLabel('Name on the leaderboard').fill('Foxy')
    await sheet.getByRole('button', { name: 'Use this name' }).click()
    await sheet.locator('.board li', { hasText: 'Foxy' }).waitFor()
    await sheet.getByRole('button', { name: 'Change my name here' }).waitFor()
    await tap('Escape')
    if (await sheet.isVisible()) await tap('Escape')
    await reload.waitFor()
    const first = await standing(land.size)
    for (const way of ['ArrowDown', 'ArrowRight']) {
      await page.keyboard.down(way)
      await page.waitForTimeout(700)
      await page.keyboard.up(way)
    }
    await page.waitForTimeout(200)
    const before = await standing(land.size)
    assert(Math.hypot(before.x - first.x, before.y - first.y) > 40, 'They walked')
    await picture('26-new-version')
    await reload.click()
    // No title to press Play on, and they haven't moved
    // It can be too quick to see, as everything's here already, but it's never Play
    await game.getByText('Going back to your game').waitFor({ state: 'attached' })
    await place.getByText('The Weald').waitFor()
    await page.waitForTimeout(300)
    await picture('26-reloaded')
    const after = await standing(land.size)
    assert(Math.hypot(after.x - before.x, after.y - before.y) < 6, 'They’re where they were')
    await page.unroute('**/api/backup')
  })

  await step('has several games on Life, and picks between them', async () => {
    await page.setViewportSize({ width: 1200, height: 860 })
    await page.goto(`${LIFE}/games/far-afield`)
    await press('Your games')
    await game.getByRole('button', { name: /^Game 1/ }).waitFor()
    await press('New game')
    await press('Back to your games')
    await press('Your games')
    await press('New game')
    await press('Make your character')
    await press('Choose where to start')
    await press('Start in Edinburgh')
    await place.getByText('Edinburgh').waitFor()
    await page.goto(`${LIFE}/games/far-afield`)
    await press('Your games')
    await game.getByRole('button', { name: /^Game 2/ }).waitFor()
    await picture('27-life-games')
    await press(/^Game 1/)
    await place.getByText('The Weald').waitFor()
    // And that's the one that Play opens from now on
    await open()
    await place.getByText('The Weald').waitFor()
  })

  await step('plays on its own away from Life, and comes back to the same game', async () => {
    await page.setViewportSize({ width: 1200, height: 860 })
    await page.goto(GAME)
    // Chromium reads the manifest as it would to install the game
    const chrome = await device.newCDPSession(page)
    const manifest = await chrome.send('Page.getAppManifest')
    await chrome.detach()
    assert(manifest.data?.includes('Far Afield'), 'the page’s policy lets its manifest load')
    assert.deepEqual(manifest.errors, [])
    await page.getByRole('button', { name: 'Play' }).click()
    await page.getByRole('button', { name: 'Make your profile' }).click()
    const next = page.getByRole('button', { name: 'Make your character' })
    await next.click()
    await page.getByText('Type a name first').waitFor()
    await page.getByLabel('Your name').fill('  Sam   Fox ')
    await page.setViewportSize({ width: 390, height: 780 })
    await picture('27-profile-phone')
    await page.setViewportSize({ width: 1200, height: 860 })
    await picture('27-profile')
    await page.getByLabel('Your name').press('Enter')
    await page.getByRole('tab', { name: 'Outfit' }).click()
    await page.getByRole('button', { name: 'Birder' }).click()
    await page.getByRole('button', { name: 'Choose where to start' }).click()
    await page.getByRole('button', { name: 'Start in Edinburgh' }).click()
    await page.locator('.where h2', { hasText: 'Edinburgh' }).waitFor()
    await page.waitForTimeout(500)
    await picture('28-alone')
    await tap('Escape')
    await page.locator('.menu').waitFor()
    assert.equal(await page.getByText(/on Life/).count(), 0)
    await page.getByText('Playing as Sam Fox').waitFor()
    await page.getByRole('button', { name: 'Settings' }).click()
    await page.getByLabel('Your name').fill('Robin')
    await page.getByRole('button', { name: 'Save', exact: true }).click()
    await page.getByText('Saved.').waitFor()
    await page.reload()
    await page.getByText('Welcome back, Robin.').waitFor()
    await page.getByRole('button', { name: 'Play' }).click()
    await page.locator('.where h2', { hasText: 'Edinburgh' }).waitFor()
  })

  await step('says how to play full screen on an iPhone, and takes the game there', async () => {
    const userAgent = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) Safari/604.1'
    const phone = { userAgent, viewport: { width: 440, height: 956 }, hasTouch: true }
    const browsing = await browser.newContext(phone)
    const tab = await browsing.newPage()
    await tab.goto(GAME)
    await tab.getByRole('button', { name: 'Play full screen' }).click()
    await tab.getByText('Press Add to Home Screen').waitFor()
    await tab.screenshot({ path: `${pictures}/29-full-screen.png` })
    await tab.keyboard.press('Escape')
    await tab.getByRole('button', { name: 'Play', exact: true }).click()
    await tab.getByRole('button', { name: 'Make your profile' }).click()
    await tab.getByLabel('Your name').fill('Ash')
    await tab.getByLabel('Your name').press('Enter')
    await tab.getByRole('button', { name: 'Choose where to start' }).click()
    await tab.getByRole('button', { name: 'Start in Nairobi' }).click()
    await tab.locator('.where h2', { hasText: 'Nairobi' }).waitFor()
    await tab.keyboard.press('Escape', { delay: 60 })
    const sent = tab.waitForResponse((answer) => answer.url().endsWith('/api/backup'))
    await tab.locator('.menu').getByRole('button', { name: 'Play full screen' }).click()
    assert((await sent).ok(), 'It’s backed up first')

    // iOS copies the cookies and nothing else
    const added = await browser.newContext(phone)
    await added.addCookies(await browsing.cookies())
    await added.addInitScript(() => Object.defineProperty(navigator, 'standalone', { value: true }))
    const app = await added.newPage()
    await app.goto(GAME)
    await app.getByText('Welcome back, Ash.').waitFor()
    await app.getByRole('button', { name: 'Play', exact: true }).waitFor()
    assert.equal(await app.getByRole('button', { name: 'Play full screen' }).count(), 0)
    await app.getByRole('button', { name: 'Play', exact: true }).click()
    await app.locator('.where h2', { hasText: 'Nairobi' }).waitFor()
    await app.waitForTimeout(500)
    await app.screenshot({ path: `${pictures}/29-home-screen.png` })
    await browsing.close()
    await added.close()
  })

  await step('starts another game of its own, and keeps the first', async () => {
    // As the version before this one left it
    await aside.evaluate(() => localStorage.removeItem('far-afield-guests'))
    await page.reload()
    await page.getByRole('button', { name: 'Your games' }).click()
    await page.getByRole('button', { name: /^Robin/ }).waitFor()
    await page.getByRole('button', { name: 'New game' }).click()
    await page.getByRole('button', { name: 'Make your profile' }).click()
    assert.equal(await page.getByLabel('Your name').inputValue(), '')
    await page.getByLabel('Your name').fill('Wren')
    await page.getByLabel('Your name').press('Enter')
    await page.getByRole('button', { name: 'Choose where to start' }).click()
    await page.getByRole('button', { name: 'Start in Nairobi' }).click()
    await page.locator('.where h2', { hasText: 'Nairobi' }).waitFor()
    await page.reload()
    await page.getByText('Welcome back, Wren.').waitFor()
    await page.waitForTimeout(300)
    await picture('28-title')
    await page.getByRole('button', { name: 'Your games' }).click()
    await page.getByRole('button', { name: /^Wren/ }).waitFor()
    await picture('28-games')
    await page.setViewportSize({ width: 390, height: 780 })
    await picture('28-games-phone')
    await page.setViewportSize({ width: 844, height: 390 })
    await picture('28-games-phone-side')
    await page.setViewportSize({ width: 1200, height: 860 })
    await page.setViewportSize({ width: 844, height: 390 })
    await page.getByRole('button', { name: 'Back', exact: true }).click()
    await page.getByRole('button', { name: 'Play' }).waitFor()
    await picture('28-title-phone-side')
    await page.setViewportSize({ width: 1200, height: 860 })
    await page.getByRole('button', { name: 'Your games' }).click()
    await page.getByRole('button', { name: /^Robin/ }).click()
    await page.locator('.where h2', { hasText: 'Edinburgh' }).waitFor()
    await page.reload()
    await page.getByText('Welcome back, Robin.').waitFor()
    await page.getByRole('button', { name: 'Play' }).click()
    await page.locator('.where h2', { hasText: 'Edinburgh' }).waitFor()
  })

  /** Minutes past midnight, from the corner of the screen */
  const onClock = async (where: Locator) => {
    const [, hours, minutes] = /(\d\d):(\d\d)/.exec(await where.innerText()) ?? []
    return Number(hours) * 60 + Number(minutes)
  }

  /** Someone playing away from Life, on this page */
  const alone = (page: Page) => ({
    play: async () => {
      await page.goto(GAME)
      await page.getByRole('button', { name: 'Play' }).click()
    },
    arrives: () => page.locator('.where h2', { hasText: 'Edinburgh' }).waitFor(),
    async menu(name: string | RegExp) {
      // Escape closes whatever's open, and opens the menu if nothing is
      for (let i = 0; i < 4 && !(await page.locator('.menu').isVisible()); i++) {
        await page.keyboard.press('Escape', { delay: 60 })
        await page.waitForTimeout(300)
      }
      await page.locator('.menu').getByRole('button', { name }).click()
    },
    /** Looking at the leaderboard sends a backup first */
    async scores() {
      await this.menu('Leaderboard')
      await page.getByText('Everyone’s here, wherever they play').waitFor()
    },
    async wait(how: string) {
      await this.menu(/^Wait/)
      await page.getByRole('button', { name: how }).click()
      await page.locator('.sheet').waitFor({ state: 'hidden' })
    },
  })

  await step('shows everyone on one leaderboard, and where they play', async () => {
    await alone(page).scores()
    await page.locator('.board li', { hasText: 'Life' }).getByText('Foxy').waitFor()
    await picture('29-leaderboard')
    await page.setViewportSize({ width: 390, height: 780 })
    await picture('29-leaderboard-phone')
    await page.setViewportSize({ width: 1200, height: 860 })
  })

  await step('brings the game back on another device, and asks which to keep', async () => {
    const key = await aside.evaluate(() => localStorage.getItem('far-afield-guest') ?? '')
    const other = await (await browser.newContext(looks)).newPage()
    other.setDefaultTimeout(8000)
    const [here, there] = [alone(page), alone(other)]
    await there.play()
    await other.getByRole('button', { name: 'Make your profile' }).click()
    await other.getByRole('button', { name: 'I already have a game' }).click()
    await other.getByLabel('Your save key').fill('not a key')
    await other.getByRole('button', { name: 'Get my game' }).click()
    await other.getByText('That isn’t a save key').waitFor()
    await other.screenshot({ path: `${pictures}/30-save-key.png` })
    await other.getByLabel('Your save key').fill(key.replaceAll('"', '').toLowerCase())
    await other.getByRole('button', { name: 'Get my game' }).click()
    await other.getByText('Welcome to Far Afield').waitFor({ state: 'hidden' })
    await other.getByRole('button', { name: 'Play' }).click()
    await there.arrives()
    // Going back to the last backup drops what's been done here since
    const clock = other.locator('.where')
    await there.menu('Backup and restore')
    await other.getByText('There’s nothing new to send').waitFor()
    await other.keyboard.press('Escape')
    const before = await onClock(clock)
    await there.wait('12 hours')
    await there.menu('Backup and restore')
    await other.getByText('You’ve done more since').waitFor()
    await other.screenshot({ path: `${pictures}/30-backups.png` })
    await other.setViewportSize({ width: 390, height: 780 })
    await other.screenshot({ path: `${pictures}/30-backups-phone.png` })
    await other.setViewportSize({ width: 1200, height: 860 })
    await other.getByRole('button', { name: 'Restore from the cloud' }).click()
    await other.getByRole('button', { name: 'Yes, restore it' }).click()
    await other.getByRole('button', { name: 'Play' }).click()
    await there.arrives()
    const gone = ((await onClock(clock)) - before + 24 * 60) % (24 * 60)
    assert(gone < 180, `${gone} minutes have gone by, so the wait is still there`)
    // Both go on from there, and neither knows about the other
    await there.wait('3 hours')
    await there.scores()
    await here.wait('3 hours')
    await here.menu('Leaderboard')
    await page.getByText('You’ve played on another device since').first().waitFor()
    await here.play()
    await page.getByText('You’ve also played on another device').waitFor()
    await picture('30-two-games')
    await page.getByRole('button', { name: 'The game from the other device' }).click()
    await here.arrives()
    await here.scores()
    await other.context().close()
  })

  await step('gets new base data while it loads, and plays without a connection', async () => {
    const release = await (await fetch(`${GAME}/api/base?format=4`)).json()
    const world = JSON.parse(
      await (await fetch(`${GAME}/api/base/${release.files.world.hash}`)).text(),
    )
    for (const town of world.towns) if (town.name === 'Edinburgh') town.name = 'Auld Reekie'
    const text = JSON.stringify(world)
    const hash = await hashOf(text)
    const files = { ...release.files, world: { hash, bytes: Buffer.byteLength(text) } }
    await page.route('**/api/base?*', (route) => route.fulfill({ json: { name: 'newer', files } }))
    const asked: string[] = []
    await page.route('**/api/base/*', async (route) => {
      asked.push(route.request().url())
      await page.waitForTimeout(600)
      await picture('31-updating')
      await route.fulfill({ body: text })
    })
    const updating = page.getByText('Updating…').waitFor()
    await page.goto(GAME)
    await updating
    await page.getByRole('button', { name: 'Play' }).click()
    await page.locator('.where h2', { hasText: 'Auld Reekie' }).waitFor()
    assert.equal(asked.length, 1, 'It only gets what changed')
    await page.route('**/api/**', (route) => route.abort())
    await alone(page).play()
    await page.locator('.where h2', { hasText: 'Auld Reekie' }).waitFor()
    await alone(page).wait('3 hours')
    await alone(page).menu('Leaderboard')
    await page.getByText('You seem to be offline').waitFor()
  })

  await step('opens as an app with no connection, and moves to a new version', async () => {
    const installed = await browser.newContext({ ...looks, serviceWorkers: 'allow' })
    const app = await installed.newPage()
    const atTitle = () => app.getByRole('button', { name: 'Play', exact: true }).waitFor()
    /** Until the whole of a version is on the device and in use */
    const kept = async (name: string) => {
      const look = async (name: string) =>
        navigator.serviceWorker.controller?.state === 'activated' &&
        (await caches.has(`far-afield-${name}`))
      const isKept = () => app.evaluate(look, name)
      for (let tries = 0; !(await isKept()); tries++) {
        assert(tries < 80, `Keeps all of ${name}`)
        await app.waitForTimeout(100)
      }
    }
    const nameIn = (worker: string) => /"name":"([0-9a-f]{12})"/.exec(worker)?.[1] ?? ''
    const worker = await (await fetch(`${GAME}/sw.js`)).text()
    await app.goto(GAME)
    await kept(nameIn(worker))

    await installed.setOffline(true)
    await app.reload()
    await atTitle()
    await app.getByRole('button', { name: 'Play', exact: true }).click()
    await app.getByRole('button', { name: 'Make your profile' }).click()
    await app.getByLabel('Your name').fill('Wren')
    await app.getByLabel('Your name').press('Enter')
    await app.getByRole('button', { name: 'Choose where to start' }).click()
    await app.getByRole('button', { name: 'Start in Nairobi' }).click()
    await app.locator('.where h2', { hasText: 'Nairobi' }).waitFor()
    // Fonts, and the outline of somewhere that isn't open, are part of it
    const has = await app.evaluate(async () => {
      const place = await fetch('/seeds/FR.json')
      const fonts = [...(await document.fonts.ready)].map(({ status }) => status)
      return { place: place.ok, fonts: fonts.includes('loaded') && !fonts.includes('error') }
    })
    assert.deepEqual(has, { place: true, fonts: true })
    await app.screenshot({ path: `${pictures}/32-offline.png` })
    await app.reload()
    await app.getByText('Welcome back, Wren.').waitFor()
    await atTitle()

    // It sends what's been waiting once there's a connection
    await app.getByRole('button', { name: 'Play', exact: true }).click()
    await app.locator('.where h2', { hasText: 'Nairobi' }).waitFor()
    const sent = app.waitForResponse((answer) => answer.url().endsWith('/api/backup'))
    await installed.setOffline(false)
    assert((await sent).ok(), 'It’s backed up when it’s back online')

    // A newer release, with one file changed
    const page = (await (await fetch(GAME)).text()).replace('<title>Far Afield', '<title>Newer')
    const name = 'abcdef012345'
    changed.set('/', page)
    const list = worker.replace(/("\/":")[0-9a-f]+/, `$1${'0'.repeat(64)}`)
    changed.set('/sw.js', list.replace(nameIn(worker), name))
    const asked: string[] = []
    installed.on('response', (answer) => {
      if (!answer.fromServiceWorker()) asked.push(new URL(answer.url()).pathname)
    })
    await app.evaluate(async () => (await navigator.serviceWorker.ready).update())
    await app.getByRole('button', { name: 'Reload' }).click()
    await app.waitForFunction(() => document.title === 'Newer')
    await app.locator('.where h2', { hasText: 'Nairobi' }).waitFor()
    await kept(name)
    assert.deepEqual(
      // Browsers don't always mention the worker itself
      asked.filter((path) => !path.startsWith('/api/') && path !== '/sw.js'),
      ['/'],
      'It only gets what changed',
    )
    changed.clear()
    await installed.close()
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
