import type { Air, Held, Mood, Pluck, Round, Tradition } from './traditions.ts'

export type Voice = Pluck | Held | 'drone' | 'drum' | 'shaker' | 'bell'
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

/** Two verses of four phrases. The first one's opening comes back, so there's a tune to hold on to. */
function air(style: Air, mood: Mood, chance: Chance): Note[] {
  const notes: Note[] = []
  const step = style.step / mood.pace
  const bar = style.bar * step
  const root = style.root + mood.shift
  const mode = pick(style.modes, chance)
  const pitchOf = (n: number) => root + (mode[((n % 7) + 7) % 7] as number) + 12 * Math.floor(n / 7)

  /** The note, or the next one down that this place's tunes use */
  const within = (n: number): number => (style.pool.includes(((n % 7) + 7) % 7) ? n : within(n - 1))

  type Phrase = { chords: number[]; tune: { n: number; from: number; long: number }[] }
  const phrase = (home: boolean): Phrase => {
    const chords = [...pick(style.chords, chance)]
    if (home) chords[3] = 0
    const tune: Phrase['tune'] = []
    // Every note the melody can reach, an octave above the chords
    const reach = [0, 1].flatMap((up) => style.pool.map((n) => n + 7 * (up + 1))).slice(0, -1)
    let on = Math.floor(chance() * 4) + (style.falls ? 6 : 2)
    chords.forEach((chord, i) => {
      const last = i === 3
      const cell = last ? [style.bar] : pick(style.rhythms.slice(0, -1), chance)
      let from = i * style.bar
      cell.forEach((long, k) => {
        on += Math.round((chance() + chance() - (style.falls && k ? 1.35 : 1)) * 2.6)
        // One that falls has to start each bar higher
        if (style.falls && k === 0 && !last) on += 2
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
  /** It starts the same and goes somewhere else, so it's an answer and not a repeat */
  const answer = (asked: Phrase): Phrase => {
    const other = phrase(true)
    const half = style.bar * 2
    return {
      chords: [...asked.chords.slice(0, 2), ...other.chords.slice(2)],
      tune: [
        ...asked.tune.filter(({ from }) => from < half),
        ...other.tune.filter(({ from }) => from >= half),
      ],
    }
  }
  const first = phrase(true)
  const verses = [
    [first, answer(first), phrase(false), answer(first)],
    [phrase(false), first, phrase(false), answer(first)],
  ]

  let at = 0
  const strum = (chord: number, loud: number, upTo = style.bar) => {
    const shape = [chord, chord + 4, chord + 7, chord + 9, chord + 7, chord + 4]
    for (let i = 0; i < upTo; i++) {
      if (i > 0 && chance() > mood.full * (i % 2 ? 0.5 : 0.85)) continue
      const n = shape[i % shape.length] as number
      const pitch = pitchOf(n)
      notes.push({
        at: at + i * step,
        voice: 'harp',
        pitch,
        long: 2.2,
        loud: loud * (i === 0 ? 0.62 : 0.4),
        side: -0.25,
      })
    }
  }
  /** A chord that's held, with fewer notes in it where there's less going on */
  const hold = (chord: number, voice: Held, long: number) => {
    for (const n of mood.full < 0.7 ? [chord, chord + 4] : [chord, chord + 4, chord + 9])
      notes.push({ at, voice, pitch: pitchOf(within(n)), long, loud: 0.24, side: -0.25 })
  }
  const back = (chord: number, loud: number) => {
    if (style.under && style.under !== 'harp') hold(chord, style.under, bar * 0.94)
    if (style.under === 'harp' || style.lead === 'harp') strum(chord, loud * 0.8)
  }
  for (let i = 0; i < 2; i++) {
    back(0, 0.8)
    at += bar
  }
  const began = at
  for (const [verse, phrases] of verses.entries()) {
    phrases.forEach(({ chords, tune }, i) => {
      // The quiet phrase is only strings when there's little going on
      const rests = verse === 1 && i === 2 && mood.full < 0.6
      if (!rests)
        for (const { n, from, long } of tune) {
          if (long < 2 && chance() > mood.full + 0.25) continue
          // The leader calls in one bar, and the others answer lower down in the next
          const reply = style.answers && Math.floor(from / style.bar) % 2 === 1
          const voice = reply && style.answers ? style.answers : style.lead
          const sung = voice !== 'harp'
          notes.push({
            at: at + from * step,
            voice,
            pitch: pitchOf(reply ? n - 7 : n),
            long: sung ? long * step * 0.96 : 2.6,
            loud: sung ? 0.5 : 0.72,
            side: reply ? -0.25 : 0.2,
          })
          // Not everyone sings the same note
          if (reply && long >= 2)
            notes.push({
              at: at + from * step,
              voice,
              pitch: pitchOf(within(n - 11)),
              long: long * step * 0.96,
              loud: 0.35,
              side: -0.4,
            })
          if (!reply && sung && long >= 2 && chance() < style.graces)
            notes.push({
              at: at + from * step - 0.07,
              voice: style.lead,
              pitch: pitchOf(within(n + 1) === n ? within(n + 2) : n + 1),
              long: 0.08,
              loud: 0.25,
              side: 0.2,
            })
        }
      for (const chord of chords) {
        back(chord, 1)
        const beat = style.beat ?? (mood.drums ? { drum: [0], shaker: [style.bar / 2] } : undefined)
        // It comes and goes, and nobody drums at night
        if (beat && i % 2 === verse && !mood.night) {
          for (const [k, on] of beat.drum.entries())
            notes.push({
              at: at + on * step,
              voice: 'drum',
              pitch: k ? 50 : 45,
              long: 0.4,
              loud: (mood.drums ? 0.28 : 0.2) * (k ? 0.7 : 1),
              side: 0,
            })
          for (const on of beat.shaker)
            notes.push({
              at: at + on * step,
              voice: 'shaker',
              pitch: 0,
              long: 0.07,
              loud: on ? 0.08 : 0.13,
              side: 0.4,
            })
        }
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
  if (style.under && style.under !== 'harp') hold(0, style.under, 3.5)
  // Home, spread slowly
  if (style.lead === 'harp' || style.under === 'harp')
    for (const [i, n] of [0, 4, 7, 9, 14].entries())
      notes.push({
        at: at + i * step * 0.8,
        voice: 'harp',
        pitch: pitchOf(n),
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
type Beat = { on: number; pitch: number }
/**
 * One hand has a tune four cycles long, and the other fits itself in between. There are two tunes
 * with a rest between them, and a tune's never quite the same twice, so it doesn't wear thin.
 */
function round(style: Round, mood: Mood, chance: Chance): Note[] {
  const notes: Note[] = []
  const step = style.step / mood.pace
  const root = style.root + mood.shift
  const { plucked } = style
  const home = style.low.find((n) => n % 12 === 0) ?? 0

  /** Mostly from one string to the next, and starting from home every other time round */
  const hand = (shapes: number[][], strings: number[], homely: boolean): Beat[][] => {
    let on = Math.floor(chance() * strings.length)
    let shape = pick(shapes, chance)
    return Array.from({ length: 4 }, (_, cycle) => {
      const others = shapes.filter((each) => each !== shape)
      if (cycle) shape = pick(others, chance)
      return shape.map((at, i) => {
        on = Math.abs(on + pick([-2, -1, -1, 1, 1, 2], chance))
        if (on >= strings.length) on = 2 * strings.length - 2 - on
        if (homely && i === 0 && cycle % 2 === 0) on = strings.indexOf(home)
        return { on: at, pitch: root + (strings[on] as number) }
      })
    })
  }
  /** The same tune, with a few notes moved */
  const again = (tune: Beat[][], strings: number[]): Beat[][] =>
    tune.map((cycle) =>
      cycle.map((beat, i) =>
        i && chance() < 0.35 ? { ...beat, pitch: root + pick(strings, chance) } : beat,
      ),
    )
  const tune = () => ({
    low: hand(style.lows, style.low, true),
    high: hand(style.highs, style.high, false),
  })
  const [one, two] = [tune(), tune()]
  const tuned = [...style.low, ...style.high].map((n) => root + n).sort((a, b) => a - b)
  const play = (at: number, { on, pitch }: Beat, long: number, loud: number, side: number) =>
    notes.push({ at: at + on * step, voice: plucked, pitch, long, loud, side })

  let at = 0
  /** Two cycles with hardly anything but a flute, which falls towards home */
  const rest = () => {
    for (const cycle of [0, 1])
      play(at + cycle * CYCLE * step, { on: 0, pitch: root + home }, 2.4, 0.5, -0.2)
    let on = tuned.length - 1 - Math.floor(chance() * 2)
    for (let from = 2; from < CYCLE * 2 - 5; ) {
      const long = pick([3, 4, 4, 6], chance)
      notes.push({
        at: at + from * step,
        voice: 'flute',
        pitch: 12 * Math.ceil((60 - root) / 12) + (tuned[on] as number),
        long: long * step * 0.95,
        loud: 0.34,
        side: 0.1,
      })
      from += long
      on = Math.max(2, on - Math.floor(chance() * 2.6) + (chance() < 0.25 ? 2 : 0))
      on = Math.min(on, tuned.length - 1)
    }
    at += CYCLE * 2 * step
  }
  const section = ({ low, high }: ReturnType<typeof tune>, swell: number, first: boolean) => {
    for (let cycle = 0; cycle < 4; cycle++) {
      for (const beat of low[cycle] as Beat[])
        if (beat.on === 0 || chance() < mood.full)
          play(at, beat, 1.8, swell * (beat.on === 0 ? 0.7 : 0.55), -0.2)
      // The last time round has room to breathe
      const full = !first && cycle < 3
      if (full || (first && cycle > 1))
        for (const beat of high[cycle] as Beat[])
          if (chance() < mood.full * 0.75) play(at, beat, 1.3, swell * 0.38, 0.25)
      if (full && style.bell.length && cycle % 2 === 0)
        for (const on of style.bell)
          notes.push({
            at: at + on * step,
            voice: mood.drums ? 'bell' : 'shaker',
            pitch: 0,
            long: 0.09,
            loud: on ? 0.07 : 0.12,
            side: 0.45,
          })
      if (full && (mood.drums || mood.full > 0.8))
        for (const [i, on] of style.drum.entries())
          if (i === 0 || chance() < 0.5)
            notes.push({
              at: at + on * step,
              voice: 'drum',
              pitch: i % 2 ? 50 : 43,
              long: 0.35,
              loud: mood.drums ? 0.32 : 0.2,
              side: -0.1,
            })
      at += CYCLE * step
    }
  }

  section(one, 0.75, true)
  section({ low: again(one.low, style.low), high: again(one.high, style.high) }, 1, false)
  rest()
  section(two, 0.9, false)
  rest()
  section({ low: again(one.low, style.low), high: again(two.high, style.high) }, 0.7, false)
  play(at, { on: 0, pitch: root + home }, 2.4, 0.5, -0.2)
  if (mood.drone)
    notes.push({ at: 0, voice: 'drone', pitch: root - 12, long: at, loud: 0.4, side: 0 })
  return notes
}
