/**
 * What's different between two versions of something, so that only that has to be sent. Things
 * inside it are compared one level down, because a save's lists are what grow.
 */
export type Changes = Record<string, Change>
type Change =
  /** Something new, or a new value */
  | { is: unknown }
  /** Not there any more */
  | { gone: true }
  /** Some of what's in it */
  | { in: Record<string, unknown>; out?: string[] }
  /** More on the end of a list, after taking some off the front */
  | { add: unknown[]; drop?: number }

type Thing = Record<string, unknown>
const isThing = (value: unknown): value is Thing =>
  value !== null && typeof value === 'object' && !Array.isArray(value)
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

export function changesTo(before: object, after: object): Changes {
  const [old, now] = [before as Thing, after as Thing]
  const changes: Changes = {}
  for (const key of new Set([...Object.keys(old), ...Object.keys(now)])) {
    if (same(old[key], now[key])) continue
    changes[key] = now[key] === undefined ? { gone: true } : changeTo(old[key], now[key])
  }
  return changes
}

function changeTo(before: unknown, after: unknown): Change {
  if (isThing(before) && isThing(after)) {
    const keys = Object.keys(after).filter((key) => after[key] !== undefined)
    const out = Object.keys(before).filter((key) => after[key] === undefined)
    const changed = keys.filter((key) => !same(before[key], after[key]))
    return {
      in: Object.fromEntries(changed.map((key) => [key, after[key]])),
      ...(out.length ? { out } : {}),
    }
  }
  if (Array.isArray(before) && Array.isArray(after))
    for (const drop of [0, 1]) {
      const kept = before.slice(drop)
      if (!kept.length || kept.length > after.length) continue
      if (!same(kept, after.slice(0, kept.length))) continue
      return { add: after.slice(kept.length), ...(drop ? { drop } : {}) }
    }
  return { is: after }
}

/** A new copy, with the changes made. What it was made from stays as it was. */
export function withChanges<T extends object>(before: T, changes: Changes): T {
  const now = { ...before } as Thing
  for (const [key, change] of Object.entries(changes)) {
    if ('gone' in change) delete now[key]
    else if ('is' in change) now[key] = change.is
    else if ('add' in change)
      now[key] = [...(now[key] as unknown[]).slice(change.drop ?? 0), ...change.add]
    else {
      const inside: Thing = { ...(now[key] as Thing), ...change.in }
      for (const each of change.out ?? []) delete inside[each]
      now[key] = inside
    }
  }
  return now as T
}
