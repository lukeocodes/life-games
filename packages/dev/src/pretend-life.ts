import { createHash, randomBytes, randomUUID } from 'node:crypto'
import { createServer, type Server } from 'node:http'
import { onNode } from './node.ts'

/**
 * A small stand-in for Life, so you can build and test a game without an account. It has
 * the page a game is framed in, the permission and share dialogs, and the /v1/play API,
 * all in memory. It is only as strict as it needs to be to catch a mistake in a game.
 */

export type PretendGame = {
  slug: string
  name: string
  /** Where the game runs, such as http://localhost:5173 */
  url: string
  clientId: string
  clientSecret: string
}

type Person = { id: string; displayName: string; username: string; avatarUrl: null }
type Row = { id: string; score: number; at: string; player: Person }

const YOU: Person = {
  id: '3f0c8f3e-5a0b-4c57-9d55-0e6b1f1f6a01',
  displayName: 'Sam Rivers',
  username: 'sam',
  avatarUrl: null,
}
const OTHERS: [string, string, number][] = [
  ['Ada Okafor', 'ada', 6120],
  ['Tom Whitlock', 'tomw', 4385],
  ['Priya Nair', 'priya', 3010],
  ['Jonas Lind', 'jonas', 640],
  ['Mei Tanaka', 'mei', 85],
]

const json = (status: number, body: unknown) => Response.json(body, { status })
const sha256 = (text: string) => createHash('sha256').update(text).digest('base64url')

export function pretendLife(game: PretendGame) {
  const codes = new Map<string, { challenge: string; scope: string; until: number }>()
  const tokens = new Map<string, string>()
  const answers = new Map<string, unknown>()
  const scores: Row[] = OTHERS.map(([displayName, username, score]) => ({
    id: randomUUID(),
    score,
    at: new Date().toISOString(),
    player: { id: randomUUID(), displayName, username, avatarUrl: null },
  }))
  let scopes = new Set<string>()

  const best = () => {
    const rows = new Map<string, Row>()
    for (const row of scores)
      if (row.score > (rows.get(row.player.id)?.score ?? -1)) rows.set(row.player.id, row)
    return [...rows.values()]
      .sort((a, b) => b.score - a.score)
      .map((row, i) => ({ rank: i + 1, score: row.score, at: row.at, player: row.player }))
  }

  async function handle(request: Request): Promise<Response> {
    const { pathname, searchParams } = new URL(request.url)
    const route = `${request.method} ${pathname}`

    if (route === 'GET /' || route === `GET /games/${game.slug}`)
      return new Response(page(game), { headers: { 'content-type': 'text/html; charset=utf-8' } })

    // The page's own calls. On Life these are the player's session, not part of the API.
    if (route === 'POST /pretend/authorize') {
      const { scope, codeChallenge, codeChallengeMethod, allowed } = await request.json()
      if (codeChallengeMethod !== 'S256' || !/^[\w-]{43}$/.test(codeChallenge ?? ''))
        return json(400, { error: 'invalid_request' })
      const asked = String(scope ?? '').split(' ')
      if (!asked.every((one) => ['player:read', 'scores:write'].includes(one)))
        return json(400, { error: 'invalid_scope' })
      if (allowed) scopes = new Set([...scopes, ...asked])
      if (!asked.every((one) => scopes.has(one))) return json(200, { ask: true })
      const code = randomBytes(24).toString('base64url')
      codes.set(code, { challenge: codeChallenge, scope, until: Date.now() + 60_000 })
      return json(200, { code })
    }
    if (route === 'GET /pretend/score') {
      const row = scores.find(
        ({ id, player }) => id === searchParams.get('id') && player.id === YOU.id,
      )
      return row ? json(200, { score: row.score }) : json(404, { error: 'not_found' })
    }

    if (route === 'POST /v1/play/token') {
      const form = new URLSearchParams(await request.text())
      const basic = request.headers.get('authorization')?.match(/^Basic (.+)$/)?.[1]
      const [id, secret] = basic
        ? atob(basic).split(':').map(decodeURIComponent)
        : [form.get('client_id'), form.get('client_secret')]
      if (id !== game.clientId || secret !== game.clientSecret)
        return json(401, { error: 'invalid_client' })
      if (form.get('grant_type') !== 'authorization_code')
        return json(400, { error: 'unsupported_grant_type' })
      const code = codes.get(form.get('code') ?? '')
      codes.delete(form.get('code') ?? '')
      if (!code || code.until < Date.now()) return json(400, { error: 'invalid_grant' })
      if (sha256(form.get('code_verifier') ?? '') !== code.challenge)
        return json(400, { error: 'invalid_grant' })
      const token = randomBytes(32).toString('base64url')
      tokens.set(token, code.scope)
      return json(200, {
        access_token: token,
        token_type: 'Bearer',
        expires_in: 43_200,
        scope: code.scope,
      })
    }

    if (!pathname.startsWith('/v1/play/')) return json(404, { error: 'not_found' })
    const scope = tokens.get(request.headers.get('authorization')?.replace(/^Bearer /, '') ?? '')
    if (scope === undefined) return json(401, { error: 'unauthorized' })
    const needs = route === 'POST /v1/play/scores' ? 'scores:write' : 'player:read'
    if (!scope.split(' ').includes(needs)) return json(403, { error: 'insufficient_scope' })

    if (route === 'GET /v1/play/player') return json(200, YOU)

    if (route === 'POST /v1/play/scores') {
      const { score, key } = await request.json()
      if (!Number.isSafeInteger(score) || score < 0 || !key || String(key).length > 100)
        return json(400, { error: 'bad_request' })
      if (answers.has(key)) return json(201, answers.get(key))
      const previousBest = best().find(({ player }) => player.id === YOU.id)?.score ?? null
      const row = { id: randomUUID(), score, at: new Date().toISOString(), player: YOU }
      scores.push(row)
      const now = best().find(({ player }) => player.id === YOU.id)
      const answer = {
        id: row.id,
        score,
        isBest: previousBest === null || score > previousBest,
        best: now?.score,
        previousBest,
        rank: now?.rank,
      }
      answers.set(key, answer)
      return json(201, answer)
    }

    if (route === 'GET /v1/play/leaderboard') {
      const rows = best()
      return json(200, {
        order: 'highest',
        entries: rows.slice(0, Number(searchParams.get('limit') ?? 10)),
        you: rows.find(({ player }) => player.id === YOU.id) ?? null,
      })
    }
    return json(404, { error: 'not_found' })
  }

  return {
    handle,
    /** Everyone's access tokens stop working, as when a player removes a game's access. */
    revoke: () => tokens.clear(),
    listen: (port: number) =>
      new Promise<Server>((resolve, reject) => {
        const server = createServer(onNode(handle))
        server.once('error', reject)
        server.listen(port, () => resolve(server))
      }),
  }
}

const page = (game: PretendGame) => `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width">
<title>${game.name} on pretend Life</title>
<style>
  :root { color-scheme: light dark; font-family: system-ui, sans-serif }
  body { margin: 0; min-height: 100dvh; display: flex; flex-direction: column }
  header { padding: 12px 16px; border-bottom: 1px solid #8884 }
  iframe { flex: 1; border: 0; width: 100% }
  dialog { border: 1px solid #8886; border-radius: 12px; max-width: 320px }
  textarea { width: 100%; box-sizing: border-box }
</style>
<header>Pretend Life, for building games. Nothing here is real.</header>
<iframe title="${game.name}" src="${game.url}" sandbox="allow-scripts allow-same-origin allow-forms"></iframe>
<dialog id="consent">
  <p><b>${game.name}</b> wants to see your name and picture, and save your scores.</p>
  <button value="no">Don't allow</button> <button value="yes">Allow</button>
</dialog>
<dialog id="share">
  <p>Share your score</p>
  <textarea rows="3" aria-label="Post"></textarea>
  <button value="no">Cancel</button> <button value="yes">Post</button>
</dialog>
<dialog id="open">
  <p><b>${game.name}</b> wants to open <span></span> in a new tab.</p>
  <button value="no">Cancel</button> <button value="yes">Open</button>
</dialog>
<script type="module">
  const frame = document.querySelector('iframe')
  const origin = new URL(frame.src).origin
  const choose = (id) => new Promise((resolve) => {
    const dialog = document.getElementById(id)
    dialog.returnValue = 'no'
    for (const button of dialog.querySelectorAll('button'))
      button.onclick = () => dialog.close(button.value)
    dialog.onclose = () => resolve(dialog.returnValue === 'yes')
    dialog.showModal()
  })
  const authorize = async (message, allowed) => {
    const response = await fetch('/pretend/authorize', {
      method: 'POST', body: JSON.stringify({ ...message, allowed }),
    })
    const answer = await response.json()
    if (answer.error) throw answer.error
    if (!answer.ask) return { code: answer.code, state: message.state }
    if (!(await choose('consent'))) throw 'access_denied'
    return authorize(message, true)
  }
  const share = async ({ scoreId }) => {
    const response = await fetch('/pretend/score?id=' + encodeURIComponent(scoreId))
    const answer = await response.json()
    if (answer.error) throw answer.error
    document.querySelector('textarea').value =
      'I scored ' + answer.score.toLocaleString('en') + ' at ${game.name}.'
    return { outcome: (await choose('share')) ? 'posted' : 'cancelled' }
  }
  const open = async ({ url }) => {
    if (!URL.canParse(url) || new URL(url).protocol !== 'https:') throw 'invalid_request'
    document.querySelector('#open span').textContent = new URL(url).host
    if (!(await choose('open'))) return { outcome: 'cancelled' }
    window.open(url, '_blank', 'noopener')
    return { outcome: 'opened' }
  }
  addEventListener('message', async ({ data, origin: from, source }) => {
    if (from !== origin || source !== frame.contentWindow || data?.life !== 1) return
    const answer = { life: 1, id: data.id, type: 'result' }
    const run = { authorize, share, open }[data.type]
    try {
      if (!run) throw 'invalid_request'
      source.postMessage({ ...answer, ok: true, data: await run(data) }, origin)
    } catch (error) {
      source.postMessage({ ...answer, ok: false, error: String(error) }, origin)
    }
  })
</script>
</html>
`
