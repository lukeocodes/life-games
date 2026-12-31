import { describe, expect, it } from 'vitest'
import { drawLiving } from '../art/living'
import { SHAPES } from '../art/shapes'
import { guideTo, landAt, whereIs } from '../play/data'
import { gameData, readSeeds } from '../seeds/read'

const data = gameData(readSeeds())
const guide = guideTo(data)
const plants = [
  ...new Map(
    Object.values(data.places).flatMap((place) => place.plants.map((each) => [each.id, each])),
  ).values(),
]

describe('every plant', () => {
  it('only uses words the drawings know', () => {
    for (const { id, look, colours } of plants) {
      const [shape = '', ...words] = look.split(' ')
      const parts = SHAPES[shape]?.parts ?? []
      for (const each of words) {
        const [word, value = ''] = each.split('=')
        const part = parts.find((part) => part.word === word)
        expect(part, `${id} ${each}`).toBeDefined()
        if (part?.choices)
          expect(
            part.choices.map((choice) => choice.id),
            id,
          ).toContain(value)
        if (part?.range) {
          expect(Number(value), `${id} ${each}`).toBeGreaterThanOrEqual(part.range[0])
          expect(Number(value), `${id} ${each}`).toBeLessThanOrEqual(part.range[1])
        }
      }
      expect(colours.length, id).toBeGreaterThanOrEqual(4)
      for (const colour of colours) expect(colour, id).toMatch(/^#[0-9a-f]{6}$/)
    }
  })

  it('draws the same thing for the same words, and stands on the ground', () => {
    for (const { id, look, colours } of plants)
      for (const season of [undefined, 'spring', 'winter', 'dry'] as const) {
        const draw = () => drawLiving(look, colours, { ...(season ? { season } : {}), seed: 3 })
        const { marks, box, palette } = draw()
        expect(draw(), id).toEqual({ marks, box, palette })
        expect(box.every(Number.isFinite), id).toBe(true)
        expect(JSON.stringify(marks), id).not.toMatch(/NaN|undefined|null/)
        expect(box[1], id).toBeLessThan(-20)
        expect(Math.abs(box[3]), id).toBeLessThan(16)
      }
  })
})

it('gives every map and town plants that grow there', () => {
  for (const id of [...guide.maps.keys(), ...guide.towns.keys()]) {
    const where = whereIs(guide, id)
    if (!where || where.kind === 'sea') continue
    const grown = landAt(guide, where).things.filter(
      ({ kind }) => kind === 'tree' || kind === 'bush',
    )
    expect(
      grown.filter(({ plant }) => !plant),
      id,
    ).toEqual([])
    const kinds = new Set(grown.map(({ plant }) => plant?.id))
    // Hardly any trees grow in Shetland or the Hebrides
    expect(kinds.size, id).toBeGreaterThanOrEqual(where.kind === 'town' ? 3 : 5)
    for (const { plant } of grown) expect(plant?.biomes, id).toContain(where.grows)
  }
})
