import { beforeEach, describe, expect, it } from 'vitest'
import { guideTo, habitatOf } from '../play/data'
import { gameData, readSeeds } from '../seeds/read'
import { createApp } from './app'
import { readArticle, tidy } from './library'
import { createMemoryStore } from './store'

const data = gameData(readSeeds())
const TEXT = `The red fox (Vulpes vulpes; ; ) is the largest of the true foxes and lives across the north.


== Etymology ==
Nobody needs this paragraph in a game, however long and carefully written it is.


== Habitat and range ==


=== Europe ===
Foxes live in woods, on farms and in towns, and <b>do well</b> near people. See https://example.com/fox for more.
The following places have foxes:
Fens


== External links ==
A long list of other websites that nobody can follow from inside the game.`

describe('reading an article', () => {
  it('keeps the top and the parts worth reading, without links or leftovers', () => {
    expect(readArticle(TEXT)).toEqual({
      intro: [
        'The red fox (Vulpes vulpes) is the largest of the true foxes and lives across the north.',
      ],
      parts: [
        {
          name: 'Habitat and range',
          words: [
            'Foxes live in woods, on farms and in towns, and <b>do well</b> near people. See for more.',
          ],
        },
      ],
    })
  })

  it('takes out footnotes and empty brackets', () => {
    expect(tidy('A long enough line about a hedgehog ( ), which sleeps all winter[12] .')).toEqual([
      'A long enough line about a hedgehog, which sleeps all winter.',
    ])
  })
})

describe('asking about something', () => {
  let asked: URL[]
  let agents: string[]
  let now: number
  let answers: (url: URL) => Response
  let app: ReturnType<typeof createApp>
  const fox = (url: URL) =>
    url.host === 'en.wikipedia.org'
      ? Response.json({ query: { pages: [{ title: 'Red fox', extract: TEXT }] } })
      : url.pathname.endsWith('/match')
        ? Response.json({ usageKey: 5, rank: 'SPECIES' })
        : Response.json({ category: 'LEAST_CONCERN' })
  const ask = (path: string, method = 'GET') =>
    app(new Request(`https://far-afield.test/api/about/${path}`, { method }))
  const start = (WIKI_CONTACT?: string) =>
    createApp(
      {
        LIFE_API: 'https://api.life.test',
        LIFE_CLIENT_ID: 'far-afield',
        LIFE_CLIENT_SECRET: 'shh',
        SESSION_SECRET: 'a secret that is at least 32 characters',
        WIKI_CONTACT,
      },
      {
        data,
        store: createMemoryStore(),
        clock: () => now,
        look: async (input, init) => {
          asked.push(new URL(String(input)))
          agents.push(new Headers(init?.headers).get('user-agent') ?? '')
          return answers(new URL(String(input)))
        },
      },
    )

  beforeEach(() => {
    asked = []
    agents = []
    now = 0
    answers = fox
    app = start()
  })

  it('looks an animal up by its scientific name, and lets the answer be shared', async () => {
    const answer = await ask('animal/red-fox')
    expect(answer.status).toBe(200)
    expect(answer.headers.get('netlify-cdn-cache-control')).toContain('s-maxage')
    expect(await answer.json()).toMatchObject({
      title: 'Red fox',
      status: 'Least concern',
      source: 'https://en.wikipedia.org/wiki/Red_fox',
    })
    expect(asked.find(({ host }) => host === 'en.wikipedia.org')?.searchParams.get('titles')).toBe(
      'Vulpes vulpes',
    )
  })

  it('asks once a day, however many people want to know', async () => {
    await Promise.all([ask('animal/red-fox'), ask('animal/red-fox')])
    await ask('animal/red-fox')
    expect(asked).toHaveLength(3)
    now += 86_400_001
    await ask('animal/red-fox')
    expect(asked).toHaveLength(6)
  })

  it('only answers about things in the game', async () => {
    for (const path of ['animal/griffin', 'habitat/red-fox', 'animal/constructor', 'person/you'])
      expect((await ask(path)).status, path).toBe(404)
    expect((await ask('animal/red-fox', 'POST')).status).toBe(404)
    expect(asked).toEqual([])
  })

  it('still has the words when nobody can say how threatened it is', async () => {
    answers = (url) => (url.host === 'api.gbif.org' ? new Response('', { status: 503 }) : fox(url))
    const facts = await (await ask('animal/red-fox')).json()
    expect(facts.title).toBe('Red fox')
    expect(facts.status).toBeUndefined()
  })

  it('says so when Wikipedia is busy, keeps nothing, and works next time', async () => {
    answers = () => new Response('Slow down', { status: 429 })
    const answer = await ask('habitat/savanna')
    expect([answer.status, await answer.json()]).toEqual([502, { error: 'no_answer' }])
    expect(answer.headers.get('cache-control')).toBe('no-store')
    answers = fox
    expect((await ask('habitat/savanna')).status).toBe(200)
  })

  it('says how to reach whoever runs it, only if they’ve set that', async () => {
    await ask('habitat/savanna')
    app = start('https://far-afield.test')
    await ask('habitat/savanna')
    expect(agents).toEqual(['far-afield/1.0', 'far-afield/1.0 (https://far-afield.test)'])
  })
})

it('has something to read about every animal, map, town and sea', () => {
  const guide = guideTo(data)
  for (const id of guide.animals.keys())
    expect(data.articles[`animal/${id}`]?.title, id).toBeTruthy()
  for (const id of [...guide.maps.keys(), ...guide.towns.keys()])
    expect(data.articles[`habitat/${habitatOf(guide, id)?.id}`]?.title, id).toBeTruthy()
})
