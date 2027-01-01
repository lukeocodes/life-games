import { describe, expect, it } from 'vitest'
import type { Looks } from '../play/save.ts'
import { TURNS } from './bike.ts'
import type { Mark } from './pen.ts'
import { CHOICES, FACINGS, type Facing, type Pose, person } from './person.ts'

type Flat = { colour: string; d: string }
/** Every shape in the order it's drawn, whatever it's inside */
const flat = (marks: Mark[]): Flat[] =>
  marks.flatMap((mark): Flat[] => {
    if ('body' in mark)
      return [
        { colour: mark.shade, d: mark.body.join('') },
        { colour: mark.fill, d: mark.body.join('') },
        ...flat([...(mark.inner ?? []), ...(mark.over ?? [])]),
      ]
    if ('clip' in mark) return [{ colour: '#000', d: mark.clip.join('') }, ...flat(mark.marks)]
    if ('move' in mark) return flat(mark.marks)
    if ('text' in mark) return []
    return [{ colour: 'fill' in mark ? mark.fill : mark.stroke, d: mark.d }]
  })
const drawn = (looks: Looks, pose: Pose) => flat(person(looks, pose).marks)

const DOT = /^M(\S+) (\S+)a(\S+) (\S+) 0 1 0 \S+ 0a\S+ \S+ 0 1 0 \S+ 0z$/
const dots = (looks: Looks, pose: Pose) =>
  drawn(looks, pose).flatMap(({ colour, d }, order) => {
    const [x, y, r] = (DOT.exec(d) ?? []).slice(1).map(Number)
    if (x === undefined || y === undefined || r === undefined) return []
    return [{ colour, x: x + r, y, r, order }]
  })
const hands = (looks: Looks, pose: Pose) =>
  dots(looks, pose).filter(({ colour, r }) => colour.startsWith('skin') && r === 4.8)

const PLAIN: Looks = { hat: 'none', bag: 'none' }
const POSES: Pose[] = [
  {},
  { step: 1 },
  { arms: 'hold' },
  { arms: 'camera' },
  { cold: true },
  { ride: 0 },
  { ride: 3 },
]

describe('people', () => {
  // One test for each part, as all of them together take longer than a slow computer allows
  it.each(Object.entries(CHOICES))(
    'can be drawn in every %s, from every side',
    (part, { options }) => {
      // Another colour's the same shape, so one pose will do for those
      const wrong: string[] = []
      for (const { id, colour } of options)
        for (const aid of ['', 'wheelchair'])
          for (const facing of FACINGS)
            for (const pose of colour ? [{}] : POSES) {
              const { marks, palette } = person({ aid, [part]: id }, { ...pose, facing })
              for (const { colour, d } of flat(marks))
                if (
                  !(colour.startsWith('#') || palette[colour]) ||
                  /NaN|undefined|Infinity/.test(d)
                )
                  wrong.push(`${part}=${id} ${aid} ${facing}: ${colour} ${d}`)
            }
      expect(wrong).toEqual([])
    },
  )

  it('look the same from the left as from the right', () => {
    const mirrored: [Facing, Facing][] = [
      ['S', 'S'],
      ['N', 'N'],
      ['SE', 'SW'],
      ['E', 'W'],
      ['NE', 'NW'],
    ]
    const places = (looks: Looks, facing: Facing, way: number) =>
      dots(looks, { facing })
        .map(({ colour, x, y }) => `${colour} ${(x * way + 0).toFixed(1)} ${y.toFixed(1)}`)
        .map((place) => place.replace(' -0.0 ', ' 0.0 '))
        .sort()
    // A bun has a shadow on one side
    const hairs = (CHOICES.hair?.options ?? []).map(({ id }) => id).filter((id) => id !== 'bun')
    for (const hair of hairs)
      for (const [one, other] of mirrored)
        expect(places({ ...PLAIN, hair }, one, 1), `${hair} ${one}`).toEqual(
          places({ ...PLAIN, hair }, other, -1),
        )
  })

  it('keep their hands level in a wheelchair, and below their face', () => {
    for (const facing of FACINGS) {
      const [one, two] = hands({ ...PLAIN, aid: 'wheelchair' }, { facing })
      expect(one && two && Math.abs(one.y - two.y), facing).toBeLessThan(5)
    }
    // Both arms sink into the seat with the rest of them
    for (const facing of FACINGS) {
      const { marks } = person({ ...PLAIN, aid: 'wheelchair' }, { facing })
      const sunk = marks.flatMap((mark) => ('move' in mark ? flat(mark.marks) : []))
      expect(
        sunk.filter(({ colour, d }) => colour.startsWith('skin') && DOT.exec(d)?.[3] === '4.8'),
        facing,
      ).toHaveLength(2)
    }
  })

  it('keep a hand in front of a satchel', () => {
    for (const facing of FACINGS) {
      const looks = { ...PLAIN, bag: 'satchel' }
      const last = drawn(looks, { facing }).findLastIndex(({ colour }) => colour === 'bag')
      const beside = hands(looks, { facing })
      expect(beside.at(-1)?.order, facing).toBeGreaterThan(last)
    }
  })

  it('never have a braid across their face', () => {
    for (const facing of ['S', 'SE', 'SW', 'E', 'W'] as const) {
      const shapes = drawn({ ...PLAIN, hair: 'braids' }, { facing })
      const eyes = dots({ ...PLAIN, hair: 'braids' }, { facing }).filter(
        ({ colour }) => colour === '#241c1a',
      )
      const last = Math.max(...eyes.map(({ order }) => order))
      for (const { d } of shapes.slice(last).filter(({ colour }) => colour === 'hair')) {
        const [x = 0, y = 0] = d.slice(1).split(' ').map(Number.parseFloat)
        if (y < -90 || y > -80) continue
        for (const eye of eyes) expect(Math.abs(eye.x - x), facing).toBeGreaterThan(4)
      }
    }
  })

  it('hold on to a bicycle, or to what pulls a wheelchair, whichever way they go', () => {
    for (const aid of ['', 'wheelchair'])
      for (const facing of FACINGS)
        for (let ride = 0; ride <= TURNS; ride++) {
          const all = hands({ ...PLAIN, aid }, { facing, ride })
          expect(all, `${aid} ${facing}`).toHaveLength(2)
          const [one, two] = all
          expect(one && two && Math.abs(one.y - two.y), `${aid} ${facing}`).toBeLessThan(6)
        }
  })

  it('have two wheels on a bicycle, and one more on a wheelchair', () => {
    const wheels = (aid: string, ride?: number) =>
      drawn({ ...PLAIN, aid }, { facing: 'E', ...(ride === undefined ? {} : { ride }) }).filter(
        ({ colour, d }) => colour === '#2f2d35' && (/a18 18/.test(d) || /^M(.*C){12}/.test(d)),
      ).length
    expect(wheels('')).toBe(0)
    expect(wheels('', 1)).toBe(2)
    expect(wheels('wheelchair')).toBe(2)
    expect(wheels('wheelchair', 1)).toBe(3)
  })

  it('put a walking stick away when both hands are busy', () => {
    const wood = (pose: Pose) =>
      drawn({ ...PLAIN, aid: 'walking-stick' }, pose).some(({ colour }) => colour === '#7d5533')
    expect(wood({})).toBe(true)
    expect(wood({ arms: 'hold' })).toBe(false)
    expect(wood({ arms: 'camera' })).toBe(false)
    expect(wood({ ride: 1 })).toBe(false)
  })
})
