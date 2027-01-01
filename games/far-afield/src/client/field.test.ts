import { expect, it } from 'vitest'
import { FURTHEST, sightOf } from '../play/meet'
import { Field } from './field'

it('blows seeds the way their lines point, however long someone plays', () => {
  const lines: [number, number, number, number][] = []
  let from = [0, 0]
  const brush = {
    beginPath() {},
    stroke() {},
    moveTo: (x: number, y: number) => (from = [x, y]),
    quadraticCurveTo: (_a: number, _b: number, x: number, y: number) =>
      lines.push([from[0] ?? 0, from[1] ?? 0, x, y]),
  }
  let now = 0
  // Only what drawing the wind needs
  const field = Object.assign(Object.create(Field.prototype), {
    carried: [0, 0, 0],
    where: { at: [0, 51] },
    weather: () => ({ way: [Math.cos(now / 400_000), Math.sin(now / 400_000)], strong: 0.4 }),
  })
  Object.defineProperty(field, 'calm', { value: false })
  const view = { x: 0, y: 0, wide: 4000, tall: 4000 }
  const draw = () => {
    lines.length = 0
    field.drawWind(brush, view, now)
    return [...lines]
  }
  // An hour in, then half a second more
  now = 3_600_000
  draw()
  const before = draw()
  for (let i = 0; i < 30; i++) {
    now += 1000 / 60
    draw()
  }
  const after = draw()
  let went = [0, 0]
  let pointed = [0, 0]
  for (const [i, [ax, ay, bx, by]] of before.entries()) {
    const [, , x = 0, y = 0] = after[i] ?? []
    // Leave out any that went round to the other side
    if (Math.hypot(x - bx, y - by) > 200) continue
    went = [(went[0] ?? 0) + x - bx, (went[1] ?? 0) + y - by]
    pointed = [(pointed[0] ?? 0) + bx - ax, (pointed[1] ?? 0) + by - ay]
  }
  const angle = ([x = 0, y = 0]: number[]) => Math.atan2(y, x)
  expect(Math.hypot(...went)).toBeGreaterThan(100)
  expect(Math.cos(angle(went) - angle(pointed))).toBeGreaterThan(0.98)
})

it('shows a big animal from further off than a small one', async () => {
  const shownAt = async (cm: number) => {
    const spot = { i: 1, kind: 'open', x: 0, y: 0 }
    const sign = { spot }
    const asked: number[] = []
    const field = Object.assign(Object.create(Field.prototype), {
      signs: new Map([[1, sign]]),
      groups: [],
      told: new Map(),
      until: 1,
      land: { size: 64, solid: new Uint8Array(64 * 64), things: [] },
      where: { kind: 'map', id: 'x' },
      noticedAt: Infinity,
      animal: () => ({ id: 'a', name: 'A', look: 'lion', colours: [], cm, herd: 1, shy: 0 }),
      frighten() {},
      smell() {},
      context: {
        now: () => 0,
        log: { add() {} },
        me: { best: { a: 1 }, met: [] },
        act: async (_: string, { x }: { x: number }) => {
          asked.push(x)
          return { spot: 1, animal: 'a', seed: 1, note: {}, near: [] }
        },
      },
    })
    for (let x = 600; x > 0; x -= 5) {
      field.step(0.03, { x, y: 0 }, 160)
      await Promise.resolve()
      await Promise.resolve()
      await Promise.resolve()
      if (!field.groups.length) continue
      // It only had to ask once, however long they took to get near
      expect(asked).toEqual([FURTHEST])
      return x
    }
    return 0
  }
  const [mouse, fox, giraffe] = [await shownAt(9), await shownAt(70), await shownAt(480)]
  expect(mouse).toBeGreaterThan(90)
  expect(mouse).toBeLessThan(fox)
  expect(fox).toBeLessThan(giraffe)
  expect(giraffe).toBeLessThanOrEqual(sightOf(480, 'open'))
  expect(giraffe).toBeGreaterThan(280)
})
