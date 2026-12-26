/** Which of the five hues a username has. The same sum as Life's, so it matches there. */
export function hueOf(username: string): number {
  let hash = 0x811c9dc5
  for (const letter of username.toLowerCase())
    hash = Math.imul(hash ^ (letter.codePointAt(0) ?? 0), 0x01000193)
  return ((hash ^ (hash >>> 15)) >>> 0) % 5
}
