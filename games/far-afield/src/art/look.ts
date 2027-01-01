/**
 * How an animal looks, as written in the seeds: a shape, then what's different about it.
 * `weasel long=1.2 tip` is a weasel with a long body and a dark end to its tail.
 */
export type Look = {
  shape: string
  /** A number after a word, such as how long the bill is */
  size: (word: string, otherwise: number) => number
  /** The kind after a word, such as `horns=lyre` */
  kind: (word: string) => string
  has: (word: string) => boolean
}

export function readLook(text: string): Look {
  const [shape = '', ...words] = text.split(' ')
  const all = new Map(
    words.map((word) => {
      const [name = '', kind = ''] = word.split('=')
      return [name, kind] as const
    }),
  )
  return {
    shape,
    size: (word, otherwise) => Number(all.get(word) || otherwise),
    kind: (word) => all.get(word) ?? '',
    has: (word) => all.has(word),
  }
}
