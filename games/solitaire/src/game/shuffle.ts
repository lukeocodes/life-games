import type { Card } from './cards.ts'

/** 128 bits, as 32 lowercase hex digits. */
export const SEED = /^[0-9a-f]{32}$/

/** sfc32: a small, fast generator. The same seed gives the same numbers everywhere. */
function numbers(seed: string): () => number {
  let [a, b, c, d] = [0, 8, 16, 24].map(
    (at) => Number.parseInt(seed.slice(at, at + 8), 16) | 0,
  ) as [number, number, number, number]
  const next = () => {
    const t = (((a + b) | 0) + d) | 0
    d = (d + 1) | 0
    a = b ^ (b >>> 9)
    b = (c + (c << 3)) | 0
    c = (c << 21) | (c >>> 11)
    c = (c + t) | 0
    return (t >>> 0) / 2 ** 32
  }
  // The first few numbers still look like the seed.
  for (let i = 0; i < 15; i++) next()
  return next
}

/** The pack in the order this seed deals it. */
export function shuffle(seed: string): Card[] {
  if (!SEED.test(seed)) throw new Error('A seed is 32 hex digits')
  const random = numbers(seed)
  const pack = Array.from({ length: 52 }, (_, card) => card)
  for (let i = pack.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[pack[i], pack[j]] = [pack[j] as Card, pack[i] as Card]
  }
  return pack
}
