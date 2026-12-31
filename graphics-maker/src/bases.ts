import { SHAPES } from '../../games/far-afield/src/art/shapes.ts'
import type { Alive } from './alive.ts'

/** Another base with a coat on, so it isn't one of its own. `lioness pattern=rosettes` is a leopard. */
const COATED = ['zebra', 'grevy', 'leopard', 'unicorn']
/** Drawn with a pattern already, so take it off to start with */
const PATTERNED = ['giraffe', 'cheetah']
const NAMES: Record<string, string> = {
  lioness: 'Big cat',
  cheetah: 'Slim cat',
  quad: 'Any four legs',
}

export type Base = Pick<Alive, 'name' | 'group' | 'recipe'>

/** Every bare body to build on */
export const BASES: Base[] = Object.entries(SHAPES)
  .filter(([id]) => !COATED.includes(id))
  .map(([id, { name, group }]) => ({
    name: NAMES[id] ?? name,
    group,
    recipe: PATTERNED.includes(id) ? `${id} pattern=plain` : id,
  }))

export const baseName = (shape: string) => NAMES[shape] ?? SHAPES[shape]?.name ?? ''
