import type { Drawings } from '../art/beasts.ts'
import type { Guide } from '../play/data.ts'
import type { Topology } from '../seeds/types.ts'
import type { Me } from '../server/play.ts'
import type { Action, Answer, Api } from './api.ts'
import { button, el } from './dom.ts'
import type { Log } from './log.ts'
import type { Who } from './profile.ts'
import type { Provider } from './providers/provider.ts'
import type { Shots } from './shots.ts'

/** What every part of the page shares */
export type Context = {
  /** Where they're playing, such as Life or on its own */
  provider: Provider
  api: Api
  who: Who
  guide: Guide
  drawings: Drawings
  /** The shape of the world, then of each open place's maps */
  outlines: Topology[]
  me: Me
  /** The server's clock */
  now: () => number
  /** Ask the server to do something, then show what came of it. Undefined if it couldn't. */
  act: <Name extends Action>(
    name: Name,
    body?: object,
    quiet?: string[],
  ) => Promise<Answer<Name> | undefined>
  /** Takes photos, and holds on to the ones that can wait */
  shots: Shots
  /** Read out to anyone using a screen reader */
  say: (text: string) => void
  /** Show a line of words for a few seconds */
  tell: (text: string) => void
  /** What's happened lately, which stays on the screen */
  log: Log
}

/** A link to somewhere else. In a frame, only the page around it can open one. */
export function linkTo({ open }: Provider, name: string, url: string): HTMLElement {
  return open
    ? button(name, () => void open(url).catch(() => {}))
    : el('a', { textContent: name, href: url, target: '_blank', rel: 'noopener noreferrer' })
}
