import type { Article } from '../seeds/types.ts'
import { problemOf } from './api.ts'
import { type Context, linkTo } from './context.ts'
import { button, el } from './dom.ts'
import { createLibrary, type Facts } from './library.ts'

let articles: Promise<Record<string, Article>> | undefined
/** What to look things up as. It's only fetched once someone wants to read something. */
const about = createLibrary(() => {
  articles ??= fetch('/seeds/articles.json').then((answer) => {
    if (!answer.ok) throw new Error('No articles')
    return answer.json()
  })
  articles.catch(() => {
    articles = undefined
  })
  return articles
})

const paragraphs = (words: string[]) => words.map((each) => el('p', { textContent: each }))

/** Something to open and read more about, which asks for the words the first time it's opened. */
export function learnMore(
  { life }: Pick<Context, 'life'>,
  kind: 'animal' | 'habitat',
  id: string,
  name: string,
): HTMLElement {
  const body = el('div', { className: 'facts' })
  const summary = el('summary', { textContent: 'Learn more' })
  summary.append(el('span', { className: 'unseen', textContent: ` about ${name}` }))
  const more = el('details', { className: 'learn' }, summary, body)
  let asked = false

  const show = ({ intro, parts, status, source }: Facts) =>
    body.replaceChildren(
      ...(status
        ? [
            el(
              'p',
              {},
              'Conservation status: ',
              el('strong', { textContent: status }),
              el('span', { className: 'soft', textContent: ' (IUCN Red List, from GBIF)' }),
            ),
          ]
        : []),
      ...paragraphs(intro),
      ...parts.map(({ name: part, words }) =>
        el('details', {}, el('summary', { textContent: part }), ...paragraphs(words)),
      ),
      // The licence asks for this much. It's the only link, and the words themselves have none
      el(
        'p',
        { className: 'soft credit' },
        'Shortened from ',
        linkTo(life, 'Wikipedia', source),
        ', CC BY-SA 4.0',
      ),
    )

  async function load() {
    asked = true
    body.setAttribute('aria-busy', 'true')
    body.replaceChildren(
      el('p', { className: 'unseen', role: 'status', textContent: 'Looking it up…' }),
      ...[1, 2, 3].map(() => el('span', { className: 'waiting' })),
    )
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
