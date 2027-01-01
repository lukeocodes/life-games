import type { Keep } from './keep.ts'
import { askWikipedia, type Facts } from './library.ts'

/**
 * Photos of animals in real life, from the top of their Wikipedia articles. The player's own
 * browser gets each one and keeps it, so it's still there without a connection. Their licences
 * ask us to say who took them.
 */
export type RealPhoto = {
  bytes: ArrayBuffer
  type: string
  /** Who took it */
  by: string
  licence: string
  /** The photo's own page, with its licence */
  source: string
}
/** What's kept for an animal. There's no photo if the picture turned out not to be one */
export type Stuck = { file: string; photo?: RealPhoto }

const PATIENCE = 15_000

type About = {
  imageinfo?: {
    descriptionurl?: string
    extmetadata?: Record<string, { value?: unknown } | undefined>
  }[]
}

/** Articles without a photo often have one of these in its place */
const NOT_A_PHOTO =
  /\b(maps?|distribution|drawings?|illustrations?|paintings?|engravings?|lithographs?|diagrams?|sketch(es)?|coats? of arms|flags?|logos?)\b/i

export const isPhoto = (file: string, categories = '') =>
  !/\.(svg|gif)$/i.test(file) && !NOT_A_PHOTO.test(`${file.replaceAll('_', ' ')}|${categories}`)

const SIGNS: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', nbsp: ' ' }

/** The words in a credit, which comes as a piece of a web page. It's only ever shown as text */
export const wordsIn = (html: string) =>
  html
    .replace(/<(style|script)[\s\S]*?<\/\1>/gi, '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Math.min(Number(code), 0x10ffff)))
    .replace(/&(\w+);/g, (all, name) => SIGNS[name] ?? all)
    .replace(/\s+/g, ' ')
    .replace(/ ([,.;:)])/g, '$1')
    .trim()

/** Who took it, without the links and letters that some people add. The photo's page has it all */
export function nameIn(credit: string): string {
  const name = credit
    .replace(/\(\s*(https?:\/\/\S*|talk)\s*\)|https?:\/\/\S+/gi, '')
    .replace(/\s+/g, ' ')
    .trim()
  return name.length > 60 ? `${name.slice(0, 60).replace(/\s\S*$/, '')}…` : name
}

export function createAlbum(
  /** Looks up an article, which says what picture it has */
  about: (id: string, asking?: boolean) => Promise<Facts>,
  get: typeof fetch = (...args) => fetch(...args),
  keep?: Keep<Stuck>,
) {
  async function fetchPhoto(file: string, url: string): Promise<RealPhoto | undefined> {
    const page = await askWikipedia<About>(get, {
      prop: 'imageinfo',
      iiprop: 'url|extmetadata',
      iiextmetadatafilter: 'Artist|LicenseShortName|Categories',
      titles: `File:${file}`,
    })
    const info = page?.imageinfo?.[0]
    const say = (name: string) => wordsIn(String(info?.extmetadata?.[name]?.value ?? ''))
    const [source, licence] = [info?.descriptionurl, say('LicenseShortName')]
    // Without these there's no knowing if it can be shown, so try again another time
    if (!source || !licence) throw new Error(`Nobody says who took ${file}`)
    if (!isPhoto(file, say('Categories'))) return
    const answer = await get(url, { signal: AbortSignal.timeout(PATIENCE) })
    if (!answer.ok) throw new Error(`${new URL(url).host} answered ${answer.status}`)
    const bytes = await answer.arrayBuffer()
    const type = answer.headers.get('content-type') ?? ''
    return { bytes, type, by: nameIn(say('Artist')), licence, source }
  }

  /** The photo of something in real life, if its article has one */
  return async function photoOf(id: string, asking = true): Promise<RealPhoto | undefined> {
    const key = `photo/${id}`
    const before = await keep?.get(key)
    try {
      const { picture } = await about(id, asking)
      if (!picture) return asking ? undefined : before?.photo
      if (before?.file === picture.file) return before.photo
      if (!asking) return before?.photo
      const photo = await fetchPhoto(picture.file, picture.url)
      void keep?.set(key, { file: picture.file, ...(photo ? { photo } : {}) })
      return photo
    } catch {
      // It's an extra, so the page is fine with an old one or without
      return before?.photo
    }
  }
}
