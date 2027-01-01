import type { Article } from '../seeds/types.ts'
import { createAlbum, type Stuck } from './album.ts'
import { ApiError, problemOf } from './api.ts'
import { type Context, linkTo } from './context.ts'
import { button, el } from './dom.ts'
import { browserKeep } from './keep.ts'
import { createLibrary, type Facts, type Kept } from './library.ts'
import { whenSeen } from './when-seen.ts'

type Here = Pick<Context, 'provider'>
type Kind = 'animal' | 'habitat' | 'area' | 'landmark'

let articles: Record<string, Article> = {}
/** Say what to look things up as, which comes with the base data. */
export const readAbout = (found: typeof articles) => {
  articles = found
}
const about = createLibrary(async () => articles, undefined, browserKeep<Kept>())
const album = createAlbum(about, undefined, browserKeep<Stuck>())

const paragraphs = (words: string[]) => words.map((each) => el('p', { textContent: each }))
const statusLine = (status: string) =>
  el(
    'p',
    {},
    'Conservation status: ',
    el('strong', { textContent: status }),
    el('span', { className: 'soft', textContent: ' (IUCN Red List, from GBIF)' }),
  )
/** The licence asks for this much. It's the only link, and the words themselves have none */
const credit = (provider: Here['provider'], source: string, about = '') =>
  el(
    'p',
    { className: 'soft credit' },
    'Shortened from ',
    linkTo(provider, 'Wikipedia', source),
    about && ` on ${about}`,
    ', CC BY-SA 4.0',
  )
const lines = (many: number) => [
  el('p', { className: 'unseen', role: 'status', textContent: 'Looking it up…' }),
  ...Array.from({ length: many }, () => el('span', { className: 'waiting' })),
]

/** Something to open and read more about, which asks for the words the first time it's opened. */
export function learnMore({ provider }: Here, kind: Kind, id: string, name: string): HTMLElement {
  const body = el('div', { className: 'facts' })
  const summary = el('summary', { textContent: 'Learn more' })
  summary.append(el('span', { className: 'unseen', textContent: ` about ${name}` }))
  const more = el('details', { className: 'learn' }, summary, body)
  let asked = false

  const show = ({ intro, parts, status, source }: Facts) =>
    body.replaceChildren(
      ...(status ? [statusLine(status)] : []),
      ...paragraphs(intro),
      ...parts.map(({ name: part, words }) =>
        el('details', {}, el('summary', { textContent: part }), ...paragraphs(words)),
      ),
      credit(provider, source),
    )

  async function load() {
    asked = true
    body.setAttribute('aria-busy', 'true')
    body.replaceChildren(...lines(3))
    try {
      show(await about(`${kind}/${id}`))
    } catch (error) {
      asked = false
      body.replaceChildren(
        el('p', { role: 'status', textContent: problemOf(error) }),
        button('Try again', () => void load()),
      )
    }
    body.removeAttribute('aria-busy')
  }
  more.addEventListener('toggle', () => {
    if (more.open && !asked) void load()
  })
  return more
}

/** How long to leave Wikipedia alone after it's had enough, and how long a page is looked at first */
const REST = 60_000
const GLANCE = 350
let tiredAt = 0

/** Do something once someone's stopped at a page. Flicking past doesn't count. */
export const whenStopped = (page: HTMLElement, still: () => Promise<void>, act: () => void) =>
  whenSeen(page, async () => {
    await still()
    await new Promise((resolve) => setTimeout(resolve, GLANCE))
    // They've turned over already, so wait until they come back
    if (page.isConnected) act()
    else whenStopped(page, still, act)
  })

/**
 * The photo of something in real life, such as `animal/red-fox`, and the credit to put by it. Only
 * if there is one, and Wikipedia's left alone when it's had enough.
 */
export async function realPhoto(
  { provider }: Here,
  id: string,
): Promise<{ picture: HTMLCanvasElement; credit: HTMLElement } | undefined> {
  const photo = await album(id, Date.now() - tiredAt > REST)
  if (!photo) return
  const { bytes, type, by, licence, source } = photo
  const picture = el('canvas')
  try {
    const image = await createImageBitmap(new Blob([bytes], { type }))
    picture.width = image.width
    picture.height = image.height
    picture.getContext('2d')?.drawImage(image, 0, 0)
    image.close()
  } catch {
    return
  }
  const credit = el(
    'p',
    { className: 'soft credit' },
    `Real photo${by && ` by ${by}`}, ${licence}, cropped, from `,
    linkTo(provider, 'Wikimedia Commons', source),
  )
  return { picture, credit }
}

/**
 * A page of a book to read, which looks itself up once someone's stopped at it. Flicking past
 * asks for nothing.
 */
export function readingPage(
  { provider }: Here,
  kind: Kind,
  id: string,
  still: () => Promise<void>,
): HTMLElement {
  const page = el('section', { className: 'page reading' })

  function show({ title, intro, parts, status, source }: Facts) {
    const all = [...(intro.length ? [{ name: 'About', words: intro }] : []), ...parts]
    const words = el('div', { className: 'words', tabIndex: 0, role: 'region' })
    const choices = all.map((part) =>
      button(part.name, () => {
        read(part)
        words.scrollTop = 0
      }),
    )
    const read = (part: (typeof all)[number]) => {
      words.ariaLabel = part.name
      words.replaceChildren(
        el('h3', { textContent: part.name }),
        ...(status && part === all[0] ? [statusLine(status)] : []),
        ...paragraphs(part.words),
      )
      for (const [i, choice] of choices.entries())
        choice.setAttribute('aria-pressed', `${all[i] === part}`)
    }
    if (all[0]) read(all[0])
    page.replaceChildren(
      words,
      ...(choices.length > 1 ? [el('div', { className: 'parts' }, ...choices)] : []),
      // An area's article can be about something a little different, such as the moor in its middle
      credit(provider, source, kind === 'area' ? title : ''),
    )
  }

  function rest() {
    const blur = el('div', { className: 'blur', ariaHidden: 'true' })
    blur.append(...Array.from({ length: 9 }, () => el('span', { className: 'waiting' })))
    page.replaceChildren(
      blur,
      el(
        'div',
        { className: 'tired', role: 'status' },
        el('h3', { textContent: 'Our eyes have gone blurry' }),
        el('p', {
          textContent:
            'That’s a lot of reading. Rest them for a minute and the words will come back.',
        }),
        button('Look again', () => void load(true), 'main'),
      ),
    )
  }

  async function load(insist = false) {
    page.setAttribute('aria-busy', 'true')
    page.replaceChildren(...lines(8))
    try {
      show(await about(`${kind}/${id}`, insist || Date.now() - tiredAt > REST))
    } catch (error) {
      if (error instanceof ApiError && error.code === 'nothing_known')
        page.replaceChildren(el('p', { textContent: problemOf(error) }))
      else {
        if (insist || Date.now() - tiredAt > REST) tiredAt = Date.now()
        rest()
      }
    }
    page.removeAttribute('aria-busy')
  }

  page.append(...lines(8))
  whenStopped(page, still, () => void load())
  return page
}
