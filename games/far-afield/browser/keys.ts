/**
 * Plays the game with nothing but a keyboard, from the title on: starts a game, walks, takes a
 * photo, and opens every screen. In each screen it checks that the walking keys can get to
 * everything there is to press, and that everything can have a key of its own shown on it. Then it
 * changes the keys, arrows, Enter and Escape included, and plays with those.
 *
 * `--built` uses the last build.
 */
import assert from 'node:assert/strict'
import { execSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright'
import { dataOf, openBase } from '../src/base.ts'
import { guideTo, landAt, type Where, whereIs } from '../src/play/data.ts'
import { baseFiles } from '../src/seeds/plugin.ts'
import { readSeeds } from '../src/seeds/read.ts'
import { serveOutput } from './serve.ts'

const PORT = 5194
Object.assign(process.env, {
  LIFE_ORIGIN: 'http://localhost:4414',
  LIFE_API: 'http://localhost:4414',
  LIFE_CLIENT_ID: 'far-afield',
  LIFE_CLIENT_SECRET: 'pretend-secret',
  SESSION_SECRET: 'only-for-this-test-only-for-this-test',
})
const root = `${import.meta.dirname}/..`
const pictures = `${root}/test-results`
mkdirSync(pictures, { recursive: true })
if (!process.argv.includes('--built')) execSync('pnpm build', { cwd: root, stdio: 'inherit' })

const { server } = await serveOutput(PORT)
const browser = await chromium.launch()
const page = await (
  await browser.newContext({
    viewport: { width: 1200, height: 860 },
    reducedMotion: 'reduce',
    serviceWorkers: 'block',
  })
).newPage()
page.setDefaultTimeout(8000)
await page.route(/wikipedia|gbif/, (route) => route.abort())
const problems: string[] = []
page.on('pageerror', (error) => problems.push(String(error)))

const sheet = page.locator('.sheet')
const titled = (name: string) => page.getByRole('dialog', { name, exact: true }).waitFor()
const tap = async (...keys: string[]) => {
  for (const key of keys) await page.keyboard.press(key, { delay: 50 })
}
const hold = async (key: string, ms: number) => {
  await page.keyboard.down(key)
  await page.waitForTimeout(ms)
  await page.keyboard.up(key)
}
const picture = (name: string) => page.screenshot({ path: `${pictures}/keys-${name}.png` })
const on = () =>
  page.evaluate(() => {
    const at = document.activeElement as HTMLElement
    return at.getAttribute('aria-label') ?? at.closest('label')?.textContent ?? at.textContent ?? ''
  })

/** Press something by the key that's shown on it. */
async function byLabel(name: string | RegExp) {
  if (!(await page.locator('.labels kbd').count())) await tap('x')
  await page.locator('.labels kbd').first().waitFor()
  await page.waitForTimeout(80)
  const scope = (await sheet.isVisible()) ? sheet : page.locator('#title, #panel').last()
  const thing = scope.getByRole('button', { name }).or(scope.getByRole('tab', { name }))
  const box = await thing.first().boundingBox()
  assert(box, `${name} is there`)
  const code = await page.locator('.labels kbd').evaluateAll(
    (all, { x, y }) => {
      const far = (each: Element) => {
        const at = each.getBoundingClientRect()
        return Math.hypot(at.x - x, at.y - y)
      }
      return all.sort((a, b) => far(a) - far(b))[0]?.textContent
    },
    { x: box.x, y: box.y },
  )
  assert(code)
  await tap(...code.split(' '))
}

/** Everything in the panel that the walking keys never get to */
async function unreached(inBook = false): Promise<string[]> {
  const all = () =>
    sheet.evaluate((dialog) =>
      [
        ...dialog.querySelectorAll<HTMLElement>(
          'button, a[href], input, select, summary, [tabindex="0"]',
        ),
      ]
        .filter((each) => each.checkVisibility() && !each.matches(':disabled'))
        .map((each, i) => {
          each.dataset.n = String(i)
          return `${each.getAttribute('aria-label') ?? each.closest('label')?.textContent ?? each.textContent}`
        }),
    )
  const names = await all()
  const seen = new Set<string>()
  const at = () => page.evaluate(() => (document.activeElement as HTMLElement).dataset.n)
  await tap('ArrowDown')
  const start = await at()
  assert(start, 'Something has the focus')
  const left = [start]
  seen.add(start)
  while (left.length && seen.size < names.length) {
    const from = left.pop() as string
    // A field or a slider keeps left and right for itself
    for (const key of ['ArrowDown', 'ArrowRight', 'ArrowUp', 'ArrowLeft']) {
      await sheet.evaluate((dialog, n) => {
        const each = dialog.querySelector<HTMLElement>(`[data-n="${n}"]`)
        each?.focus()
        each?.scrollIntoView({ block: 'nearest' })
      }, from)
      const own = await page.evaluate(() =>
        document.activeElement?.matches('select, input:not([type=radio], [type=checkbox])'),
      )
      if (own && /Left|Right/.test(key)) continue
      // A long way down scrolls there first
      for (let tries = 0; tries < 12; tries++) {
        await page.keyboard.press(key)
        const now = await at()
        // Past the edge of a page is the next one, so go back
        if (inBook && (await sheet.locator('.number').textContent()) !== 'Page 1') {
          await tap('PageUp')
          assert.deepEqual(await all(), names)
          break
        }
        if (now === undefined || now === from) continue
        if (!seen.has(now)) left.push(now)
        seen.add(now)
        break
      }
    }
  }
  return names.filter((_, i) => !seen.has(String(i)))
}

const step = async (name: string, run: () => Promise<void>) => {
  await run()
  console.log(`✓ ${name}`)
}

try {
  await page.goto(`http://localhost:${PORT}`)
  await step('starts a game', async () => {
    await page.getByRole('button', { name: 'Play', exact: true }).waitFor()
    await page.waitForTimeout(200)
    assert.equal(await on(), 'Play')
    await tap('e')
    await titled('Welcome to Far Afield')
    assert(
      await page.evaluate(() => document.activeElement?.matches('.sheet button:focus-visible')),
      'Something’s picked out already',
    )
    await tap('e')
    await titled('Make your profile')
    await tap('ArrowDown')
    await page.keyboard.type('Wes')
    assert.equal(await page.getByLabel('Your name').inputValue(), 'Wes', 'Letters are for typing')
    await tap('Enter')
    await titled('Make your character')
    assert.deepEqual(await unreached(), [])
    await byLabel('Hair')
    await sheet.getByText('Curly').waitFor()
    await picture('character')
    // The one before a tab is always a step away
    await tap('[')
    await sheet.getByText('Skin').first().waitFor()
    await byLabel('Choose where to start')
    await titled('Where do you want to start?')
    await byLabel('Start in London')
    await page.locator('.where h2', { hasText: 'London' }).waitFor()
    await sheet.waitFor({ state: 'hidden' })
  })

  await step('walks with keys, and a mouse doesn’t', async () => {
    const marker = () => page.locator('.marker').getAttribute('style')
    await page.waitForTimeout(300)
    const before = await marker()
    await page.mouse.move(600, 600)
    await page.mouse.down()
    await page.mouse.move(700, 600, { steps: 5 })
    await page.waitForTimeout(500)
    assert.equal(await page.locator('.stick').isVisible(), false)
    await page.mouse.up()
    assert.equal(await marker(), before, 'Dragging a mouse doesn’t walk')
    await hold('d', 500)
    await page.waitForTimeout(200)
    assert.notEqual(await marker(), before, 'Keys walk')
    await picture('town')
  })

  await step('takes an Escape that another tool kept', async () => {
    // Vimium takes the focus away for Escape, and never passes it on
    await page.evaluate(() => (document.activeElement as HTMLElement).blur())
    await titled('Menu')
    await tap('Escape')
    await sheet.waitFor({ state: 'hidden' })
    assert(await page.evaluate(() => document.activeElement?.matches('#view object')))
  })

  await step('raises the camera and takes a photo', async () => {
    await tap('c')
    await page.locator('.finder').waitFor()
    await hold('a', 200)
    await picture('camera')
    await tap(' ')
    await page.locator('.shown p').first().waitFor()
    await tap('Escape')
    await page.locator('.finder').waitFor({ state: 'hidden' })
  })

  await step('gets to everything in every screen', async () => {
    await tap('x').catch(() => {})
    for (const [key, name] of [
      ['i', 'Kit'],
      ['q', 'Quests'],
      ['p', 'Album'],
      ['t', 'Achievements'],
      ['z', 'Wait'],
      ['Escape', 'Menu'],
      ['g', 'Guidebook'],
    ] as const) {
      await tap(key)
      await titled(name)
      await page.waitForTimeout(250)
      await picture(name.toLowerCase())
      if (await page.locator('.labels kbd').count()) await tap('x')
      assert.deepEqual(await unreached(name === 'Guidebook'), [], `Everything in ${name}`)
      await tap('Escape')
      await sheet.waitFor({ state: 'hidden' })
    }
    for (const name of ['Jobs', 'How to play', 'Backup and restore', 'Credits', 'Settings']) {
      await tap('Escape')
      await titled('Menu')
      await byLabel(new RegExp(`^${name}`))
      await page.waitForTimeout(200)
      if (name !== 'Settings') await tap('x')
      assert.deepEqual(await unreached(), [], `Everything in ${name}`)
      if (name === 'Settings') break
      // In a field, that key rubs out what's been typed
      await sheet.getByRole('button', { name: 'Close' }).focus()
      await tap('Backspace')
      await titled('Menu')
      await tap('Escape')
    }
  })

  await step('gets to everything in every shop', async () => {
    const guide = guideTo(dataOf(openBase(baseFiles(readSeeds()))))
    const { doors = [] } = landAt(guide, whereIs(guide, 'GB-ENG-T1') as Where)
    assert(doors.length > 5)
    for (const { id, x, y } of doors) {
      // Nothing's put back by the page that's open, as it isn't by then
      await page.goto(`http://localhost:${PORT}/seeds/FR.json`)
      await page.evaluate(
        (spot) =>
          new Promise<void>((done, lost) => {
            const opening = indexedDB.open('far-afield')
            opening.onsuccess = () => {
              const work = opening.result.transaction('things', 'readwrite')
              const things = work.objectStore('things')
              const all = things.openCursor(IDBKeyRange.bound('save/', 'save/~'))
              all.onsuccess = () => {
                const at = all.result
                if (!at) return
                at.value.save.spot = spot
                at.value.save.coins = 5000
                at.value.version++
                at.update(at.value)
                at.continue()
              }
              work.oncomplete = () => {
                opening.result.close()
                done()
              }
              work.onerror = () => lost(work.error)
            }
          }),
        [Math.round(x), Math.round(y + 12), 1],
      )
      await page.goto(`http://localhost:${PORT}`)
      await page.getByRole('button', { name: 'Play', exact: true }).waitFor()
      await page.waitForTimeout(100)
      await tap('e')
      await page.locator('.where h2', { hasText: 'London' }).waitFor()
      await page.waitForTimeout(150)
      await tap('w')
      await sheet.locator('h2').waitFor()
      if (await page.locator('.labels kbd').count()) await tap('x')
      assert.deepEqual(await unreached(), [], `Everything in ${id}`)
      await picture(`shop-${id}`)
    }
    await tap('Escape')
    await sheet.waitFor({ state: 'hidden' })
    await tap('Escape')
    await titled('Menu')
    await byLabel(/^Settings/)
  })

  await step('changes any key, Escape and the arrows included', async () => {
    const change = async (name: RegExp, key: string) => {
      await sheet.getByRole('button', { name }).focus()
      await tap('Enter')
      await sheet.getByText('Press a key').waitFor()
      await tap(key)
    }
    if (await page.locator('.labels kbd').count()) await tap('x')
    await sheet.locator('.keys').first().scrollIntoViewIfNeeded()
    await change(/^Right, second key/, 'k')
    await sheet.getByRole('button', { name: /^Right, second key: K/ }).waitFor()
    // Only having one key, the camera keeps it
    await change(/^Kit, second key/, 'c')
    await sheet.getByText('C is taken').waitFor()
    await tap('Tab')
    await change(/^Menu, or close what’s open: Esc/, 'F2')
    await sheet.getByRole('button', { name: /^Menu, or close what’s open: F2/ }).waitFor()
    await picture('settings')
    await tap('Escape')
    await page.waitForTimeout(150)
    assert(await sheet.isVisible(), 'Escape does nothing now')
    await tap('F2')
    await sheet.waitFor({ state: 'hidden' })
    await tap('F2')
    await titled('Menu')
    await tap('F2')
    const marker = () => page.locator('.marker').getAttribute('style')
    const before = await marker()
    await hold('k', 400)
    await page.waitForTimeout(200)
    assert.notEqual(await marker(), before, 'The new key walks')
    await picture('new-keys')
  })

  await step('looks round the world map', async () => {
    await tap('n')
    await page.locator('#panel header').waitFor()
    await page.waitForTimeout(200)
    await tap('ArrowLeft')
    const place = () => page.locator('#panel .card h2').textContent()
    const first = await place()
    await tap('d', 'd')
    assert.notEqual(await place(), first, 'The arrows go from one country to another')
    await tap('=', ']')
    // Through the field to search with, where letters are for typing
    await tap('s', 'ArrowDown')
    assert(await page.evaluate(() => document.activeElement?.closest('#panel')))
    if (!(await page.locator('.labels kbd').count())) await tap('x')
    await page.locator('.labels kbd').first().waitFor()
    await picture('world')
    await byLabel(/^United Kingdom/)
    await tap('[', 'Enter')
    await page.locator('.maps').first().waitFor()
    await tap('ArrowUp')
    const map = () => page.locator('#chosen h3').textContent()
    const one = await map()
    await tap('ArrowDown', 'ArrowDown')
    assert.notEqual(await map(), one, 'The arrows go from one map to another')
    await picture('country')
    await tap('Backspace')
    await page.locator('.places').waitFor()
    await tap('Backspace')
    await page.locator('.where h2').waitFor()
  })
  assert.deepEqual(problems, [])
} catch (error) {
  await picture('failed')
  console.error(error, problems)
  process.exitCode = 1
} finally {
  await browser.close()
  server.close()
}
