/**
 * Chance that can be replayed. The server hands out the seed, and the same seed gives the
 * same rolls, so the server can play a run again and get the same answer.
 */

/** Turn the server's text seed into the number the rolls start from. */
export function seedFrom(text: string): number {
  let hash = 2166136261
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 16777619)
  return hash >>> 0
}

/** One roll (mulberry32): a number from 0 up to 1, and the state for the next. */
export function roll(state: number): [value: number, next: number] {
  const next = (state + 0x6d2b79f5) >>> 0
  let t = next
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return [((t ^ (t >>> 14)) >>> 0) / 4294967296, next]
}
