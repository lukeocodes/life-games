import { describe, expect, it } from 'vitest'
import { pushOf, RUNNING } from './stick.ts'

describe('the joystick', () => {
  it('does nothing until it’s really dragged', () => {
    expect(pushOf(0, 0)).toBeUndefined()
    expect(pushOf(5, -5)).toBeUndefined()
  })

  it('creeps, walks, then runs, the further it’s pushed', () => {
    const [creep, walk, run] = [pushOf(12, 0), pushOf(50, 0), pushOf(RUNNING + 1, 0)]
    expect(creep?.share).toBeLessThan(0.5)
    expect(walk).toMatchObject({ share: 1, run: false })
    expect(run).toMatchObject({ share: 1, run: true })
  })

  it('goes any way, not only along the lines of the keys', () => {
    const push = pushOf(30, -40)
    expect(push?.x).toBeCloseTo(0.6)
    expect(push?.y).toBeCloseTo(-0.8)
  })
})
