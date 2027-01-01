import { describe, expect, it } from 'vitest'
import { looksFrom, piecesIn, startersIn } from '../play/clothes.ts'
import { guideTo, landAt, type Where, whereIs } from '../play/data.ts'
import { gameData, readSeeds } from '../seeds/read.ts'
import { clearing, MAP } from './backdrop.ts'
import { surprise } from './maker.ts'

describe('making a character', () => {
  it('only surprises people with what anyone can have', () => {
    const starters = startersIn(gameData(readSeeds()).world.kit)
    expect(starters).toHaveLength(4)
    const pieces = starters.flatMap(({ wear }) => piecesIn(wear))
    const glasses = piecesIn({ glasses: 'glasses' })
    for (let i = 0; i < 200; i++) {
      const looks = surprise(starters)
      const kept = looksFrom(looks, [...pieces, ...glasses])
      for (const [part, id] of Object.entries(looks))
        expect(kept[part]?.split(' ').sort()).toEqual(id.split(' ').sort())
    }
  })

  it('stands them somewhere dry, with nothing in front of them', () => {
    const guide = guideTo(gameData(readSeeds()))
    const land = landAt(guide, whereIs(guide, MAP) as Where)
    const { x, y } = clearing(land)
    const over = land.things.filter(
      (each) => Math.abs(each.x - x) < 40 && each.y > y && each.y < y + 60,
    )
    expect(over).toEqual([])
  })
})
