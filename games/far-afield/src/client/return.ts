import type { Facing } from '../art/person.ts'

/** Where someone was standing when they pressed Reload */
export type Standing = { place: string; x: number; y: number; facing: Facing; wet?: number }

/**
 * Load the page again and go straight back into the game. The note is kept in the page's own
 * history, which outlives a reload, and works where a browser won't let a frame store anything.
 */
export function reloadInto(id: string, standing: Standing | undefined) {
  history.replaceState({ playing: true, id, standing }, '')
  location.reload()
}

/** Whether this page was loaded that way. It only says so once, so any later reload shows the title. */
export function returning(): { id: string; standing?: Standing } | undefined {
  const note = history.state
  if (!note?.playing) return
  history.replaceState(null, '')
  return note
}
