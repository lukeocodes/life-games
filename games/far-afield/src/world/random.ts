/**
 * Chance that always comes out the same. It uses whole numbers only, because decimals can
 * differ between a browser and a server, and both have to grow the same map.
 */

/** A 32-bit number from some words, such as a map's id. */
export function hashOf(text: string): number {
  let hash = 0x811c9dc5
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193)
  return hash >>> 0
}

/** A number from 0 to 2³²−1 for a point, the same every time. */
export function at(seed: number, x: number, y: number): number {
  let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(seed, 1274126177)
  n = Math.imul(n ^ (n >>> 13), 1103515245)
  n = Math.imul(n ^ (n >>> 16), 668265263)
  return (n ^ (n >>> 15)) >>> 0
}

/** A whole number from 0 up to, but not including, `limit`. */
export const roll = (seed: number, x: number, y: number, limit: number) => at(seed, x, y) % limit

/** Smooth hills from 0 to 255, about `2 ** shift` tiles across. */
function hills(seed: number, x: number, y: number, shift: number): number {
  const size = 1 << shift
  const cx = x >> shift
  const cy = y >> shift
  const ease = (t: number) => {
    const u = (t << 8) >> shift
    return (u * u * (768 - 2 * u)) >> 16
  }
  const fx = ease(x & (size - 1))
  const fy = ease(y & (size - 1))
  const corner = (i: number, j: number) => at(seed, cx + i, cy + j) & 255
  const top = corner(0, 0) * (256 - fx) + corner(1, 0) * fx
  const bottom = corner(0, 1) * (256 - fx) + corner(1, 1) * fx
  return (top * (256 - fy) + bottom * fy) >> 16
}

/** Hills with smaller hills on them. */
export const noise = (seed: number, x: number, y: number, shift: number) =>
  (hills(seed, x, y, shift) * 5 +
    hills(seed + 1, x, y, shift - 1) * 2 +
    hills(seed + 2, x, y, Math.max(0, shift - 2))) >>
  3
