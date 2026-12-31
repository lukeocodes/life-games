import type { Article } from '../seeds/types.ts'
import { ApiError } from './api.ts'

/**
 * Facts about animals and habitats, asked for when someone wants to read them and never kept in
 * a save or a seed. The player's own browser asks, so each player has their own allowance. The words are Wikipedia's and the conservation status is the IUCN's, by way
 * of GBIF. Both come from their APIs as plain text and data, so there's no page to pick apart
 * and nothing that could be a link or a tag.
 */

export type Facts = {
  title: string
  /** Paragraphs from the top of the article */
  intro: string[]
  parts: { name: string; words: string[] }[]
  /** How threatened it is, in words */
  status?: string
  /** Where the words came from, which their licence asks us to say */
  source: string
}

const WIKIPEDIA = 'https://en.wikipedia.org'
const GBIF = 'https://api.gbif.org/v1/species'
const PATIENCE = 6000
const PARAGRAPHS = 3

/** The parts of an article worth reading in a game. The rest is lists, history and names. */
const WORTH_READING =
  /^(general )?(description|appearance|identification|characteristics|physical|anatomy|distribution|geographic|range|habitat|ecology|behaviou?r|diet|feeding|food|hunting|predat|breeding|reproduction|life ?cycle|life history|migration|voice|vocali[sz]|calls?\b|song|conservation|status|threats|climate|flora|fauna|plants|vegetation|trees|animals|wildlife|biodiversity|adaptations|zonation)/i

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
export function readArticle(text: string): Pick<Facts, 'intro' | 'parts'> {
  const [top = '', ...rest] = text.split(/^== *(?=[^=])/m)
  const parts = rest.flatMap((part) => {
    const [, name = '', words = ''] = /^(.+?) *==[^\S\n]*\n?([\s\S]*)$/.exec(part) ?? []
    // Smaller headings go, and the words under them stay
    const kept = tidy(words.replace(/^=+.*=+[^\S\n]*$/gm, '')).slice(0, PARAGRAPHS)
    return WORTH_READING.test(name) && kept.length ? [{ name, words: kept }] : []
  })
  return { intro: tidy(top).slice(0, PARAGRAPHS), parts }
}

type Page = { title: string; missing?: boolean; extract?: string }

export function createLibrary(
  /** What to look each thing up as, by `animal/red-fox` or `habitat/savanna` */
  articles: () => Promise<Record<string, Article>>,
  get: typeof fetch = (...args) => fetch(...args),
) {
  const kept = new Map<string, Promise<Facts>>()

  async function ask<T>(url: string, query: Record<string, string>): Promise<T> {
    // No headers of our own, because the browser would have to ask permission to send them
    const answer = await get(`${url}?${new URLSearchParams(query)}`, {
      signal: AbortSignal.timeout(PATIENCE),
    })
    if (!answer.ok) throw new Error(`${new URL(url).host} answered ${answer.status}`)
    return (await answer.json()) as T
  }

  async function wordsOn(title: string) {
    const { query } = await ask<{ query?: { pages?: Page[] } }>(`${WIKIPEDIA}/w/api.php`, {
      action: 'query',
      format: 'json',
      formatversion: '2',
      redirects: '1',
      prop: 'extracts',
      explaintext: '1',
      exsectionformat: 'wiki',
      titles: title,
      // Lets a page on another site read it, without saying who's asking
      origin: '*',
      // The browser can keep it for a day
      maxage: '86400',
      smaxage: '86400',
    })
    const page = query?.pages?.[0]
    if (!page || page.missing) throw new ApiError('nothing_known')
    const read = readArticle(page.extract ?? '')
    if (!read.intro.length && !read.parts.length) throw new ApiError('nothing_known')
    const source = `${WIKIPEDIA}/wiki/${encodeURIComponent(page.title.replaceAll(' ', '_'))}`
    return { title: page.title, ...read, source }
  }

  async function statusOf(scientific: string): Promise<string | undefined> {
    const { usageKey, rank } = await ask<{ usageKey?: number; rank?: string }>(`${GBIF}/match`, {
      name: scientific,
      kingdom: 'Animalia',
    })
    if (!usageKey || rank !== 'SPECIES') return
    const { category = '' } = await ask<{ category?: string }>(
      `${GBIF}/${usageKey}/iucnRedListCategory`,
      {},
    )
    return STATUS[category]
  }

  async function lookUp({ title, wild }: Article): Promise<Facts> {
    const [words, status] = await Promise.all([
      wordsOn(title),
      // The words are worth having without it
      wild ? statusOf(wild).catch(() => undefined) : undefined,
    ])
    return { ...words, ...(status ? { status } : {}) }
  }

  /** What's known about one thing in the game */
  return async function about(id: string): Promise<Facts> {
    const before = kept.get(id)
    if (before) return before
    const facts = articles().then((all) => {
      const article = Object.hasOwn(all, id) ? all[id] : undefined
      if (!article) throw new ApiError('nothing_known')
      return lookUp(article)
    })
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
