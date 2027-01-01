import { expect, it } from 'vitest'
import { gameData, readSeeds } from '../seeds/read'
import { createNature, type Hooked } from './nature'

const nature = createNature(gameData(readSeeds()))
const { where } = nature.placeOf('GB-ENG-07')
const START = Date.UTC(2026, 5, 1, 12)
const line = (spot: number, n: number): Hooked => ({
  spot,
  at: START + n * 1000,
  waited: 0,
  cast: n,
  rod: 6,
  patient: true,
})
const [spot = -1] = await nature.rising('you', where, START)

it('takes longer over rarer fish, and lets more of them go', async () => {
  const waits = new Map<string, number[]>()
  const casts = new Map<string, number>()
  for (let n = 0; n < 300; n++) {
    const bite = await nature.biting('you', where, line(spot, n))
    if (!bite) throw new Error('Nothing lives there')
    const { rarity } = bite.animal
    casts.set(rarity, (casts.get(rarity) ?? 0) + 1)
    if (bite.hooked) waits.set(rarity, [...(waits.get(rarity) ?? []), bite.wait])
  }
  const mean = (rarity: string) => {
    const all = waits.get(rarity) ?? []
    return all.reduce((sum, each) => sum + each, 0) / all.length
  }
  expect(mean('Uncommon')).toBeGreaterThan(mean('Common'))
  const share = (waits.get('Common')?.length ?? 0) / (casts.get('Common') ?? 1)
  expect(share).toBeGreaterThan(0.6)
  expect(share).toBeLessThan(0.8)
})

it('only believes in a fish that was hooked, where there were fish, after the wait', async () => {
  const held: [number, number] = [0, 0]
  let hooked = 0
  for (let n = 0; n < 20; n++) {
    const note = line(spot, n)
    const bite = await nature.biting('you', where, note)
    const after = (ms: number) =>
      nature.landed('you', where, { ...note, held }, note.at + ms).then(Boolean)
    expect(await after(60_000)).toBe(bite?.hooked)
    expect(await after(1000)).toBe(false)
    if (bite?.hooked) hooked++
  }
  expect(hooked).toBeGreaterThan(5)
  const rising = await nature.rising('you', where, START)
  const quiet = nature
    .placeOf(where.id)
    .spots.find(({ kind, i }) => kind === 'river' && !rising.has(i))
  expect(await nature.biting('you', where, line(quiet?.i ?? -1, 0))).toBeUndefined()
  // Fish from before they took patience still count
  const { patient, ...old } = line(quiet?.i ?? -1, 0)
  expect(patient).toBe(true)
  expect(await nature.landed('you', where, { ...old, held }, old.at + 5000)).toBeTruthy()
})
