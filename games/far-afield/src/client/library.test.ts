import { beforeEach, describe, expect, it } from 'vitest'
import { guideTo, habitatOf } from '../play/data'
import { articlesFile, gameData, readSeeds } from '../seeds/read'
import { createLibrary, type Kept, readArticle, tidy } from './library'

const seeds = readSeeds()
const articles = articlesFile(seeds)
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

  it('keeps the past of a place as well', () => {
    const words = 'People have cut peat from these hills for more than a thousand years.'
    const text = `\n\n== Geology ==\n${words}\n\n== History ==\n${words}\n\n== Transport ==\n${words}`
    expect(readArticle(text, true).parts.map(({ name }) => name)).toEqual(['Geology', 'History'])
    expect(readArticle(text).parts).toEqual([])
  })

  it('takes out footnotes and empty brackets', () => {
    expect(tidy('A long enough line about a hedgehog ( ), which sleeps all winter[12] .')).toEqual([
      'A long enough line about a hedgehog, which sleeps all winter.',
    ])
  })
})

describe('asking about something', () => {
  let asked: URL[]
  let answers: (url: URL) => Response
  let about: ReturnType<typeof createLibrary>
  const fox = (url: URL) =>
    url.host === 'en.wikipedia.org'
      ? Response.json({ query: { pages: [{ title: 'Red fox', extract: TEXT }] } })
      : url.pathname.endsWith('/match')
        ? Response.json({ usageKey: 5, rank: 'SPECIES' })
        : Response.json({ category: 'LEAST_CONCERN' })

  beforeEach(() => {
    asked = []
    answers = fox
    about = createLibrary(
      async () => articles,
      async (input, init) => {
        // A header would make the browser ask Wikipedia for permission first
        expect(init?.headers).toBeUndefined()
        asked.push(new URL(String(input)))
        return answers(new URL(String(input)))
      },
    )
  })

  it('looks an animal up by its scientific name', async () => {
    expect(await about('animal/red-fox')).toMatchObject({
      title: 'Red fox',
      status: 'Least concern',
      source: 'https://en.wikipedia.org/wiki/Red_fox',
    })
    const query = asked.find(({ host }) => host === 'en.wikipedia.org')?.searchParams
    expect(query?.get('titles')).toBe('Vulpes vulpes')
    expect(query?.get('origin')).toBe('*')
  })

  it('asks once, however often someone looks', async () => {
    await Promise.all([about('animal/red-fox'), about('animal/red-fox')])
    await about('animal/red-fox')
    expect(asked).toHaveLength(3)
  })

  it('remembers after the page is closed, until the words are a month old', async () => {
    const shelf = new Map<string, Kept>()
    const keep = {
      get: async (id: string) => shelf.get(id),
      set: async (id: string, kept: Kept) => void shelf.set(id, kept),
    }
    let day = 0
    let refused = false
    const visit = () =>
      createLibrary(
        async () => articles,
        async (input) => {
          asked.push(new URL(String(input)))
          if (refused) throw new TypeError('Failed to fetch')
          return fox(new URL(String(input)))
        },
        keep,
        () => day * 86_400_000,
      )('animal/red-fox')
    const first = await visit()
    expect(asked).toHaveLength(3)
    day = 29
    expect(await visit()).toEqual(first)
    expect(asked).toHaveLength(3)
    day = 31
    await visit()
    expect(asked).toHaveLength(6)
    // An old answer is better than none
    day = 90
    refused = true
    expect(await visit()).toEqual(first)
  })

  it('can leave Wikipedia alone for a while', async () => {
    await expect(about('animal/red-fox', false)).rejects.toMatchObject({ code: 'no_answer' })
    expect(asked).toEqual([])
    await about('animal/red-fox')
    expect((await about('animal/red-fox', false)).title).toBe('Red fox')
  })

  it('knows the picture at the top, or that there isn’t one', async () => {
    expect((await about('animal/red-fox')).picture).toBeNull()
    answers = () =>
      Response.json({
        query: {
          pages: [
            {
              title: 'Savanna',
              extract: TEXT,
              pageimage: 'Savanna.jpg',
              thumbnail: { source: 'https://thumb.wikimedia.org/savanna.jpg' },
            },
          ],
        },
      })
    expect((await about('habitat/savanna')).picture).toEqual({
      file: 'Savanna.jpg',
      url: 'https://thumb.wikimedia.org/savanna.jpg',
    })
  })

  it('asks again about words kept before there were pictures, but not without a connection', async () => {
    const old = { title: 'Fox', intro: ['Old words.'], parts: [], source: 'x' }
    const keep = { get: async () => ({ at: 0, facts: old }), set: async () => {} }
    const visit = () =>
      createLibrary(
        async () => articles,
        async (input) => answers(new URL(String(input))),
        keep,
        () => 1,
      )('animal/red-fox')
    expect((await visit()).title).toBe('Red fox')
    answers = () => {
      throw new TypeError('Failed to fetch')
    }
    expect(await visit()).toEqual(old)
  })

  it('only asks about things in the game', async () => {
    for (const id of ['animal/griffin', 'habitat/red-fox', 'constructor'])
      await expect(about(id), id).rejects.toMatchObject({ code: 'nothing_known' })
    expect(asked).toEqual([])
  })

  it('still has the words when nobody can say how threatened it is', async () => {
    answers = (url) => (url.host === 'api.gbif.org' ? new Response('', { status: 503 }) : fox(url))
    const facts = await about('animal/red-fox')
    expect(facts.title).toBe('Red fox')
    expect(facts.status).toBeUndefined()
  })

  it('says so when Wikipedia is busy or out of reach, and works next time', async () => {
    answers = () => new Response('Slow down', { status: 429 })
    await expect(about('habitat/savanna')).rejects.toMatchObject({ code: 'no_answer' })
    answers = () => {
      throw new TypeError('Failed to fetch')
    }
    await expect(about('habitat/savanna')).rejects.toMatchObject({ code: 'no_answer' })
    answers = fox
    expect((await about('habitat/savanna')).title).toBe('Red fox')
  })
})

it('has something to read about every animal, map, town and sea', () => {
  const guide = guideTo(gameData(seeds))
  for (const id of guide.animals.keys()) expect(articles[`animal/${id}`]?.title, id).toBeTruthy()
  for (const id of [...guide.maps.keys(), ...guide.towns.keys()]) {
    expect(articles[`area/${id}`]?.title, id).toBeTruthy()
    expect(articles[`habitat/${habitatOf(guide, id)?.id}`]?.title, id).toBeTruthy()
  }
})
