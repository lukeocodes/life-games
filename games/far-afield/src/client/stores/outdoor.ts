import type { KitSeed } from '../../seeds/types.ts'
import { forSale, openStore, type Shop } from './pieces.ts'
import { shelf, till } from './shelves.ts'

const SHELVES: [string, string[]][] = [
  ['Get closer', ['quiet-boots', 'camouflage', 'hide']],
  ['Stay dry', ['rain-jacket', 'rainy-day', 'waders']],
  ['Look and get about', ['binoculars', 'red-torch', 'bicycle']],
  ['Go fishing', ['first-rod', 'strong-rod', 'lures']],
]

export function openOutdoor(shop: Shop, chosen?: string) {
  const { kit } = shop.context.me
  const items = forSale(shop, 'outdoor')
  const item = items.find(({ id }) => id === chosen) ?? items.find(({ id }) => !kit.includes(id))
  const shown = item ?? items[0]
  const known = new Set(SHELVES.flatMap(([, ids]) => ids))
  const shelves: [string, KitSeed[]][] = [
    ...SHELVES.map(([name, ids]): [string, KitSeed[]] => [
      name,
      items.filter(({ id }) => ids.includes(id)),
    ]),
    ['And the rest', items.filter(({ id }) => !known.has(id))],
  ]
  openStore(
    shop,
    {
      id: 'outdoor',
      name: 'Outdoor shop',
      line: 'For getting close, staying dry, getting about and going fishing.',
      till: shown && till(shop, shown, () => openOutdoor(shop, shown.id)),
    },
    shelves
      .filter(([, on]) => on.length)
      .map(([name, on]) => shelf(shop, name, on, shown, (id) => openOutdoor(shop, id))),
  )
}
