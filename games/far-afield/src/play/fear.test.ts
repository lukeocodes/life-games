import { expect, it } from 'vitest'
import { type Approach, fearAfter } from './fear'

const plain: Approach = {
  shy: 1,
  cm: 175,
  singing: false,
  away: 0,
  speed: 0,
  downwind: 0,
  strong: 0.3,
  hidden: 0,
  boots: false,
  camouflage: false,
  hide: false,
}
/** Go straight at an animal from 220 away, and say how near they get before it runs. */
function nearest(how: Partial<Approach>, speed = 160) {
  let fear = 0
  for (let away = 220; away > 0; away -= speed / 60) {
    fear = fearAfter(fear, 1 / 60, { ...plain, ...how, away, speed })
    if (fear >= 1) return away
  }
  return 0
}
/** Stand some way off, and say how many seconds it stays, up to a minute. */
function stays(away: number, how: Partial<Approach> = {}) {
  let fear = 0
  for (let t = 0; t < 60; t += 1 / 60) {
    fear = fearAfter(fear, 1 / 60, { ...plain, ...how, away })
    if (fear >= 1) return t
  }
  return 60
}

it('lets nobody walk right up to an ordinary animal, or cycle anywhere near it', () => {
  expect(nearest({})).toBeGreaterThan(35)
  expect(nearest({}, 320)).toBeGreaterThan(100)
  expect(nearest({ shy: 1.3 })).toBeGreaterThan(nearest({}))
  // Town animals are used to people
  expect(nearest({ shy: 0.2 })).toBe(0)
})

it('lets people closer into the wind, and in the right clothes', () => {
  expect(nearest({ downwind: 1 })).toBeGreaterThan(nearest({}))
  expect(nearest({ downwind: -1 })).toBeLessThan(nearest({}))
  expect(nearest({ downwind: -1, boots: true, camouflage: true })).toBe(0)
})

it('lets people closer to small animals than to big ones', () => {
  const [mouse, fox, deer, giraffe] = [9, 70, 175, 480].map((cm) => nearest({ cm })) as [
    number,
    number,
    number,
    number,
  ]
  expect(mouse).toBeLessThan(fox)
  expect(fox).toBeLessThan(deer)
  expect(deer).toBeLessThan(giraffe)
  // And never so far that a big one can't fill a photo
  expect(giraffe).toBeLessThan(75)
})

it('leaves time for a photo from a sensible distance', () => {
  expect(stays(120)).toBe(60)
  expect(stays(90)).toBeGreaterThan(5)
  expect(stays(60)).toBeLessThan(10)
  expect(stays(60, { hide: true })).toBe(60)
})
