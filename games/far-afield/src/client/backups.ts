import { problemOf } from './api.ts'
import type { Context } from './context.ts'
import { button, count, el } from './dom.ts'
import { guestKey, moveTo } from './providers/direct.ts'
import type { Sheet } from './sheet.ts'

const text = (words: string, className = '') => el('p', { textContent: words, className })
const heading = (words: string) => el('h3', { textContent: words })

/** How long ago something was, in words */
export function sinceThen(at: number, now: number): string {
  const minutes = Math.floor((now - at) / 60_000)
  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${count(minutes, 'minute')} ago`
  return `on ${new Date(at).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}`
}

/** Copies of their game: when the last one went, sending one now, and getting one back */
export function createBackups({ provider, api, home, now }: Context, sheet: Sheet) {
  /** With no account, so the key to their game is theirs to look after */
  const alone = provider.id === 'direct'

  async function openBackups(back?: () => void) {
    const state = text('')
    state.setAttribute('role', 'status')
    const send = button('Back up now', () => void backUp(), 'main')
    const restoring = el('div', { className: 'restoring' })
    sheet.open(
      'Backup and restore',
      [
        text(
          'Your game is saved on this device as you play. A small copy goes to the cloud about every ten minutes, so you can get it back.',
        ),
        state,
        el('div', { className: 'links' }, send),
        ...(alone ? saveKey() : elsewhere()),
        restoring,
      ],
      { back, icon: 'backup' },
    )

    async function show() {
      const { at, isNew } = await home.backup()
      state.textContent = at
        ? `Last backed up ${sinceThen(at, now())}. ${isNew ? 'You’ve done more since, which goes with the next one.' : 'There’s nothing new to send.'}`
        : 'This game hasn’t been backed up yet.'
      send.disabled = !isNew
      restoring.replaceChildren(...(at ? putBack(at) : []))
    }
    async function backUp() {
      send.disabled = true
      state.textContent = 'Backing up…'
      try {
        await home.backUp()
        await show()
      } catch (error) {
        state.textContent = problemOf(error)
        send.disabled = false
      }
    }
    await show()
  }

  /** Swap the game that's here for the copy in the cloud. */
  function putBack(at: number): HTMLElement[] {
    const note = text('', 'soft')
    note.setAttribute('role', 'status')
    const ask = button('Restore from the cloud', () => {
      sure.hidden = false
      ask.hidden = true
      note.textContent =
        'Anything you’ve done on this device since its last backup goes, and it can’t be undone.'
      sure.focus()
    })
    const sure = button(
      'Yes, restore it',
      async () => {
        sure.disabled = true
        note.textContent = 'Getting your game…'
        try {
          await home.restore()
          location.reload()
        } catch (error) {
          note.textContent = problemOf(error)
          sure.disabled = false
        }
      },
      'danger',
    )
    sure.hidden = true
    return [
      heading('Restore'),
      text(
        `Go back to the copy in the cloud. This device last sent one ${sinceThen(at, now())}, and another device may have sent a newer one.`,
      ),
      el('div', { className: 'links' }, ask, sure),
      note,
    ]
  }

  /** Whoever signed them in knows who they are, so there's nothing to look after. */
  const elsewhere = () => [
    heading('Playing on another device'),
    text(
      'Open the game there and sign in the same way. Your game comes with you. Back up here first, so it has everything.',
    ),
  ]

  /** Someone playing on their own takes their game to another browser with this. */
  function saveKey(): HTMLElement[] {
    const note = text('', 'soft')
    note.setAttribute('role', 'status')
    const copy = button('Copy my save key', async () => {
      const key = guestKey.get() ?? ''
      try {
        await navigator.clipboard.writeText(key)
        note.textContent = 'Copied. Anyone with it can get your game, so keep it to yourself.'
      } catch {
        note.textContent = `Your browser didn’t allow that, so here it is to write down: ${key}`
      }
    })
    const problem = el('p', { className: 'problem' })
    problem.setAttribute('role', 'status')
    const field = el('input', { type: 'text', autocomplete: 'off', spellcheck: false })
    const form = el(
      'form',
      { className: 'profile', noValidate: true },
      el('label', {}, 'Save key from another device', field),
      problem,
      button('Get that game', () => form.requestSubmit()),
    )
    form.onsubmit = async (event) => {
      event.preventDefault()
      problem.textContent = 'Looking for that game…'
      try {
        // The game that's here is only safe if the cloud has it
        await home.backUp()
        await moveTo(api, field.value)
      } catch (error) {
        problem.textContent = problemOf(error)
      }
    }
    return [
      heading('Your save key'),
      text(
        'It gets your game back on another device, or here if you clear this browser’s data. Copy it somewhere safe, as nobody can look it up for you.',
      ),
      el('div', { className: 'links' }, copy),
      note,
      heading('Play a game from another device'),
      text('It takes this one’s place here. Copy this game’s save key first if you want it again.'),
      form,
    ]
  }

  return openBackups
}
