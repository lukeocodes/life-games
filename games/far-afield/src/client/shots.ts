import type { Guide } from '../play/data.ts'
import {
  againOf,
  award,
  counts,
  type News,
  type Photo,
  type Rules,
  record,
  ruleFrom,
  type Save,
} from '../play/save.ts'
import { type Aim, type Caught, compose, factsOf, type Scene, type Subject } from '../play/shoot.ts'
import type { Me } from '../server/play.ts'
import type { Answer } from './api.ts'
import type { Context } from './context.ts'

/** How long photos wait for something else to go with before they're sent on their own */
const WAIT = 45_000
/** Send them once there are this many. The server takes 12 */
const MANY = 8
/** The server won't take two photos closer together than this */
const APART = 900

/** What a photo needs from the page: what's there, and the server's notes to prove it */
export type Shot = {
  aim: Aim
  found: (Subject & { note: string })[]
  held?: (Caught & { note: string }) | undefined
}
export type Taken = Pick<Answer<'photo'>, 'photo' | 'film' | 'left'> & {
  caught?: number
  isNew?: string[]
  again?: ReturnType<typeof againOf>
}

/**
 * Photos that the page has worked out by the server's own rules, and will send with whatever it
 * asks next. Only ones that change nothing anyone's waiting for: a new species, a finished job or a
 * step of a quest goes straight away. The server still has the last word on every one.
 */
export class Shots {
  private waiting: { body: object; photo: Omit<Photo, 'n'> }[] = []
  private timer = 0
  private readonly context: Context
  private readonly rules: Rules

  constructor(context: Context) {
    this.context = context
    const { world, animals } = context.guide
    this.rules = { jobs: world.jobs, achievements: world.achievements, animals }
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') void this.send()
    })
  }

  async take(
    { aim, found, held }: Shot,
    scene: Omit<Scene, 'guide' | 'save' | 'now'>,
  ): Promise<Taken | undefined> {
    const { context } = this
    const { guide, me } = context
    const body = {
      ...aim,
      notes: found.map(({ note }) => note),
      ...(held ? { catch: held.note } : {}),
    }
    // What's on film is a secret until it's developed
    if (me.camera === 'film-camera') return context.act('photo', body)

    const at = Math.max(context.now(), me.last + APART)
    const photo = compose({ ...scene, guide, save: me, now: at }, aim, found, held)
    const nothing = { photo: null, film: false, left: 0 }
    if (!photo) return nothing
    const again = againOf(me, photo.who, photo.points)
    if (again === 'same') return { ...nothing, again }
    const after = withPhoto(me, photo, guide, this.rules)
    if (after.matters) return context.act('photo', body)

    context.me = after.me
    this.waiting.push({ body: { ...body, at }, photo })
    if (this.waiting.length >= MANY) void this.send()
    else this.timer ||= window.setTimeout(() => void this.send(), WAIT)
    return { ...nothing, photo: { ...photo, n: after.me.counts.photos }, isNew: [], again }
  }

  /** Send any that are waiting now, rather than with the next thing. */
  async send() {
    clearTimeout(this.timer)
    this.timer = 0
    if (!this.waiting.length) return
    await this.context.act('keep', {}, ['offline', 'server_error', 'busy'])
    if (this.waiting.length) this.timer ||= window.setTimeout(() => void this.send(), WAIT)
  }

  /** Hand over the ones that are waiting, oldest first. */
  collect(): object[] {
    return this.waiting.map(({ body }) => body)
  }

  /** The server has dealt with this many of them. */
  sent(many: number) {
    this.waiting.splice(0, many)
  }

  /** Their game with the photos that the server hasn't heard about yet */
  on(me: Me): Me {
    return this.waiting.reduce(
      (so, { photo }) => withPhoto(so, photo, this.context.guide, this.rules).me,
      me,
    )
  }
}

/** Their game after a photo, and whether it did anything that they should hear about now */
export function withPhoto(before: Me, taken: Omit<Photo, 'n'>, guide: Guide, rules: Rules) {
  const me = structuredClone(before)
  // The rules for photos don't look at the film, which is all that the page has less of
  const save = me as unknown as Save
  const photo: Photo = { n: ++me.counts.photos, ...taken }
  const facts = factsOf(guide, photo, me.best)
  const step = me.quest.now?.steps[me.quest.now.step]
  const isStep = step !== undefined && counts(ruleFrom(step.rule), facts)
  const news: News[] = [...record(save, photo, facts, rules), ...award(save, rules, taken.at)]
  me.last = taken.at
  return { me, matters: isStep || news.length > 0 || facts.seen.some(({ isNew }) => isNew) }
}
