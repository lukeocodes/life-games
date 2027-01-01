import type { Article } from '../seeds/types.ts'
import { ApiError } from './api.ts'
import type { Keep } from './keep.ts'

/**
 * Facts about animals and habitats, asked for when someone wants to read them and never kept in
 * a save or a seed. The player's own browser asks, so each player has their own allowance, and
 * it keeps the answers so that it seldom has to. The words are Wikipedia's and the conservation status is the IUCN's, by way
 * of GBIF. Both come from their APIs as plain text and data, so there's no page to pick apart
 * and nothing that could be a link or a tag.
 */

export type Kept = { at: number; facts: Facts }

export type Facts = {
  title: string
  /** Paragraphs from the top of the article */
  intro: string[]
  parts: { name: string; words: string[] }[]
  /** How threatened it is, in words */
  status?: string
  /** The picture at the top of the article, or null if it hasn't one. Older answers don't say */
  picture?: Picture | null
  /** Where the words came from, which their licence asks us to say */
  source: string
}

/** A picture's name on Wikipedia, and where there's a small copy */
export type Picture = { file: string; url: string }

export const WIKIPEDIA = 'https://en.wikipedia.org'
const GBIF = 'https://api.gbif.org/v1/species'
const PATIENCE = 6000
const PARAGRAPHS = 3
/** How wide to have pictures. Wikipedia only makes certain sizes */
export const PICTURE = 500
/** Articles change, so ask again once an answer's this old */
const FRESH = 30 * 24 * 60 * 60_000

/** The parts of an article worth reading in a game. The rest is lists, history and names. */
const WORTH_READING =
  /^(general )?(description|appearance|identification|characteristics|physical|anatomy|distribution|geographic|range|habitat|ecology|behaviou?r|diet|feeding|food|hunting|predat|breeding|reproduction|life ?cycle|life history|migration|voice|vocali[sz]|calls?\b|song|conservation|status|threats|climate|flora|fauna|plants|vegetation|trees|animals|wildlife|biodiversity|adaptations|zonation)/i

/** An area's article says more about the place and its past, which is worth reading too */
const WORTH_READING_OF_PLACES =
  /^(physical |natural )?(geography|geology|topography|landscape|landforms|hydrology|nature|natural|environment|protected|national park|history|prehistory|etymology|toponymy|landmarks|attractions|tourism|culture|islands|lakes|rivers|features|extent|marine|oceanography)/i

const STATUS: Record<string, string> = {
  LEAST_CONCERN: 'Least concern',
  NEAR_THREATENED: 'Near threatened',
  VULNERABLE: 'Vulnerable',
  ENDANGERED: 'Endangered',
  CRITICALLY_ENDANGERED: 'Critically endangered',
  EXTINCT_IN_THE_WILD: 'Extinct in the wild',
  EXTINCT: 'Extinct',
  DATA_DEFICIENT: 'Not enough is known to say',
}

/** Paragraphs without what's left behind when links, sounds and footnotes are taken out */
export function tidy(text: string): string[] {
  return text
    .split('\n')
    .map((line) =>
      line
        .replace(/\b(?:https?:\/\/|www\.)\S+/gi, '')
        .replace(/\[\d+\]/g, '')
        .replace(/\((?:\s*[;,])+\s*/g, '(')
        .replace(/(?:\s*[;,])+\s*\)/g, ')')
        .replace(/\s*\(\s*\)/g, '')
        .replace(/\s+/g, ' ')
        .replace(/ ([,.;:])/g, '$1')
        .trim(),
    )
    .filter((line) => line.length > 40 && /[.!?)”"]$/.test(line))
}

/** The top of an article and the parts worth reading, from its plain text */
export function readArticle(text: string, ofPlace = false): Pick<Facts, 'intro' | 'parts'> {
  const [top = '', ...rest] = text.split(/^== *(?=[^=])/m)
  const parts = rest.flatMap((part) => {
    const [, name = '', words = ''] = /^(.+?) *==[^\S\n]*\n?([\s\S]*)$/.exec(part) ?? []
    // Smaller headings go, and the words under them stay
    const kept = tidy(words.replace(/^=+.*=+[^\S\n]*$/gm, '')).slice(0, PARAGRAPHS)
    const isWorth = WORTH_READING.test(name) || (ofPlace && WORTH_READING_OF_PLACES.test(name))
    return isWorth && kept.length ? [{ name, words: kept }] : []
  })
  return { intro: tidy(top).slice(0, PARAGRAPHS), parts }
}

type Page = {
  title: string
  missing?: boolean
  extract?: string
  pageimage?: string
  thumbnail?: { source: string }
}

/** Ask for some data, without waiting too long for it */
export async function ask<T>(
  get: typeof fetch,
  url: string,
  query: Record<string, string>,
): Promise<T> {
  // No headers of our own, because the browser would have to ask permission to send them
  const answer = await get(`${url}?${new URLSearchParams(query)}`, {
    signal: AbortSignal.timeout(PATIENCE),
  })
  if (!answer.ok) throw new Error(`${new URL(url).host} answered ${answer.status}`)
  return (await answer.json()) as T
}

/** Ask Wikipedia about one page */
export const askWikipedia = <T>(get: typeof fetch, query: Record<string, string>) =>
  ask<{ query?: { pages?: T[] } }>(get, `${WIKIPEDIA}/w/api.php`, {
    action: 'query',
    format: 'json',
    formatversion: '2',
    redirects: '1',
    // Lets a page on another site read it, without saying who's asking
    origin: '*',
    // The browser can keep it for a day
    maxage: '86400',
    smaxage: '86400',
    ...query,
  }).then(({ query }) => query?.pages?.[0])

export function createLibrary(
  /** What to look each thing up as, by `animal/red-fox` or `habitat/savanna` */
  articles: () => Promise<Record<string, Article>>,
  get: typeof fetch = (...args) => fetch(...args),
  keep?: Keep<Kept>,
  now = Date.now,
) {
  const kept = new Map<string, Promise<Facts>>()

  async function wordsOn(title: string, ofPlace: boolean) {
    const page = await askWikipedia<Page>(get, {
      prop: 'extracts|pageimages',
      explaintext: '1',
      exsectionformat: 'wiki',
      piprop: 'name|thumbnail',
      pithumbsize: `${PICTURE}`,
      // Some articles borrow a picture that nobody else may show
      pilicense: 'free',
      titles: title,
    })
    if (!page || page.missing) throw new ApiError('nothing_known')
    const read = readArticle(page.extract ?? '', ofPlace)
    if (!read.intro.length && !read.parts.length) throw new ApiError('nothing_known')
    const source = `${WIKIPEDIA}/wiki/${encodeURIComponent(page.title.replaceAll(' ', '_'))}`
    const { pageimage: file, thumbnail } = page
    const picture = file && thumbnail ? { file, url: thumbnail.source } : null
    return { title: page.title, ...read, picture, source }
  }

  async function statusOf(scientific: string): Promise<string | undefined> {
    const { usageKey, rank } = await ask<{ usageKey?: number; rank?: string }>(
      get,
      `${GBIF}/match`,
      {
        name: scientific,
        kingdom: 'Animalia',
      },
    )
    if (!usageKey || rank !== 'SPECIES') return
    const { category = '' } = await ask<{ category?: string }>(
      get,
      `${GBIF}/${usageKey}/iucnRedListCategory`,
      {},
    )
    return STATUS[category]
  }

  async function lookUp({ title, wild }: Article, ofPlace: boolean): Promise<Facts> {
    const [words, status] = await Promise.all([
      wordsOn(title, ofPlace),
      // The words are worth having without it
      wild ? statusOf(wild).catch(() => undefined) : undefined,
    ])
    return { ...words, ...(status ? { status } : {}) }
  }

  async function find(id: string, asking: boolean): Promise<Facts> {
    const before = await keep?.get(id)
    // What was kept before there were pictures is worth asking for again
    const isWhole = before?.facts.picture !== undefined
    if (before && isWhole && now() - before.at < FRESH) return before.facts
    if (!asking) {
      if (before) return before.facts
      throw new ApiError('no_answer')
    }
    const all = await articles()
    const article = Object.hasOwn(all, id) ? all[id] : undefined
    if (!article) throw new ApiError('nothing_known')
    try {
      const facts = await lookUp(article, id.startsWith('area/'))
      void keep?.set(id, { at: now(), facts })
      return facts
    } catch (error) {
      // Old words are better than none
      if (before) return before.facts
      throw error
    }
  }

  /** What's known about one thing in the game. Without `asking`, only if it's been read before */
  return async function about(id: string, asking = true): Promise<Facts> {
    const facts = kept.get(id) ?? find(id, asking)
    kept.set(id, facts)
    try {
      return await facts
    } catch (error) {
      kept.delete(id)
      // A refusal from Wikipedia can look just like being offline
      throw error instanceof ApiError ? error : new ApiError('no_answer')
    }
  }
}
