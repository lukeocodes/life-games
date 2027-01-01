import { CHOICES, isMany } from '../art/person.ts'
import { DYES } from '../art/things.ts'
import type { KitSeed } from '../seeds/types.ts'
import type { Looks, Save } from './save.ts'

/**
 * Clothes are things to own. People choose their body when they start, and never again, but they
 * can change into any clothes they have. An outfit is one thing to buy, with several pieces that
 * can each be worn with anything else.
 */

/** Everywhere clothes go */
export const WORN = ['hat', 'glasses', 'top', 'coat', 'legs', 'feet', 'bag']
/** These only come in one colour */
export const UNDYED = [
  'quiet-boots',
  'waders',
  'camouflage-jacket',
  'spotted-jacket',
  'patchwork-jacket',
  'crown',
]

export type Piece = {
  part: string
  /** What it is, and its colour if it comes in several */
  looks: Looks
  name: string
}
type Items = Map<string, KitSeed>

const optionOf = (part: string, id = '') => CHOICES[part]?.options.find((each) => each.id === id)

/** What's worn on each part of the body, in the order of `WORN`. */
export function piecesIn(looks: Looks, name = ''): Piece[] {
  const pieces = WORN.flatMap((part): Piece[] => {
    const option = optionOf(part, looks[part])
    if (!option || option.id === 'none') return []
    const dye = DYES[part]
    const shade = UNDYED.includes(option.id) || !dye ? undefined : optionOf(dye, looks[dye])
    const words = part === 'top' ? 'top' : shade ? option.name.toLowerCase() : option.name
    return [
      {
        part,
        looks: { [part]: option.id, ...(dye && shade ? { [dye]: shade.id } : {}) },
        name: shade ? `${shade.name} ${words}` : words,
      },
    ]
  })
  // Something bought by itself goes by its name in the shop
  return name && pieces.length === 1 ? pieces.map((piece) => ({ ...piece, name })) : pieces
}

/** Whether they have this on */
export const isOn = (piece: Piece, looks: Looks) =>
  Object.entries(piece.looks).every(([part, id]) => looks[part] === id)

/** All the clothes they have, each piece once. */
export function piecesOf({ kit, clothes }: Pick<Save, 'kit' | 'clothes'>, items: Items): Piece[] {
  const all = [
    ...kit.flatMap((id) => {
      const item = items.get(id)
      return item?.kind === 'wear' ? piecesIn(item.wear, item.name) : []
    }),
    ...piecesIn(clothes),
  ]
  return [...new Map(all.toReversed().map((each) => [keyOf(each), each])).values()].sort(
    (a, b) => WORN.indexOf(a.part) - WORN.indexOf(b.part),
  )
}
const keyOf = ({ looks }: Piece) => Object.entries(looks).join()
/** Whether they have every piece of something already, whichever way they came by it */
export const hasAll = (pieces: Piece[], item: KitSeed) => {
  const own = new Set(pieces.map(keyOf))
  return piecesIn(item.wear).every((each) => own.has(keyOf(each)))
}

/** How many pieces are theirs to keep. What could still go back to the shop doesn't count. */
export const countClothes = (
  { kit, clothes, receipt }: Pick<Save, 'kit' | 'clothes' | 'receipt'>,
  items: Items,
) => piecesOf({ kit: kit.filter((id) => !receipt.includes(id)), clothes }, items).length

/** The outfits that someone can start in */
export const startersIn = (items: Iterable<KitSeed>) =>
  [...items].filter(({ shop }) => shop === 'start')

/**
 * Only choices that exist, and clothes that they have. It's the first of each for anything
 * missing, apart from clothes that people can do without.
 */
export function looksFrom(value: unknown, pieces: Piece[]): Looks {
  const asked = Object.fromEntries(
    Object.entries(value && typeof value === 'object' ? value : {}).map(([part, id]) => [
      part,
      String(id),
    ]),
  )
  const looks = Object.fromEntries(
    Object.entries(CHOICES).map(([part, { options }]) => {
      const chosen = (asked[part] ?? '').split(' ')
      const some = options.filter(({ id }) => chosen.includes(id)).map(({ id }) => id)
      return [part, isMany(part) ? some.join(' ') : (some[0] ?? options[0]?.id ?? '')]
    }),
  )
  for (const part of WORN) {
    const own = pieces.filter((each) => each.part === part)
    const needed = !optionOf(part, 'none')
    const on = own.find((each) => isOn(each, asked)) ?? (needed ? own[0] : undefined)
    Object.assign(looks, on?.looks ?? (needed ? {} : { [part]: 'none' }))
  }
  return looks
}

/** Change their clothes, and nothing else about them. */
export function dressed(looks: Looks, value: unknown, pieces: Piece[]): Looks {
  const asked = (value && typeof value === 'object' ? value : {}) as Looks
  const body = Object.entries(looks).filter(([part]) => CHOICES[part]?.group !== 'Clothes')
  return looksFrom({ ...looks, ...asked, ...Object.fromEntries(body) }, pieces)
}

/** What someone had on before clothes were things to own, which is theirs to keep. */
export function clothesBefore(looks: Looks): Looks {
  const clothes = Object.fromEntries(
    Object.entries(looks).filter(([part]) => CHOICES[part]?.group === 'Clothes'),
  )
  // These two came from a shop, so they're in their kit. They'd have had other shoes as well
  if (clothes.coat === 'camouflage-jacket') clothes.coat = 'none'
  if (clothes.feet === 'quiet-boots') clothes.feet = 'walking-boots'
  return clothes
}
