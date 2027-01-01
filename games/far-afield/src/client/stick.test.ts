import { describe, expect, it } from 'vitest'
import { pushOf } from './stick.ts'

describe('the joystick', () => {
  it('does nothing until it’s really dragged', () => {
    expect(pushOf(0, 0)).toBeUndefined()
    expect(pushOf(5, -5)).toBeUndefined()
  })

  it('asks for the same however far it’s pushed', () => {
    for (const far of [12, 50, 400]) expect(pushOf(far, 0)).toEqual({ x: 1, y: 0 })
  })

  it('goes any way, not only along the lines of the keys', () => {
    const push = pushOf(30, -40)
    expect(push?.x).toBeCloseTo(0.6)
    expect(push?.y).toBeCloseTo(-0.8)
  })
})
