/**
 * Plays solitaire in a real browser, inside pretend Life: signs in, wins a game, finds
 * it on the leaderboard and shares it. It builds the game first and runs that build.
 */
import assert from 'node:assert/strict'
import { execSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { pretendLife } from '@life-games/dev/pretend-life'
import { chromium, type FrameLocator, type Page } from 'playwright'
import { cardName } from '../src/game/cards.ts'
import { deal, foundationTop, type Game, isWon, type Move, play } from '../src/game/klondike.ts'
import { playByHints } from '../src/game/play-by-hints.ts'
import { serveOutput } from './serve.ts'

const LIFE = 'http://localhost:4410'
const GAME = 'http://localhost:5190'
const settings = {
  LIFE_ORIGIN: LIFE,
  LIFE_API: LIFE,
  LIFE_CLIENT_ID: 'solitaire',
  LIFE_CLIENT_SECRET: 'pretend-secret',
  SESSION_SECRET: 'only-for-this-test-only-for-this-test',
}
Object.assign(process.env, settings)
const root = `${import.meta.dirname}/..`
const pictures = `${root}/test-results`
mkdirSync(pictures, { recursive: true })
execSync('pnpm build', { cwd: root, stdio: 'inherit' })

const pretend = pretendLife({
  slug: 'solitaire',
  name: 'Solitaire',
  url: GAME,
  clientId: settings.LIFE_CLIENT_ID,
  clientSecret: settings.LIFE_CLIENT_SECRET,
})
const servers = [await pretend.listen(4410), await serveOutput(5190)]
const browser = await chromium.launch()

const step = async (name: string, run: () => Promise<void>) => {
  await run()
  console.log(`✓ ${name}`)
}

/** The card a move picks up. */
function moved(game: Game, move: Move): number {
  const [from = '', to = ''] = move.split('>')
  if (from === 'w') return game.waste.at(-1) as number
  if (from.startsWith('f')) return foundationTop(game, Number(from.slice(1))) as number
  return game.columns[Number(from)]?.up.at(-Number(to.split(':')[1] ?? 1)) as number
}

async function makeMove(frame: FrameLocator, game: Game, move: Move) {
  if (move === 'd' || move === 'r') return frame.locator('.stock').click()
  const to = move.split('>')[1] as string
  const card = frame.getByRole('button', { name: `${cardName(moved(game, move))},` })
  await card.press(to === 'f' ? 'f' : String(Number(to[0]) + 1))
}

/** Deal until the hints alone can win it. */
async function dealWinnable(page: Page, frame: FrameLocator): Promise<string> {
  for (let i = 0; i < 100; i++) {
    const dealt = page.waitForResponse(`${GAME}/api/deals`)
    await frame.getByRole('button', { name: 'Deal' }).click()
    const { seed } = await (await dealt).json()
    if (isWon(playByHints(seed).game)) return seed
    await frame.locator('.board').waitFor()
    await frame.locator('body').evaluate(() => localStorage.clear())
    await page.reload()
  }
  throw new Error('No winnable deal in 100')
}

try {
  const context = await browser.newContext({ viewport: { width: 1100, height: 800 } })
  const page = await context.newPage()
  const problems: string[] = []
  page.on('console', (message) => {
    if (message.type() === 'error') problems.push(message.text())
  })
  page.on('pageerror', (error) => problems.push(String(error)))
  const frame = page.frameLocator('iframe')

  await step('asks permission, and explains itself when refused', async () => {
    await page.goto(`${LIFE}/games/solitaire`)
    await page.getByRole('button', { name: "Don't allow" }).click()
    await frame.getByText('Solitaire needs your permission').waitFor()
    await frame.getByRole('button', { name: 'Try again' }).click()
    await page.getByRole('button', { name: 'Allow', exact: true }).click()
    await frame.getByText('Ada Okafor').waitFor()
    await page.screenshot({ path: `${pictures}/start.png` })
  })

  const seed = await dealWinnable(page, frame)
  let game = deal(seed)

  await step('drags a card, undoes it, and gives a hint', async () => {
    const { moves } = playByHints(seed)
    let at = 0
    // Drag from one column to another, and not a king to an empty one, as there's nothing to aim at
    const drags = (move = '') => /^\d>\d:/.test(move) && game.columns[Number(move[2])]?.up.length
    while (!drags(moves[at])) {
      assert(moves[at], 'No card to drag in this deal')
      await makeMove(frame, game, moves[at] as Move)
      game = play(game, moves[at++] as Move) as Game
    }
    await page.screenshot({ path: `${pictures}/table.png` })
    const move = moves[at] as Move
    const card = frame.getByRole('button', { name: `${cardName(moved(game, move))},` })
    await page.waitForTimeout(300)
    const from = await card.boundingBox()
    const target = game.columns[Number(move[2])]
    const onto = target?.up.at(-1)
    assert(from && onto !== undefined)
    const to = await frame.getByRole('button', { name: `${cardName(onto)},` }).boundingBox()
    assert(to)
    await page.mouse.move(from.x + 12, from.y + 12)
    await page.mouse.down()
    await page.mouse.move(to.x + 20, to.y + 40, { steps: 6 })
    await page.screenshot({ path: `${pictures}/drag.png` })
    await page.mouse.up()
    const column = `column ${Number(move[2]) + 1}`
    const landed = frame.getByRole('button', { name: `${cardName(moved(game, move))}, ${column}` })
    await landed.waitFor()
    await frame.getByRole('button', { name: 'Undo' }).click()
    await landed.waitFor({ state: 'detached' })
    await frame.getByRole('button', { name: 'Hint' }).click()
    await frame.locator('.hinted').first().waitFor()
    await page.screenshot({ path: `${pictures}/hint.png` })

    await step('keeps the game through a reload', async () => {
      await page.reload()
      await frame.locator('.board').waitFor()
    })
    for (const next of moves.slice(at)) {
      // The game plays the last moves out by itself.
      if (await frame.getByRole('button', { name: 'Hint' }).isDisabled()) break
      await makeMove(frame, game, next)
      game = play(game, next) as Game
    }
  })

  await step('wins, and saves a high score that the server worked out', async () => {
    await frame.getByText('New high score').waitFor({ timeout: 15_000 })
    await frame.locator('.leaderboard .you').waitFor()
    await page.screenshot({ path: `${pictures}/won.png` })
    const shown = Number((await frame.locator('.big').innerText()).replaceAll(/\D/g, ''))
    // A win in under a minute earns the whole bonus.
    assert(shown > 11_000, `A win scored only ${shown}`)
  })

  await step('shares it through Life’s own dialog', async () => {
    await frame.getByRole('button', { name: 'Share on Life' }).click()
    await page.getByRole('button', { name: 'Cancel' }).click()
    await frame.getByRole('button', { name: 'Share on Life' }).click()
    assert.match(await page.getByLabel('Post').inputValue(), /I scored \d\d,\d{3} at Solitaire/)
    await page.getByRole('button', { name: 'Post' }).click()
    await frame.getByText('Shared on your profile.').waitFor()
  })

  await step('signs in again by itself when Life ends the session', async () => {
    pretend.revoke()
    await frame.getByRole('button', { name: 'New game' }).click()
    await frame.getByText('New high score').waitFor({ state: 'detached' })
    await frame.getByRole('button', { name: 'Leaderboard' }).click()
    await frame.locator('.leaderboard .you').waitFor()
    await frame.getByRole('button', { name: 'Back to the game' }).click()
  })

  await step('keeps two tabs on the same game', async () => {
    const other = await context.newPage()
    await other.goto(`${LIFE}/games/solitaire`)
    const there = other.frameLocator('iframe')
    await there.locator('.board').waitFor()
    await frame.locator('.stock').click()
    await there.getByRole('button', { name: 'Undo', disabled: false }).waitFor()
    await frame.getByRole('button', { name: 'End game' }).click()
    await frame.getByRole('dialog').getByRole('button', { name: 'End game' }).click()
    await there.getByText('That game ended in another tab.').waitFor()
    assert.equal(await frame.locator('body').evaluate(() => localStorage.length), 0)
    await frame.getByRole('button', { name: 'New game' }).click()
    await there.locator('.board').waitFor()
    await other.close()
  })

  await step('fits a phone', async () => {
    await page.setViewportSize({ width: 360, height: 740 })
    await page.waitForTimeout(300)
    await page.screenshot({ path: `${pictures}/phone.png` })
    const over = await frame
      .locator('html')
      .evaluate((html) => html.scrollWidth - document.documentElement.clientWidth)
    assert.equal(over, 0, 'The page runs off the side')
    await page.emulateMedia({ colorScheme: 'dark' })
    await page.screenshot({ path: `${pictures}/phone-dark.png` })
  })

  await step('can’t be framed by another site, or played on its own', async () => {
    const alone = await browser.newPage()
    await alone.goto(GAME)
    await alone.getByRole('link', { name: 'Play on Life' }).waitFor()
    await alone.route('http://elsewhere.test/', (route) =>
      route.fulfill({ contentType: 'text/html', body: `<iframe src="${GAME}"></iframe>` }),
    )
    await alone.goto('http://elsewhere.test/')
    await alone.waitForTimeout(500)
    assert.equal(await alone.frameLocator('iframe').getByText('Solitaire').count(), 0)
  })

  // The browser logs our own 401 before we sign in again.
  const unexpected = problems.filter((text) => !text.includes('401'))
  assert.deepEqual(unexpected, [])
} finally {
  await browser.close()
  for (const server of servers) server.close()
}
