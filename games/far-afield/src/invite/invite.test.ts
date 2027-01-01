import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { expect, test } from 'vitest'
import { baseFiles } from '../seeds/plugin.ts'
import { readSeeds } from '../seeds/read.ts'
import { readLetterings } from './lettering.ts'
import { createInvites } from './server.ts'
import { caughtWords, howMany, inviteAt, pathOf } from './words.ts'

const root = `${import.meta.dirname}/../..`
const files = baseFiles(readSeeds())
const letterings = readLetterings()
const invites = createInvites({
  files,
  letterings,
  wasm: readFileSync(createRequire(import.meta.url).resolve('@resvg/resvg-wasm/index_bg.wasm')),
  page: { html: readFileSync(`${root}/index.html`, 'utf8'), headers: { 'x-page': 'yes' } },
})
const get = (path: string) => invites(new Request(`https://far.example${path}`))

test('a link says which animal it was and how many, and nothing else', () => {
  for (const many of [1, 2, 5]) {
    const invite = { id: 'red-deer', how: howMany(many) }
    expect(inviteAt(pathOf(invite))).toEqual({ ...invite, picture: false })
    expect(inviteAt(`${pathOf(invite)}.png`)).toEqual({ ...invite, picture: true })
  }
  expect(inviteAt('/caught/lion/pride')).toBeUndefined()
  expect(inviteAt('/caught/<b>')).toBeUndefined()
})

test('what was caught reads well, alone or in a group', () => {
  const words = (name: string, group: string, many: number) =>
    caughtWords({ name, group }, howMany(many))
  expect(words('Red fox', 'Mammal', 1)).toBe('a red fox')
  expect(words('African elephant (savanna)', 'Mammal', 1)).toBe('an African elephant')
  expect(words('Domestic cattle', 'Mammal', 1)).toBe('a domestic cow')
  expect(words('Mute swan', 'Bird', 2)).toBe('a pair of mute swans')
  expect(words('Lion', 'Mammal', 3)).toBe('a pride of lions')
  expect(words('Canada goose', 'Bird', 4)).toBe('a gaggle of Canada geese')
  expect(words('White-headed buffalo weaver', 'Bird', 3)).toBe(
    'a flock of white-headed buffalo weavers',
  )
})

test('every letter of every name can be drawn', () => {
  const names = readSeeds().animals.map(({ name = '' }) => name)
  const open = Object.entries(files)
    .filter(([name]) => name.startsWith('place-'))
    .flatMap(([, text]) => JSON.parse(text).animals as { name: string }[])
  expect(names.length).toBeGreaterThan(0)
  for (const { name } of open)
    for (const letter of name.replace(/ \(.*\)$/, ''))
      expect(letterings[800].letters, name).toHaveProperty([letter])
})

test('an invite is the game’s page, with what was caught in its tags', async () => {
  const answer = await get('/caught/lion/group')
  const html = await answer.text()
  expect(answer.headers.get('x-page')).toBe('yes')
  expect(html).toContain('property="og:title" content="I caught a photo of a pride of lions"')
  expect(html).toContain('property="og:image" content="https://far.example/caught/lion/group.png"')
  expect(html).toContain('<p>Someone caught a photo of a pride of lions,')
  expect(html).toContain('src="/src/client/main.ts"')
})

test('its picture is a PNG of the size the page says', async () => {
  const answer = await get('/caught/mute-swan/pair.png')
  expect(answer.headers.get('content-type')).toBe('image/png')
  const png = Buffer.from(await answer.arrayBuffer())
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1200, 630])
})

test('an animal nobody knows still opens the game', async () => {
  const answer = await get('/caught/nothing')
  expect(answer.status).toBe(404)
  expect(await answer.text()).toContain('<title>Far Afield</title>')
  expect((await get('/caught/nothing.png')).status).toBe(404)
})
