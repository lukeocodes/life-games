import type { Air, Mood, Pluck, Round, Tradition } from './traditions.ts'

export type Voice = Pluck | 'flute' | 'drone' | 'drum' | 'shaker' | 'bell'
export type Note = {
  /** Seconds from the start of the piece */
  at: number
  voice: Voice
  /** A MIDI number */
  pitch: number
  long: number
  /** From 0 to 1 */
  loud: number
  /** From −1, left, to 1 */
  side: number
}
export type Piece = { notes: Note[]; long: number; echo: number }
type Chance = () => number

/** Write a piece of about a minute. The same chances always write the same one. */
export function compose(tradition: Tradition, mood: Mood, chance: Chance): Piece {
  const notes =
    tradition.kind === 'air' ? air(tradition, mood, chance) : round(tradition, mood, chance)
  notes.sort((a, b) => a.at - b.at)
  // People don't play like clocks
  for (const note of notes) {
    note.at = Math.max(0, note.at + (chance() - 0.5) * 0.024)
    note.loud *= tradition.level * (0.88 + chance() * 0.24)
  }
  return { notes, long: Math.max(...notes.map(({ at, long }) => at + long)), echo: mood.echo }
}

const pick = <T>(from: T[], chance: Chance): T => from[Math.floor(chance() * from.length)] as T

/** Two verses of four phrases. The first phrase comes back, so there's a tune to hold on to. */
function air(style: Air, mood: Mood, chance: Chance): Note[] {
  const notes: Note[] = []
  const step = style.step / mood.pace
  const bar = style.bar * step
  const root = style.root + mood.shift
  const plucked = mood.plucked?.air ?? style.plucked
  const pitchOf = (n: number) =>
    root + (style.mode[((n % 7) + 7) % 7] as number) + 12 * Math.floor(n / 7)

  type Phrase = { chords: number[]; tune: { n: number; from: number; long: number }[] }
  const phrase = (home: boolean): Phrase => {
    const chords = [...pick(style.chords, chance)]
    if (home) chords[3] = 0
    const tune: Phrase['tune'] = []
    // Every note the melody can reach, an octave above the chords
    const reach = [0, 1].flatMap((up) => style.pool.map((n) => n + 7 * (up + 1))).slice(0, -1)
    let on = Math.floor(chance() * 4) + 2
    chords.forEach((chord, i) => {
      const last = i === 3
      const cell = last ? [style.bar] : pick(style.rhythms.slice(0, -1), chance)
      let from = i * style.bar
      cell.forEach((long, k) => {
        on += Math.round((chance() + chance() - 1) * 2.6)
        // A tune that's climbed wants to come down
        if (on > reach.length * 0.7) on -= 2
        on = Math.max(0, Math.min(reach.length - 1, on))
        if (k === 0) on = nearest(reach, on, last && home ? [0] : [chord, chord + 2, chord + 4])
        tune.push({ n: reach[on] as number, from, long })
        from += long
      })
    })
    return { chords, tune }
  }
  const first = phrase(true)
  const phrases = [first, first, phrase(false), first]

  let at = 0
  const strum = (chord: number, loud: number, upTo = style.bar) => {
    const shape = [chord, chord + 4, chord + 7, chord + 9, chord + 7, chord + 4]
    for (let i = 0; i < upTo; i++) {
      if (i > 0 && chance() > mood.full * (i % 2 ? 0.75 : 1)) continue
      const n = shape[i % shape.length] as number
      const pitch = pitchOf(n) - (root > 54 ? 12 : 0)
      notes.push({
        at: at + i * step,
        voice: plucked,
        pitch,
        long: 2.2,
        loud: loud * (i === 0 ? 0.62 : 0.4),
        side: -0.25,
      })
    }
  }
  for (let i = 0; i < 2; i++) {
    strum(0, 0.8)
    at += bar
  }
  const began = at
  for (let verse = 0; verse < 2; verse++) {
    phrases.forEach(({ chords, tune }, i) => {
      // The quiet phrase is only strings when there's little going on
      const rests = verse === 1 && i === 2 && mood.full < 0.6
      if (!rests)
        for (const { n, from, long } of tune) {
          if (long < 2 && chance() > mood.full + 0.25) continue
          const sung = style.lead === 'flute'
          notes.push({
            at: at + from * step,
            voice: style.lead,
            pitch: pitchOf(n),
            long: sung ? long * step * 0.96 : 2.6,
            loud: sung ? 0.5 : 0.72,
            side: 0.2,
          })
          if (sung && long >= 3 && chance() < 0.3)
            notes.push({
              at: at + from * step - 0.07,
              voice: style.lead,
              pitch: pitchOf(n + 1),
              long: 0.08,
              loud: 0.25,
              side: 0.2,
            })
        }
      for (const chord of chords) {
        strum(chord, 1)
        if (mood.drums)
          notes.push(
            { at, voice: 'drum', pitch: 45, long: 0.4, loud: 0.4, side: 0 },
            { at: at + bar / 2, voice: 'shaker', pitch: 0, long: 0.07, loud: 0.25, side: 0.4 },
          )
        at += bar
      }
    })
  }
  if (style.drone || mood.drone)
    for (const [pitch, loud] of [
      [root - 12, 0.5],
      [root - 5, 0.3],
    ] as const)
      notes.push({
        at: began - bar,
        voice: 'drone',
        pitch,
        long: at - began + bar * 2,
        loud,
        side: 0,
      })
  // Home, spread slowly
  for (const [i, n] of [0, 4, 7, 9, 14].entries())
    notes.push({
      at: at + i * step * 0.8,
      voice: plucked,
      pitch: pitchOf(n) - (root > 54 ? 12 : 0),
      long: 3.2,
      loud: 0.6,
      side: -0.25,
    })
  return notes
}

function nearest(reach: number[], on: number, wanted: number[]): number {
  let best = on
  let least = Infinity
  reach.forEach((n, i) => {
    if (!wanted.some((each) => (n - each) % 7 === 0) || Math.abs(i - on) >= least) return
    least = Math.abs(i - on)
    best = i
  })
  return best
}

const CYCLE = 12
/** One hand starts, the other fits itself in between, and both change a little as they go. */
function round(style: Round, mood: Mood, chance: Chance): Note[] {
  const notes: Note[] = []
  const step = style.step / mood.pace
  const root = style.root + mood.shift
  const plucked = mood.plucked?.round ?? style.plucked
  const cycles = Math.round(62 / (CYCLE * step) / 4) * 4
  const hand = (ons: number[], from: number[]) =>
    ons.map((on) => ({ on, pitch: root + pick(from, chance) }))
  const low = hand(pick(style.lows, chance), style.low)
  const high = hand(pick(style.highs, chance), style.high)
  // It starts from home each time round
  if (low[0]) low[0].pitch = root + (style.low.find((n) => n % 12 === 0) ?? 0)
  const tuned = [...style.low, ...style.high].map((n) => root + n).sort((a, b) => a - b)

  for (let cycle = 0; cycle < cycles; cycle++) {
    const start = cycle * CYCLE * step
    const left = cycles - cycle
    const swell = Math.min(1, 0.55 + cycle * 0.12, 0.35 + left * 0.17)
    if (cycle % 4 === 3) {
      const one = pick(cycle % 8 === 3 ? low.slice(1) : high, chance)
      one.pitch = root + pick(cycle % 8 === 3 ? style.low : style.high, chance)
    }
    for (const { on, pitch } of low)
      if (on === 0 || chance() < mood.full + 0.2)
        notes.push({
          at: start + on * step,
          voice: plucked,
          pitch,
          long: 1.6,
          loud: swell * (on === 0 ? 0.75 : 0.6),
          side: -0.2,
        })
    if (cycle >= 2 && left > 1)
      for (const { on, pitch } of high)
        if (chance() < mood.full)
          notes.push({
            at: start + on * step,
            voice: plucked,
            pitch,
            long: 1.2,
            loud: swell * 0.42,
            side: 0.25,
          })
    if (cycle >= 4 && left > 2) {
      if (style.bell.length && chance() < mood.full + 0.2)
        for (const on of style.bell)
          notes.push({
            at: start + on * step,
            voice: mood.drums ? 'bell' : 'shaker',
            pitch: 0,
            long: 0.09,
            loud: on ? 0.13 : 0.2,
            side: 0.45,
          })
      if (mood.drums || mood.full > 0.8)
        style.drum.forEach((on, i) => {
          notes.push({
            at: start + on * step,
            voice: 'drum',
            pitch: i % 2 ? 50 : 43,
            long: 0.35,
            loud: mood.drums ? 0.45 : 0.25,
            side: -0.1,
          })
        })
    }
    // Every so often a flute calls over the top, and falls towards home
    if (cycle % 8 === 5 && left > 3) {
      let on = tuned.length - 1 - Math.floor(chance() * 2)
      let from = 0
      while (from < CYCLE * 2 - 6) {
        const long = pick([2, 3, 3, 4, 6], chance)
        notes.push({
          at: start + from * step,
          voice: 'flute',
          pitch: 12 * Math.ceil((60 - root) / 12) + (tuned[on] as number),
          long: long * step * 0.95,
          loud: 0.36,
          side: 0.1,
        })
        from += long
        on = Math.max(2, on - Math.floor(chance() * 2.6) + (chance() < 0.25 ? 2 : 0))
        on = Math.min(on, tuned.length - 1)
      }
    }
  }
  if (mood.drone)
    notes.push({
      at: 0,
      voice: 'drone',
      pitch: root - 12,
      long: cycles * CYCLE * step,
      loud: 0.4,
      side: 0,
    })
  return notes
}
