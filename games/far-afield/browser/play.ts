/**
 * Looks round the world in a real browser, inside pretend Life: signs in, turns the globe,
 * opens the UK and Kenya, and checks that nothing else opens. It runs the finished build.
 */
import assert from 'node:assert/strict'
import { execSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { pretendLife } from '@life-games/dev/pretend-life'
import { chromium } from 'playwright'
import { serveOutput } from './serve.ts'

const LIFE = 'http://localhost:4412'
const GAME = 'http://localhost:5192'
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
execSync('pnpm build', { cwd: root, stdio: 'inherit' })

const pretend = pretendLife({
  slug: 'far-afield',
  name: 'Far Afield',
  url: GAME,
  clientId: settings.LIFE_CLIENT_ID,
  clientSecret: settings.LIFE_CLIENT_SECRET,
})
const servers = [await pretend.listen(4412), await serveOutput(5192)]
const browser = await chromium.launch()
const page = await browser.newPage({
  viewport: { width: 1200, height: 860 },
  deviceScaleFactor: 2,
  reducedMotion: 'reduce',
})
const problems: string[] = []
page.on('console', (message) => {
  if (message.type() === 'error') problems.push(message.text())
})
page.on('pageerror', (error) => problems.push(String(error)))
const game = page.frameLocator('iframe')
const panel = game.locator('#panel')
const picture = (name: string) => page.screenshot({ path: `${pictures}/${name}.png` })
const step = async (name: string, run: () => Promise<void>) => {
  await run()
  console.log(`✓ ${name}`)
}

try {
  await page.goto(`${LIFE}/games/far-afield`)

  await step('signs in with Life', async () => {
    await page.locator('#consent button[value=yes]').click()
    await game.locator('#player', { hasNotText: /Signing in|^$/ }).waitFor()
  })

  await step('lists every place, with the UK and Kenya open', async () => {
    assert.equal(await panel.locator('.places li').count(), 249)
    assert.deepEqual(await panel.locator('.places li:has(.tag)').allInnerTexts(), [
      'Kenya\nOpen',
      'United Kingdom\nOpen',
    ])
    await picture('globe')
  })

  await step('won’t open a locked place', async () => {
    await panel.getByRole('searchbox').fill('cote')
    await panel.getByText('No place by that name').waitFor()
    await panel.getByRole('searchbox').fill('fra')
    await panel.getByRole('button', { name: 'France' }).click()
    await panel.getByText('Not open yet').waitFor()
    assert.equal(await panel.getByRole('button', { name: /^Open/ }).count(), 0)
    await panel.getByRole('button', { name: 'See its outline' }).click()
    await panel.getByText('isn’t open yet').or(panel.getByText("isn't open yet")).waitFor()
    await game.locator('#view').click({ position: { x: 430, y: 400 } })
    assert.equal(await panel.locator('[data-map]').count(), 0)
    await picture('locked')
    const file = await page.request.get(`${GAME}/seeds/FR.json`)
    assert.deepEqual(Object.keys(await file.json()), ['open', 'outline'])
    await panel.getByRole('button', { name: 'Globe' }).click()
  })

  await step('turns and zooms the globe, by hand and by keyboard', async () => {
    const box = await game.locator('#view').boundingBox()
    assert(box)
    const [x, y] = [box.x + box.width / 2, box.y + box.height / 2]
    // France faces us, so the middle is France until the globe turns
    await game.locator('#view').press('Enter')
    await panel.locator('h2', { hasText: 'France' }).waitFor()
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.move(x - 200, y, { steps: 5 })
    await page.mouse.up()
    await game.locator('#view').press('Enter')
    await panel.locator('h2', { hasNotText: 'France' }).first().waitFor()
    for (let i = 0; i < 12; i++) await game.locator('#view').press('+')
    await picture('close')
    for (let i = 0; i < 12; i++) await game.locator('#view').press('-')
  })

  await step('opens the UK, nation by nation', async () => {
    await panel.getByRole('button', { name: 'United Kingdom' }).click()
    await panel.getByRole('button', { name: 'Open United Kingdom' }).click()
    await panel.locator('[data-map]').first().waitFor()
    assert.equal(await panel.locator('[data-map]').count(), 23)
    for (const nation of ['England', 'Scotland', 'Wales', 'Northern Ireland'])
      await panel.getByRole('heading', { name: nation, exact: true }).waitFor()
    await panel.getByRole('button', { name: 'Fermanagh Lakes' }).click()
    await panel.getByText('Borders Ireland').waitFor()
    await picture('uk')
    await panel.getByRole('button', { name: 'Globe' }).click()
  })

  await step('opens Kenya and picks a map by pressing it', async () => {
    await panel.locator('.places button', { hasText: 'Kenya' }).click()
    await panel.getByRole('button', { name: 'Open Kenya' }).click()
    await panel.locator('[data-map]').first().waitFor()
    assert.equal(await panel.locator('[data-map]').count(), 19)
    const box = await game.locator('#view').boundingBox()
    assert(box)
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
    await panel.locator('[data-map][aria-current]').waitFor()
    await picture('kenya')
  })

  await step('fits a phone', async () => {
    await page.setViewportSize({ width: 390, height: 780 })
    await picture('phone-kenya')
    await panel.getByRole('button', { name: 'Globe' }).click()
    await picture('phone-globe')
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
  throw error
} finally {
  await browser.close()
  for (const server of servers) server.close()
}
