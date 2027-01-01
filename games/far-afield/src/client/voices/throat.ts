import { laidOut, pitchAt, pitchesOf, type Score } from './perform.ts'

/**
 * A voice made the way an animal makes one: puffs of air from the vocal folds, sent down a tube the
 * length of its throat and out of a mouth that opens and shuts. The tube is Kelly and Lochbaum's
 * (1962) and the puffs are like Klatt's (1990). It's for voices too rough for an instrument.
 */
export type Throat = {
  /** From the vocal folds to the lips, in centimetres */
  long: number
  /** How much air leaks past the folds */
  breath: number
  /** How irregular the puffs get at full effort, from 0 to 1 */
  rough: number
  /** How much weaker every other puff is at full effort, which sounds an octave lower */
  double: number
  /** How much of the roughness there is, from the start of each syllable to its end */
  tear: number[]
  /** How hard it's pushed. Above about 0.5, the loudest parts start to distort */
  push: number
  /** How dull the voice is, from 0 to 1 */
  dull: number
  /** How far the mouth opens through each syllable, from 0 to 1. The last is for all the rest */
  mouths: number[][]
}

export const THROAT_RATE = 24_000
const RATE = THROAT_RATE
const SPEED = 35_000
const between = (points: number[], part: number) => {
  const along = part * (points.length - 1)
  const i = Math.min(Math.floor(along), points.length - 2)
  const from = points[i] as number
  return from + (along - i) * ((points[i + 1] as number) - from)
}

/** It's a lot of sums, so it stops for breath now and then, and a phone can draw in between. */
export function* voice(
  score: Score,
  throat: Throat,
  chance: () => number = Math.random,
): Generator<undefined, Float32Array<ArrayBuffer>> {
  const { mouths, tear } = throat
  const sung = laidOut(score).map((one, i) => ({
    ...one,
    pitches: pitchesOf(one),
    mouth: mouths[Math.min(i, mouths.length - 1)] as number[],
    off: 1 + (chance() * 2 - 1) * 0.03,
  }))
  type One = (typeof sung)[number]
  const last = sung.at(-1) as One
  const out = new Float32Array(Math.ceil((last.at + last.long + 0.4) * RATE))
  const many = Math.round((throat.long / SPEED) * RATE)
  let right = new Float32Array(many)
  let left = new Float32Array(many)
  let right2 = new Float32Array(many)
  let left2 = new Float32Array(many)
  const turn = new Float32Array(many)
  const area = new Float32Array(many)
  const shape = (mouth: number) => {
    for (let i = 0; i < many; i++) {
      const x = i / (many - 1)
      const front = Math.max(0, (x - 0.5) / 0.5)
      const open = 2 + 9 * front ** 1.4
      const shut = 2 - 1.75 * front
      area[i] = x < 0.1 ? 0.7 : x < 0.5 ? 2 : shut + (open - shut) * mouth
      const [a, b] = [area[i - 1] ?? 0, area[i] as number]
      if (i) turn[i] = (a - b) / (a + b)
    }
  }
  let phase = 1
  let period = 200
  let puff = 1
  let odd = false
  let wild = 0.37
  let soft = 0
  let hush = 0
  let far = 0
  let lips = 0
  let now = 0
  let effort = 0
  let hz = 100
  let torn = 1
  let was = 0
  let high = 0
  const bright = 1 - throat.dull
  for (let n = 0; n < out.length; n++) {
    if (n % 2048 === 2047) yield
    const t = n / RATE
    if (n % 32 === 0) {
      while (now < sung.length - 1 && t >= (sung[now + 1] as One).at) now++
      const one = sung[now] as One
      const part = (t - one.at) / one.long
      if (part >= 0 && part <= 1) {
        const rise = Math.min(1, part / 0.16)
        const fall = Math.min(1, (1 - part) / 0.22)
        torn = between(tear, part)
        effort =
          (one.loud ?? 1) *
          Math.sin((Math.PI / 2) * rise) ** 2 *
          Math.sin((Math.PI / 2) * fall) ** 1.3
        hz = pitchAt(one.pitches, part) * one.off
        shape(between(one.mouth, part))
      } else effort = 0
    }
    phase += 1 / period
    if (phase >= 1) {
      phase -= Math.floor(phase)
      // The logistic map: steady at first, then doubling, then chaos, as real vocal folds go
      wild = 3.97 * wild * (1 - wild)
      odd = !odd
      const push = effort ** 1.3 * torn
      const stray = (wild - 0.5) * throat.rough * push
      period = (RATE / hz) * (1 + 0.55 * stray + (chance() - 0.5) * 0.03)
      puff = (1 + 1.1 * stray) * (odd ? 1 - throat.double * push : 1)
    }
    // Shouting slams the folds shut sooner, which is brighter
    const x = phase / (0.8 - 0.3 * effort)
    const flow = x < 1 ? (x * x - x * x * x) * 6.75 : 0
    const slap = x < 1 ? 2 * x - 3 * x * x : 0
    soft += (slap - soft) * (0.1 + 0.25 * effort) * bright
    // Breath is a rush and not a hiss
    hush += ((chance() * 2 - 1) * 2 - hush) * 0.14
    const air = hush * throat.breath * (0.25 + flow) * (0.35 + 0.65 * torn)
    right2[0] = (left[0] as number) * 0.72 + effort * (soft * puff + air)
    // A wide mouth lets more of the high notes out
    const end = right[many - 1] as number
    lips += (end - lips) * 0.6
    left2[many - 1] = lips * -0.86
    for (let i = 1; i < many; i++) {
      const swap = (turn[i] as number) * ((right[i - 1] as number) + (left[i] as number))
      right2[i] = ((right[i - 1] as number) - swap) * 0.994
      left2[i - 1] = ((left[i] as number) + swap) * 0.994
    }
    // Something this loud is never heard from close by, and air takes the top off
    far += (end * Math.sqrt(area[many - 1] as number) - far) * 0.3
    ;[right, right2] = [right2, right]
    ;[left, left2] = [left2, left]
    // Small speakers rattle at notes this low and can't play them anyway
    const heard = Math.tanh(far * 1.5 * throat.push)
    high = 0.98 * (high + heard - was)
    was = heard
    out[n] = high
  }
  return out
}
