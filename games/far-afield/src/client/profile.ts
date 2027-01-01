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
const LONGEST = 30

/** A name as it's kept: one line, with no spaces to spare, and not too long */
export const nameFrom = (text: string) =>
  Array.from(text.replace(/[\p{Cc}\s]+/gu, ' ').trim())
    .slice(0, LONGEST)
    .join('')
    .trim()

/**
 * The profile of someone playing on their own. It's only for the page to greet them with, so it
 * stays in this browser, and their game never depends on it.
 */
export const profile = {
  get name(): string {
    try {
      const { name } = JSON.parse(keep.get(KEY) ?? '{}')
      return typeof name === 'string' ? nameFrom(name) : ''
    } catch {
      return ''
    }
  },
  set name(name: string) {
    keep.set(KEY, JSON.stringify({ name }))
  },
  forget: () => keep.remove(KEY),
}

/** Use the name that came with them, or else the one they gave this browser. */
export const whoIs = (displayName: string): Who =>
  displayName ? { name: displayName, own: false } : { name: profile.name, own: true }

/** Ask for a name, or change it. Nothing happens until there is one. */
export function profileForm(who: Who, words: string, done: () => void): HTMLFormElement {
  const name = el('input', {
    type: 'text',
    value: who.name,
    required: true,
    maxLength: LONGEST,
    autocomplete: 'nickname' as AutoFill,
  })
  const problem = el('p', { className: 'problem' })
  problem.setAttribute('role', 'status')
  const form = el(
    'form',
    { className: 'profile', noValidate: true },
    el('label', {}, 'Your name', name),
    problem,
    button(words, () => form.requestSubmit(), 'main'),
  )
  // Enter does the same as the button
  form.onsubmit = (event) => {
    event.preventDefault()
    const given = nameFrom(name.value)
    problem.textContent = given ? '' : 'Type a name first. It can be anything you like.'
    if (!given) return name.focus()
    who.name = given
    profile.name = given
    name.value = given
    done()
  }
  return form
}
