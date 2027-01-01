import { beforeEach, describe, expect, it } from 'vitest'
import { createAlbum, isPhoto, nameIn, type Stuck, wordsIn } from './album'
import type { Facts } from './library'

describe('telling photos from everything else', () => {
  it('leaves out maps, drawings and symbols', () => {
    for (const file of ['Vulpes_vulpes_range.svg', 'Red_Fox_distribution_map.png'])
      expect(isPhoto(file), file).toBe(false)
    expect(isPhoto('Naumann_plate.jpg', 'Bird illustrations|PD-old')).toBe(false)
    expect(isPhoto('Kent.png', 'Locator maps of England')).toBe(false)
  })

  it('keeps photos, whatever kind of file they are', () => {
    expect(isPhoto('African_Jacana.png', 'Actophilornis africanus|CC-BY-SA-4.0')).toBe(true)
    expect(isPhoto('Mountain_range.jpg', 'Mountain ranges of Kenya')).toBe(true)
  })
})

it('reads who took it as words alone', () => {
  expect(
    wordsIn('<a href="//x.org" title="User:Jo">Jo&nbsp;Bloggs</a> &amp; <b>Al&#039;s</b>'),
  ).toBe("Jo Bloggs & Al's")
})

describe('the photo of an area', () => {
  const look = (id: string, picture: Facts['picture']) => {
    const asked: string[] = []
    const photo = createAlbum(
      async () => ({
        title: 'East Anglia',
        intro: [],
        parts: [],
        picture: picture ?? null,
        source: '',
      }),
      async (input) => {
        const url = new URL(String(input))
        if (url.pathname.startsWith('/api/rest_v1/')) {
          expect(url.pathname).toBe('/api/rest_v1/page/media-list/East_Anglia')
          const titles = ['Locator_Map.svg', 'Old_map.jpg', 'Chart.jpg', 'Fens.jpg', 'Ely.jpg']
          return Response.json({
            items: titles.map((title) => ({ title: `File:${title}`, type: 'image' })),
          })
        }
        if (url.host === 'thumb.wikimedia.org') return new Response('picture')
        const file = url.searchParams.get('titles') ?? ''
        asked.push(file)
        const info = {
          descriptionurl: `https://commons.wikimedia.org/wiki/${file}`,
          thumburl: 'https://thumb.wikimedia.org/some.jpg',
          extmetadata: {
            LicenseShortName: { value: 'CC0' },
            Categories: { value: file.includes('Chart') ? 'Maps of England' : 'Fens' },
          },
        }
        return Response.json({ query: { pages: [{ imageinfo: [info] }] } })
      },
    )(id)
    return photo.then((found) => ({ source: found?.source, asked }))
  }

  it('is the first real one when there’s a map, or nothing, at the top', async () => {
    const fens = 'https://commons.wikimedia.org/wiki/File:Fens.jpg'
    const map = { file: 'Locator_Map.svg', url: 'https://thumb.wikimedia.org/map.png' }
    expect((await look('area/GB-ENG-08', map)).source).toBe(fens)
    const { source, asked } = await look('area/GB-ENG-08', null)
    expect(source).toBe(fens)
    expect(asked).toEqual(['File:Chart.jpg', 'File:Fens.jpg'])
  })

  it('is only looked for further down when it’s an area', async () => {
    expect(await look('animal/red-fox', null)).toEqual({ source: undefined, asked: [] })
  })
})

it('keeps the name in a credit short', () => {
  expect(nameIn('JJ Harrison ( https://www.jjharrison.com.au/)')).toBe('JJ Harrison')
  expect(nameIn('Snowmanradio ( talk)')).toBe('Snowmanradio')
  expect(nameIn('Mark (Jo) Paxton')).toBe('Mark (Jo) Paxton')
  expect(nameIn(`Jo Bloggs ${'and another '.repeat(9)}`)).toMatch(/^Jo Bloggs .{30,50}…$/)
})

describe('getting a photo', () => {
  const THUMB = 'https://thumb.wikimedia.org/fox.jpg'
  const facts = (picture: Facts['picture']): Facts => ({
    title: 'Red fox',
    intro: [],
    parts: [],
    picture: picture ?? null,
    source: 'https://en.wikipedia.org/wiki/Red_fox',
  })
  let asked: string[]
  let online: boolean
  let categories: string
  let picture: Facts['picture']
  let shelf: Map<string, Stuck>
  /** Each call is like opening the game again */
  const visit = (asking = true) =>
    createAlbum(
      async () => facts(picture),
      async (input) => {
        const url = new URL(String(input))
        asked.push(url.host)
        if (!online) throw new TypeError('Failed to fetch')
        if (url.host === 'thumb.wikimedia.org')
          return new Response('picture', { headers: { 'content-type': 'image/jpeg' } })
        expect(url.searchParams.get('titles')).toBe('File:Fox.jpg')
        const extmetadata = {
          Artist: { value: '<a href="#">Jo</a>' },
          LicenseShortName: { value: 'CC BY-SA 4.0' },
          Categories: { value: categories },
        }
        const descriptionurl = 'https://commons.wikimedia.org/wiki/File:Fox.jpg'
        // Anything on Commons is missing from Wikipedia itself
        const page = { missing: true, imageinfo: [{ descriptionurl, extmetadata }] }
        return Response.json({ query: { pages: [page] } })
      },
      {
        get: async (id) => shelf.get(id),
        set: async (id, kept) => void shelf.set(id, kept),
      },
    )('animal/red-fox', asking)

  beforeEach(() => {
    asked = []
    online = true
    categories = 'Vulpes vulpes'
    picture = { file: 'Fox.jpg', url: THUMB }
    shelf = new Map()
  })

  it('comes with who took it, and needs no connection after that', async () => {
    const photo = await visit()
    expect(photo).toMatchObject({
      type: 'image/jpeg',
      by: 'Jo',
      licence: 'CC BY-SA 4.0',
      source: 'https://commons.wikimedia.org/wiki/File:Fox.jpg',
    })
    expect(asked).toEqual(['en.wikipedia.org', 'thumb.wikimedia.org'])
    online = false
    expect(await visit()).toEqual(photo)
    expect(await visit(false)).toEqual(photo)
    expect(asked).toHaveLength(2)
  })

  it('has nothing to show when an article has no picture', async () => {
    picture = null
    expect(await visit()).toBeUndefined()
    expect(asked).toEqual([])
  })

  it('asks only once about a picture that isn’t a photo', async () => {
    categories = 'Fox illustrations'
    expect(await visit()).toBeUndefined()
    expect(await visit()).toBeUndefined()
    expect(asked).toEqual(['en.wikipedia.org'])
  })

  it('goes without when there’s no connection, and tries again next time', async () => {
    online = false
    expect(await visit()).toBeUndefined()
    online = true
    expect((await visit())?.by).toBe('Jo')
  })
})
