/**
 * Gets from the title into a new game, the way someone would the first time, in each browser on each
 * device. It's the one check to run before every merge. Phones and tablets press with a finger.
 *
 * `--built` uses the last build, and `--only=safari,phone` runs the ones with those words.
 */
import assert from 'node:assert/strict'
import { execSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { type BrowserType, chromium, devices, type Locator, webkit } from 'playwright'
import { serveOutput } from './serve.ts'

const PORT = 5193
const GAME = `http://localhost:${PORT}`
Object.assign(process.env, {
  LIFE_ORIGIN: 'http://localhost:4413',
  LIFE_API: 'http://localhost:4413',
  LIFE_CLIENT_ID: 'far-afield',
  LIFE_CLIENT_SECRET: 'pretend-secret',
  SESSION_SECRET: 'only-for-this-test-only-for-this-test',
})
const root = `${import.meta.dirname}/..`
const pictures = `${root}/test-results`
mkdirSync(pictures, { recursive: true })
if (!process.argv.includes('--built')) execSync('pnpm build', { cwd: root, stdio: 'inherit' })

/** Every browser on an iPhone or iPad is Safari underneath, so Chrome there gets Safari's engine */
const RUNS: [name: string, engine: BrowserType, device: string][] = [
  ['Safari on a phone', webkit, 'iPhone 15 Pro Max'],
  ['Safari on a tablet', webkit, 'iPad Pro 11'],
  ['Safari on a computer', webkit, 'Desktop Safari'],
  ['Chrome on an iPhone', webkit, 'iPhone 15 Pro Max'],
  ['Chrome on a phone', chromium, 'Pixel 7'],
  ['Chrome on a tablet', chromium, 'Galaxy Tab S4'],
  ['Chrome on a computer', chromium, 'Desktop Chrome'],
]
const only = process.argv.find((each) => each.startsWith('--only='))?.slice(7)
const wanted = RUNS.filter(
  ([name]) => !only || only.split(',').every((word) => name.toLowerCase().includes(word)),
)
assert(wanted.length, `Nothing is called ${only}`)

const { server } = await serveOutput(PORT)

async function onboard(name: string, engine: BrowserType, device: string) {
  const browser = await engine.launch()
  try {
    const looks = { ...devices[device], deviceScaleFactor: 1 }
    if (name === 'Chrome on an iPhone')
      looks.userAgent = String(looks.userAgent).replace(/Version\/\S+/, 'CriOS/143.0.0.0')
    const page = await (await browser.newContext(looks)).newPage()
    page.setDefaultTimeout(15_000)
    const problems: string[] = []
    page.on('pageerror', (error) => problems.push(String(error)))
    const press = (on: Locator) => (looks.hasTouch ? on.tap() : on.click())
    const button = (words: string) => page.getByRole('button', { name: words, exact: true })

    /** Whether the map reaches past the window on an iPhone, with what's over the map still in it */
    const fills = async () => {
      await page.waitForTimeout(100)
      const { map, where, slots, tall, whole } = await page.evaluate(() => {
        const box = (selector: string) => {
          const { top, bottom } = document.querySelector(selector)?.getBoundingClientRect() ?? {}
          return { top: top ?? NaN, bottom: bottom ?? NaN }
        }
        const [map, where, slots] = [box('#view canvas'), box('.where'), box('.slot-bar')]
        return { map, where, slots, tall: innerHeight, whole: screen.height }
      })
      const past = /iPhone/.test(looks.userAgent ?? '') ? whole - tall : 0
      const ends = [map.top, map.bottom].map(Math.round)
      assert.deepEqual(
        ends,
        [0 - Math.min(past, 80), tall + Math.max(0, past - 20)],
        'The map fills the screen',
      )
      assert(where.top >= 0 && where.top < 40, `Where they are is at ${where.top}`)
      assert(slots.bottom <= tall && slots.bottom > tall - 90, `The slots end at ${slots.bottom}`)
    }

    await page.goto(GAME)
    await press(button('Play'))
    await press(button('Make your profile'))
    await press(page.getByLabel('Your name'))
    await page.keyboard.type('Sam')
    // A phone's keyboard moves any page that can move, and then presses miss. None here has one
    const pinned = await page.evaluate(() => getComputedStyle(document.body).position)
    assert.equal(pinned, 'fixed', 'The page is pinned while they type')
    await press(button('Make your character'))
    await press(page.getByRole('tab', { name: 'Outfit' }))
    await press(button('Birder'))
    await press(button('Choose where to start'))
    await press(button('Start in Nairobi'))
    await page.locator('.where h2', { hasText: 'Nairobi' }).waitFor()
    await page.locator('.sheet').waitFor({ state: 'hidden' })
    const free = await page.evaluate(() => getComputedStyle(document.body).position)
    assert.notEqual(free, 'fixed', 'The map runs under the toolbar while they play')
    await fills()
    // Opening a panel pins the page, and closing it has to put everything back
    await page.keyboard.press('Escape', { delay: 60 })
    await page.locator('.sheet .menu').waitFor()
    await press(button('Close'))
    await page.locator('.sheet').waitFor({ state: 'hidden' })
    await fills()
    await page.screenshot({
      path: `${pictures}/onboard-${name.toLowerCase().replaceAll(' ', '-')}.png`,
    })
    assert.deepEqual(problems, [])
  } finally {
    await browser.close()
  }
}

const failed: string[] = []
await Promise.all(
  wanted.map(async ([name, engine, device]) => {
    try {
      await onboard(name, engine, device)
      console.log(`✓ ${name}`)
    } catch (error) {
      failed.push(name)
      console.error(`✗ ${name}\n${error}`)
    }
  }),
)
server.close()
process.exitCode = failed.length ? 1 : 0
