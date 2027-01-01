/**
 * Uses the graphics maker in a real browser: starts from an animal, changes it, saves it both
 * ways, and opens a link to it. It runs the finished build, with the headers Netlify sends.
 */
import assert from 'node:assert/strict'
import { execSync } from 'node:child_process'
import { mkdirSync, readFileSync } from 'node:fs'
import { chromium } from 'playwright'
import { preview } from 'vite'

const root = import.meta.dirname
const pictures = `${root}/test-results`
mkdirSync(pictures, { recursive: true })
if (!process.argv.includes('--built')) execSync('pnpm build', { cwd: root, stdio: 'inherit' })

const MAKER = 'http://localhost:5193/'
const server = await preview({ root })
const browser = await chromium.launch()
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 900 } })
  page.setDefaultTimeout(8000)
  const problems: string[] = []
  page.on('console', (message) => message.type() === 'error' && problems.push(message.text()))
  page.on('pageerror', (error) => problems.push(String(error)))
  const save = async (name: string) => {
    const [file] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name }).click(),
    ])
    return { name: file.suggestedFilename(), bytes: readFileSync(await file.path()) }
  }

  await page.goto(MAKER)
  await page.getByRole('heading', { name: 'Horse', exact: true }).waitFor()
  await page.screenshot({ path: `${pictures}/make-start.png`, fullPage: true })

  // A horse with stripes is a zebra, and so is any other base with them
  const stage = () => page.locator('.stage').innerHTML()
  const horse = await stage()
  await page.getByRole('combobox', { name: 'Pattern' }).selectOption('stripes')
  await page.getByLabel('Pattern colour').fill('#4a90d9')
  assert.ok((await stage()) !== horse && (await stage()).includes('#4a90d9'))
  await page.getByRole('combobox', { name: 'Horns' }).selectOption('lyre')
  assert.ok((await page.locator('#maker code').textContent())?.includes('horns=lyre'))
  await page.screenshot({ path: `${pictures}/make-horse.png`, fullPage: true })
  await page.getByRole('button', { name: 'Sea life' }).click()
  await page.getByRole('button', { name: 'Shark', exact: true }).click()
  await page.getByRole('combobox', { name: 'Pattern' }).selectOption('rosettes')
  assert.ok((await page.locator('#maker code').textContent())?.includes('shark pattern=rosettes'))

  await page.getByLabel('Search').fill('wildcat')
  await page.getByRole('button', { name: 'European wildcat' }).click()
  await page.getByLabel('Ear tufts').check()
  await page.getByLabel('Tail length').fill('1.8')
  await page.getByLabel('Coat', { exact: true }).fill('#d9824a')
  await page.getByText('Every colour in it').click()
  await page.getByLabel('Colour 1', { exact: true }).fill('#4a90d9')

  const svg = await save('Save SVG')
  assert.equal(svg.name, 'european-wildcat.svg')
  const text = svg.bytes.toString()
  for (const part of ['<svg', 'tufts', 'tail=1.8', '#d9824a', '#4a90d9'])
    assert.ok(text.includes(part), `The SVG has no ${part}`)

  await page.getByLabel('PNG size').selectOption('512')
  const png = await save('Save PNG')
  assert.equal(png.name, 'european-wildcat.png')
  assert.equal(png.bytes.toString('latin1', 1, 4), 'PNG')
  assert.equal(Math.max(png.bytes.readUInt32BE(16), png.bytes.readUInt32BE(20)), 512)
  await page.screenshot({ path: `${pictures}/make-wildcat.png`, fullPage: true })

  // The address is a link to the same drawing
  const drawing = await page.locator('.stage').innerHTML()
  const other = await browser.newPage({ viewport: { width: 390, height: 844 } })
  await other.goto(page.url())
  await other.locator('.stage svg').waitFor()
  assert.equal(
    (await other.locator('.stage').innerHTML()).replace(
      /aria-label="[^"]*"|<title>.*?<\/title>/g,
      '',
    ),
    drawing.replace(/aria-label="[^"]*"|<title>.*?<\/title>/g, ''),
  )
  const spill = await other.evaluate(() => document.documentElement.scrollWidth - innerWidth)
  assert.ok(spill <= 0, `The page is ${spill}px too wide for a phone`)
  await other.screenshot({ path: `${pictures}/make-phone.png` })

  // A person, a plant and a hand-drawn animal, with a surprise each
  for (const name of ['Person', 'English oak', 'Red fox']) {
    await page.getByLabel('Search').fill(name)
    await page.locator('.found:not(.bases)').getByRole('button', { name }).first().click()
    const before = await page.locator('.stage').innerHTML()
    await page.getByRole('button', { name: 'Surprise me' }).click()
    assert.ok((await page.locator('.stage').innerHTML()) !== before, `${name} stayed the same`)
    if (name === 'Person')
      await page.screenshot({ path: `${pictures}/make-person.png`, fullPage: true })
  }
  assert.deepEqual(problems, [])
  console.log('The graphics maker works')
} finally {
  await browser.close()
  await server.close()
}
