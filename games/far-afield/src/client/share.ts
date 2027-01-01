import { caughtWords, howMany, pathOf } from '../invite/words.ts'
import type { Photo } from '../play/save.ts'
import type { AnimalSeed } from '../seeds/types.ts'
import { el } from './dom.ts'
import { icon } from './icons.ts'

/** Phones and tablets have a list of apps to send things to. On a computer, people paste a link */
const hasApps = () =>
  typeof navigator.share === 'function' && matchMedia('(pointer: coarse)').matches

/**
 * A button that invites someone to play, with what they caught. The link only says which animal and
 * how many, so it works without their photo or their game being anywhere but here. After it
 * come what it says, and the link for anyone who has to copy it themselves.
 */
export function shareCaught(
  animal: AnimalSeed,
  photo: () => Promise<Photo | undefined>,
): HTMLElement[] {
  const note = el('p', { className: 'soft', role: 'status' })
  const field = el('input', { type: 'text', readOnly: true, hidden: true })
  field.ariaLabel = 'Link to share'
  const press = el('button', { type: 'button', className: 'share' }, 'Share')
  press.prepend(icon('share'))
  press.append(el('span', { className: 'unseen', textContent: ` your photo of ${animal.name}` }))

  async function link() {
    // Without the photo there's no knowing how many were in it, but there was one
    const taken = await photo().catch(() => undefined)
    const how = howMany(taken?.seen.find(({ id }) => id === animal.id)?.many ?? 1)
    return {
      title: 'Far Afield',
      text: `I caught a photo of ${caughtWords(animal, how)} in Far Afield. Come and play.`,
      url: `${location.origin}${pathOf({ id: animal.id, how })}`,
    }
  }

  press.onclick = async () => {
    const invite = await link()
    note.textContent = ''
    field.hidden = true
    if (hasApps()) {
      try {
        return await navigator.share(invite)
      } catch (error) {
        // They changed their mind. Anything else, such as being in a frame, and they copy it
        if ((error as Error).name === 'AbortError') return
      }
    }
    try {
      await navigator.clipboard.writeText(invite.url)
      note.textContent = 'Link copied. Paste it to someone you’d like to play.'
    } catch {
      note.textContent = 'Copy this link, and send it to someone you’d like to play.'
      field.value = invite.url
      field.hidden = false
      field.select()
    }
  }
  return [press, note, field]
}
