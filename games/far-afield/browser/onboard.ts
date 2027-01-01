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

    /** Whether the map fills the window and no more, with the bars round it in the game's green */
    const fits = async () => {
      await page.waitForTimeout(100)
      const { map, where, slots, tall, pinned, colours } = await page.evaluate(() => {
        const box = (selector: string) => {
          const { top, bottom } = document.querySelector(selector)?.getBoundingClientRect() ?? {}
          return { top: top ?? NaN, bottom: bottom ?? NaN }
        }
        const [map, where, slots] = [box('#view canvas'), box('.where'), box('.slot-bar')]
        const { body, documentElement } = document
        const theme = document.createElement('i')
        theme.style.color =
          document.querySelector<HTMLMetaElement>('[name=theme-color]')?.content ?? ''
        const backs = [body, documentElement].map((each) => getComputedStyle(each).backgroundColor)
        const { position } = getComputedStyle(body)
        return {
          ...{ map, where, slots, tall: innerHeight, pinned: position === 'fixed' },
          colours: [theme.style.color, ...backs],
        }
      })
      assert(pinned, 'The page never moves')
      assert.deepEqual([map.top, map.bottom].map(Math.round), [0, tall], 'The map fits the window')
      assert.equal(new Set(colours).size, 1, `One colour all round, not ${colours}`)
      assert(where.top >= 0 && where.top < 40, `Where they are is at ${where.top}`)
      assert(slots.bottom <= tall && slots.bottom > tall - 90, `The slots end at ${slots.bottom}`)
    }

    // Most people first get here from an invite, which goes from the address once it's been read
    await page.goto(`${GAME}/caught/lion/group`)
    await page.getByText('Someone caught a photo of a pride of lions').waitFor()
    await press(button('Play'))
    assert.equal(page.url(), `${GAME}/`)
    await press(button('Make your profile'))
    await press(page.getByLabel('Your name'))
    await page.keyboard.type('Sam')
    await press(button('Make your character'))
    await press(page.getByRole('tab', { name: 'Outfit' }))
    await press(button('Birder'))
    await press(button('Choose where to start'))
    await press(button('Start in Nairobi'))
    await page.locator('.where h2', { hasText: 'Nairobi' }).waitFor()
    await page.locator('.sheet').waitFor({ state: 'hidden' })
    await fits()
    await page.keyboard.press('Escape', { delay: 60 })
    await page.locator('.sheet .menu').waitFor()
    await press(button('Close'))
    await page.locator('.sheet').waitFor({ state: 'hidden' })
    await fits()
    // Laid out as the installed app, which these browsers can't be
    await page.evaluate(() => {
      for (const sheet of document.styleSheets)
        for (const rule of sheet.cssRules)
          if (rule instanceof CSSMediaRule && rule.media.mediaText.includes('display-mode'))
            rule.media.mediaText = 'all'
    })
    await fits()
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
