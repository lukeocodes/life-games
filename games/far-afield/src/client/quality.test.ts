import { expect, it } from 'vitest'
import { guess, level, levelOf, MOST, Pace, turnDown, turnedTo } from './quality'
import { change } from './settings'

it('starts phones lower than computers, and old ones lower still', () => {
  // Safari on an iPhone says little
  expect(guess({ touch: true, cores: 4 })).toBe(3)
  expect(guess({ touch: true, cores: 8, memory: 8 })).toBe(3)
  expect(guess({ touch: true, cores: 8, memory: 2 })).toBe(2)
  expect(guess({ touch: false, cores: 8 })).toBe(4)
  expect(guess({ touch: false, cores: 4, memory: 8 })).toBe(3)
  expect(guess({ touch: false, cores: 2, memory: 4 })).toBe(2)
  expect(guess({ touch: false })).toBe(4)
})

it('each level does at least as much as the one below', () => {
  for (let n = 2; n <= MOST; n++) {
    const [less, more] = [levelOf(n - 1), levelOf(n)]
    for (const name of ['dots', 'busy', 'quiet', 'cuts', 'falling', 'lush'] as const)
      expect(more[name], `${more.name} ${name}`).toBeGreaterThanOrEqual(less[name])
    expect(more.shadows).toBeLessThan(less.shadows)
  }
})

/** Whether it's struggling at any point in some seconds of pictures this far apart */
const watch = (seconds: number, wanted: number, gapOf: (i: number) => number) => {
  const pace = new Pace()
  let struggled = false
  for (let i = 0, spent = 0; spent < seconds * 1000; i++) {
    const gap = gapOf(i)
    spent += gap
    struggled = pace.isStruggling(gap, wanted) || struggled
  }
  return struggled
}

it('notices when pictures keep coming late, and lets a few go', () => {
  expect(watch(30, 60, () => 1000 / 60)).toBe(false)
  // A screen that can only show 45 of them evenly
  expect(watch(30, 60, () => 1000 / 45)).toBe(false)
  expect(watch(30, 60, (i) => (i % 10 ? 1000 / 60 : 70))).toBe(false)
  expect(watch(30, 30, () => 1000 / 30)).toBe(false)
  expect(watch(30, 60, () => 1000 / 30)).toBe(true)
  // Not in the first few seconds, and not because they went away
  expect(watch(5, 60, () => 1000 / 30)).toBe(false)
  expect(watch(30, 60, () => 2000)).toBe(false)
})

it('turns itself down, but never what someone chose', () => {
  change({ quality: 5 })
  expect([turnDown(), level()]).toEqual([false, 5])
  change({ quality: 1 })
  expect([turnDown(), level()]).toEqual([false, 1])
})

/** Stands still, then walks, on a screen with this many frames a second. Each drawing takes `slow` */
const play = (frames: number, slow: number) => {
  const pace = new Pace()
  let [now, drawn, struggled] = [0, 0, false]
  const walk = (seconds: number, wanted: number) => {
    for (const end = now + seconds * 1000; now < end; ) {
      pace.frame(now)
      const gap = now - drawn
      let busy = 0
      if (gap >= 1000 / wanted - 4) {
        drawn = now
        pace.draws()
        busy = slow
        if (wanted === 60) struggled = pace.isStruggling(gap, wanted) || struggled
      }
      const frame = 1000 / frames
      now += Math.max(1, Math.ceil(busy / frame)) * frame
    }
  }
  walk(3, 20)
  walk(20, 60)
  return struggled
}

it('knows a screen in Low Power Mode from a game that’s too slow', () => {
  expect(play(60, 8)).toBe(false)
  expect(play(120, 8)).toBe(false)
  expect(play(30, 8)).toBe(false)
  // Too slow for the screen, whichever it is
  expect(play(60, 30)).toBe(true)
  expect(play(30, 50)).toBe(true)
})

it('goes back up after a day', () => {
  const now = 1_800_000_000_000
  expect(turnedTo(`2@${now - 60_000}`, now)).toBe(2)
  expect(turnedTo(`2@${now - 25 * 60 * 60 * 1000}`, now)).toBe(MOST)
  // From before it kept the time, when Low Power Mode alone could turn it down for good
  expect(turnedTo('2', now)).toBe(MOST)
  expect(turnedTo(null, now)).toBe(MOST)
})
