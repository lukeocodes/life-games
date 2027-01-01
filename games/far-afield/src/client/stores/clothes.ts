import { piecesIn } from '../../play/clothes.ts'
import type { KitSeed } from '../../seeds/types.ts'
import { forSale, openStore, pills, type Shop, soft } from './pieces.ts'
import { shelf, till } from './shelves.ts'

const RAILS = {
  outfits: 'Outfits',
  hat: 'Hats',
  top: 'Tops',
  coat: 'Coats',
  legs: 'Bottoms',
  feet: 'Shoes',
  bag: 'Bags',
  glasses: 'Glasses',
}
type Rail = keyof typeof RAILS

const railOf = ({ wear }: KitSeed): Rail => {
  const [piece, ...others] = piecesIn(wear)
  return others.length || !piece ? 'outfits' : (piece.part as Rail)
}

export function openClothes(shop: Shop, rail: Rail = 'outfits', chosen?: string) {
  const items = forSale(shop, 'clothes').filter((each) => railOf(each) === rail)
  const shown = items.find(({ id }) => id === chosen) ?? items[0]
  openStore(
    shop,
    {
      id: 'clothes',
      name: 'Clothes shop',
      line: 'You won’t get any closer to a deer, but you’ll look good trying.',
      till: shown && till(shop, shown, () => openClothes(shop, rail, shown.id)),
    },
    [
      pills('Show', RAILS, rail, (id) => openClothes(shop, id)),
      shelf(shop, RAILS[rail], items, shown, (id) => openClothes(shop, rail, id)),
      soft('Some clothes aren’t for sale. Your achievements say how to get them.'),
    ],
  )
}
