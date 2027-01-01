import { describe, expect, it, vi } from 'vitest'
import { Fingers, listenForHands } from './gestures.ts'

describe('fingers', () => {
  it('drags with one', () => {
    const fingers = new Fingers()
    fingers.put(1, [10, 10])
    expect(fingers.move(1, [14, 7])).toEqual({ dx: 4, dy: -3, times: 1, at: [14, 7] })
  })

  it('zooms by as much as two of them spread, around their middle', () => {
    const fingers = new Fingers()
    fingers.put(1, [100, 100])
    fingers.put(2, [200, 100])
    const one = fingers.move(1, [50, 100])
    const two = fingers.move(2, [250, 100])
    expect((one?.times ?? 0) * (two?.times ?? 0)).toBeCloseTo(2)
    expect((one?.dx ?? 0) + (two?.dx ?? 0)).toBeCloseTo(0)
    expect(two?.at).toEqual([150, 100])
  })

  it('carries on with the finger that’s left, without a jump', () => {
    const fingers = new Fingers()
    fingers.put(1, [0, 0])
    fingers.put(2, [100, 0])
    fingers.lift(1)
    expect(fingers.move(2, [101, 0])).toMatchObject({ dx: 1, dy: 0, times: 1 })
    expect(fingers.move(1, [5, 5])).toBeUndefined()
  })

  it('doesn’t leap when they start together', () => {
    const fingers = new Fingers()
    fingers.put(1, [100, 100])
    fingers.put(2, [100, 100])
    expect(fingers.move(2, [104, 100])?.times).toBe(1)
  })
})

describe('hands on a canvas', () => {
  function canvas() {
    const on = Object.assign(new EventTarget(), {
      getBoundingClientRect: () => ({ left: 10, top: 20 }),
      setPointerCapture: () => {},
    })
    const heard = { press: vi.fn(), twice: vi.fn(), flick: vi.fn(), move: vi.fn(), hold: vi.fn() }
    listenForHands(on as unknown as HTMLElement, heard)
    const say = (type: string, x: number, y: number, when: number, pointerId = 1) => {
      const event = new Event(type)
      Object.defineProperty(event, 'timeStamp', { value: when })
      on.dispatchEvent(Object.assign(event, { clientX: x, clientY: y, pointerId }))
    }
    return { heard, say }
  }

  it('tells a press from a double one', () => {
    const { heard, say } = canvas()
    for (const when of [0, 200, 1000]) {
      say('pointerdown', 50, 50, when)
      say('pointerup', 51, 50, when + 40)
    }
    expect(heard.press.mock.calls).toEqual([[[41, 30]], [[41, 30]]])
    expect(heard.twice).toHaveBeenCalledOnce()
    expect(heard.move).not.toHaveBeenCalled()
  })

  it('flicks only if they let go while moving', () => {
    const { heard, say } = canvas()
    const drag = (from: number, wait: number) => {
      say('pointerdown', 50, 50, from)
      for (let i = 1; i < 6; i++) say('pointermove', 50 + i * 10, 50, from + i * 10)
      say('pointerup', 100, 50, from + 50 + wait)
    }
    drag(0, 300)
    expect(heard.flick).not.toHaveBeenCalled()
    drag(1000, 5)
    expect(heard.flick).toHaveBeenCalledOnce()
    expect(heard.flick.mock.calls[0]?.[0]).toBeGreaterThan(0.5)
    expect(heard.press).not.toHaveBeenCalled()
  })

  it('never takes a pinch for a press', () => {
    const { heard, say } = canvas()
    say('pointerdown', 50, 50, 0, 1)
    say('pointerdown', 90, 50, 5, 2)
    say('pointermove', 92, 50, 20, 2)
    say('pointerup', 92, 50, 30, 2)
    say('pointerup', 50, 50, 40, 1)
    expect(heard.move).toHaveBeenCalledOnce()
    expect(heard.press).not.toHaveBeenCalled()
  })
})
