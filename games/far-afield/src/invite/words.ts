import { aNamed, many, plain } from '../play/words.ts'
import type { AnimalSeed } from '../seeds/types.ts'

/**
 * A link that says what someone caught a photo of, and invites whoever opens it to play. All there
 * is to know is in the address, `/caught/lion/group`, so nothing about a player is ever sent.
 */

export type Invite = {
  /** The animal's id */
  id: string
  /** How many of them were in the photo */
  how: 'one' | 'pair' | 'group'
}

export const INVITES = '/caught/'

/** How to say it, from how many were in the photo */
export const howMany = (n: number): Invite['how'] => (n > 2 ? 'group' : n === 2 ? 'pair' : 'one')

export const pathOf = ({ id, how }: Invite) => `${INVITES}${id}${how === 'one' ? '' : `/${how}`}`

/** What an address asks for: an animal, or the picture of it that goes with the link */
export function inviteAt(path: string): (Invite & { picture: boolean }) | undefined {
  const [, id, how = 'one', picture] =
    /^\/caught\/([a-z0-9-]+)(?:\/(pair|group))?(\.png)?$/.exec(path) ?? []
  return id ? { id, how: how as Invite['how'], picture: Boolean(picture) } : undefined
}

/** What to call three or more of them, by the end of their name. The first that fits is used. */
const TOGETHER: [RegExp, string][] = [
  [/\blion$/, 'pride'],
  [/(wild dog|jackal|wolf)$/, 'pack'],
  [/hyena$/, 'clan'],
  [/(boar|warthog|hog|bushpig)$/, 'sounder'],
  [/(dolphin|orca|whale|porpoise|hippopotamus)$/, 'pod'],
  [/(baboon|monkey|colobus)$/, 'troop'],
  [/mongoose$/, 'band'],
  [/rhinoceros$/, 'crash'],
  [/(rabbit|mole-rat|hyrax|\bbat|pipistrelle|seal)$/, 'colony'],
  [/(elephant|giraffe|zebra|buffalo|cattle|pony|horse|goat|deer|gazelle|wildebeest)$/, 'herd'],
  [/(impala|kudu|eland|dik-dik|gerenuk|oryx|topi|hartebeest|hirola|buck|klipspringer)$/, 'herd'],
  [/sheep$/, 'flock'],
  [/ goose$/, 'gaggle'],
  [/common starling$/, 'murmuration'],
  [/(puffin|guillemot|razorbill|auk|gannet|kittiwake|cormorant|shag)$/, 'colony'],
  [/bee$/, 'swarm'],
  [/\bant$/, 'colony'],
  [/(marbled white|burnet)$/, 'cloud'],
  [/jellyfish$/, 'bloom'],
]
/** What to call them if nothing above does */
const KINDS: Record<string, string> = { Bird: 'flock', Fish: 'shoal' }

/** Names that only work for several of them */
const ALONE: Record<string, string> = {
  'Domestic cattle': 'Domestic cow',
  'Highland cattle': 'Highland cow',
}

/** `a red fox`, `a pair of mute swans`, `a pride of lions` */
export function caughtWords(
  { name, group }: Pick<AnimalSeed, 'name' | 'group'>,
  how: Invite['how'],
) {
  // `African elephant (savanna)` is only for telling it from another in the guidebook
  const short = name.replace(/ \(.*\)$/, '')
  if (how === 'one') return aNamed(ALONE[short] ?? short)
  const noun =
    how === 'pair'
      ? 'pair'
      : (TOGETHER.find(([ends]) => ends.test(short.toLowerCase()))?.[1] ?? KINDS[group] ?? 'group')
  return `a ${noun} of ${many(plain(short))}`
}
