/** How long a name can be */
export const LONGEST_NAME = 24

/** A name as it's kept: one line, with no spaces to spare, and not too long */
export const nameFrom = (text: string) =>
  Array.from(text.replace(/[\p{Cc}\s]+/gu, ' ').trim())
    .slice(0, LONGEST_NAME)
    .join('')
    .trim()
