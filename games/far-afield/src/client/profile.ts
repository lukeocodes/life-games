import { LONGEST_NAME, nameFrom } from '../play/name.ts'
import { button, el } from './dom.ts'
import { keep } from './settings.ts'

/** Who's playing, as the page knows them */
export type Who = {
  /** What to call them. Empty if they started before we asked */
  name: string
  /** They told us here. Otherwise it came from wherever they signed in, such as Life */
  own: boolean
}

const KEY = 'far-afield-profile'
/** What this page's game goes by, once it's known. Another tab can have another game open */
let mine: { name: string; changed?: ((name: string) => void) | undefined } | undefined

/**
 * The profile of someone playing on their own. It's for the page to greet them with and for the
 * leaderboard, and their game never depends on it.
 */
export const profile = {
  get name(): string {
    if (mine) return mine.name
    try {
      const { name } = JSON.parse(keep.get(KEY) ?? '{}')
      return typeof name === 'string' ? nameFrom(name) : ''
    } catch {
      return ''
    }
  },
  set name(name: string) {
    if (mine) mine.name = name
    keep.set(KEY, JSON.stringify({ name }))
    mine?.changed?.(name)
  },
  /** Greet them with this next time, without changing what this page's game goes by. */
  next(name: string) {
    keep.set(KEY, JSON.stringify({ name }))
  },
  /** Go by this from now on, and say if it changes. */
  use(name: string, changed?: (name: string) => void) {
    mine = { name, changed }
  },
  forget() {
    mine = undefined
    keep.remove(KEY)
  },
}

/** Use the name that came with them, or else the one they gave this browser. */
export const whoIs = (displayName: string): Who =>
  displayName ? { name: displayName, own: false } : { name: profile.name, own: true }

/** Ask for a name, or change it. Nothing happens until there is one. */
export function profileForm(
  who: Who,
  words: string,
  done: (name: string) => void,
  { label = 'Your name', save = true } = {},
): HTMLFormElement {
  const name = el('input', {
    type: 'text',
    value: who.name,
    required: true,
    maxLength: LONGEST_NAME,
    autocomplete: 'nickname' as AutoFill,
  })
  const problem = el('p', { className: 'problem' })
  problem.setAttribute('role', 'status')
  const form = el(
    'form',
    { className: 'profile', noValidate: true },
    el('label', {}, label, name),
    problem,
    button(words, () => form.requestSubmit(), 'main'),
  )
  name.oninput = () => {
    problem.textContent = ''
  }
  // Enter does the same as the button
  form.onsubmit = (event) => {
    event.preventDefault()
    const given = nameFrom(name.value)
    problem.textContent = given ? '' : 'Type a name first. It can be anything you like.'
    if (!given) return name.focus()
    if (save) {
      who.name = given
      profile.name = given
    }
    name.value = given
    done(given)
  }
  return form
}
