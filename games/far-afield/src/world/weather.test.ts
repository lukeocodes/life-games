import { expect, test } from 'vitest'
import { flashAt, gustAt, lyingAt, weatherAt, weatherWords } from './weather.ts'

const LONDON = { at: [-0.1, 51.5] as [number, number], grows: 'broadleaf' }
const HIGHLANDS = { at: [-4.5, 57.3] as [number, number], grows: 'conifer' }
const SAMBURU = { at: [37.5, 1] as [number, number], grows: 'savanna' }
/** Every half hour of a year */
const YEAR = Array.from({ length: 365 * 48 }, (_, i) => ({
  day: 1 + Math.floor(i / 48),
  hour: (i % 48) / 2,
}))

test('every kind of wind blows somewhere in a year, and gales are the rarest', () => {
  for (const place of [LONDON, HIGHLANDS, SAMBURU]) {
    const winds = YEAR.map((moment) => weatherWords(weatherAt(moment, place))[0])
    const share = (wind: string) => winds.filter((each) => each === wind).length / winds.length
    expect(share('Light wind')).toBeGreaterThan(0.3)
    expect(share('Gale')).toBeGreaterThan(0.05)
    expect(share('Strong gale')).toBeGreaterThan(0.005)
    expect(share('Gale') + share('Strong gale')).toBeLessThan(0.25)
  }
})

test('it snows in the Highlands in winter, and never in Kenya or in July', () => {
  const lying = (day: number, place: typeof LONDON) => lyingAt({ day, hour: 12 }, place).deep
  const winter = Array.from({ length: 50 }, (_, i) => lying(i + 1, HIGHLANDS))
  expect(winter.filter((deep) => deep > 0.3).length).toBeGreaterThan(20)
  for (let day = 180; day < 210; day++) expect(lying(day, HIGHLANDS)).toBe(0)
  for (const moment of YEAR) expect(weatherAt(moment, SAMBURU).snow).toBe(0)
})

test('snow settles and melts a little at a time', () => {
  let before = lyingAt({ day: 5, hour: 0 }, HIGHLANDS)
  for (let i = 1; i < 24 * 60; i++) {
    const now = lyingAt({ day: 5 + Math.floor(i / 1440), hour: i / 60 }, HIGHLANDS)
    expect(Math.abs(now.deep - before.deep)).toBeLessThan(0.04)
    expect(Math.abs(now.side - before.side)).toBeLessThan(0.06)
    before = now
  }
})

test('snow sticks to the side the wind comes from', () => {
  const stuck = YEAR.map((moment) => ({ moment, side: lyingAt(moment, HIGHLANDS).side }))
  const most = stuck.reduce((a, b) => (Math.abs(b.side) > Math.abs(a.side) ? b : a))
  expect(Math.abs(most.side)).toBeGreaterThan(0.5)
  expect(Math.sign(weatherAt(most.moment, HIGHLANDS).way[0])).toBe(-Math.sign(most.side))
})

test('a gust is never more than the wind can be, and reaches the near side first', () => {
  const wind = (at: number) => ({ way: [1, 0] as [number, number], strong: 1, at })
  let [after, ahead] = [0, 0]
  for (let at = 0; at < 60_000; at += 50) {
    const here = gustAt(wind(at), 0, 0)
    expect(here).toBeGreaterThanOrEqual(0)
    expect(here).toBeLessThanOrEqual(1)
    // What one tree feels now, a tree further along feels about a second later, not a second before
    after += Math.abs(gustAt(wind(at + 1100), 240, 0) - here)
    ahead += Math.abs(gustAt(wind(at - 1100), 240, 0) - here)
  }
  expect(after).toBeLessThan(ahead / 2)
})

test('lightning comes in storms, and never flashes more than once in a few seconds', () => {
  const storm = { ...weatherAt({ day: 100, hour: 12 }, SAMBURU), storm: 1 }
  let [last, was, many] = [-9999, false, 0]
  for (let at = 0; at < 600_000; at += 20) {
    const bright = flashAt({ ...storm, at }) > 0.1
    if (bright && !was) {
      expect(at - last).toBeGreaterThan(3000)
      last = at
      many++
    }
    was = bright
  }
  expect(many).toBeGreaterThan(5)
  expect(flashAt({ ...storm, storm: 0 })).toBe(0)
})
