import type { Facts } from '../server/library.ts'
import { type Api, problemOf } from './api.ts'
import { type Context, linkTo } from './context.ts'
import { button, el } from './dom.ts'

const paragraphs = (words: string[]) => words.map((each) => el('p', { textContent: each }))

/** Something to open and read more about, which asks for the words the first time it's opened. */
export function learnMore(
  { api, life }: { api: Api; life?: Context['life'] },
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
      show(await api.look<Facts>(`about/${kind}/${id}`))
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
