/**
 * Plays a call written as a score: an instrument, some notes and a rhythm. It's Web Audio's own
 * oscillators and noise, so there's nothing recorded.
 */
export type Shape = 'swell' | 'hold' | 'punch' | 'fade' | 'rise'
export type Syllable = {
  /** What it slides through: notes such as 'D4 F4', or hertz */
  pitch: string | number[]
  beats: number
  rest?: number
  loud?: number
  shape?: Shape
  flutter?: [rate: number, depth: number]
  vibrato?: [rate: number, semitones: number]
}
export type Score = {
  plays: Instrument
  tempo: number
  phrase: Syllable[]
  times?: number
  /** Beats of rest between phrases */
  gap?: number
}

export type Instrument = {
  /** How loud each harmonic is, from the note it's really on, up */
  tone: number[]
  /** How many times higher the pitch is than the note it's really on, if it isn't the same */
  above?: number
  /** Air you can hear around the note, and how narrow it is */
  breath: number
  around: number
  /** How rough it is, from 0 to 1, and how fast it shakes */
  rough?: [much: number, hertz: number]
  /** Pushes it until it distorts, as lungs do */
  push?: number
  /** Seconds to start and to stop */
  tongue: [start: number, stop: number]
}

const STEPS: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }
/** 'A4' is 440 Hz. 'Bb4' and 'F#4' work too */
export function hertz(note: string): number {
  const [, letter = '', bend = '', octave] = /^([A-G])([#b]?)(\d)$/.exec(note) ?? []
  if (!letter) throw new Error(`${note} isn’t a note`)
  const sharp = bend === '#' ? 1 : bend === 'b' ? -1 : 0
  return 440 * 2 ** (((STEPS[letter] as number) + sharp - 9) / 12 + Number(octave) - 4)
}
export const pitchesOf = ({ pitch }: Syllable): number[] =>
  typeof pitch === 'string' ? pitch.split(' ').map(hertz) : pitch

export type Sung = Syllable & { at: number; long: number }
/** When each syllable starts and how long it lasts, in seconds */
export function laidOut({ tempo, phrase, times = 1, gap = 0 }: Score): Sung[] {
  const beat = 60 / tempo
  let at = 0
  return Array.from({ length: times }, (_, round) => {
    if (round) at += gap * beat
    return phrase.map((one): Sung => {
      const sung = { ...one, at, long: one.beats * beat }
      at += (one.beats + (one.rest ?? 0)) * beat
      return sung
    })
  }).flat()
}
export const longOf = (score: Score) => Math.max(...laidOut(score).map(({ at, long }) => at + long))

/** The pitch part of the way through, from 0 to 1, sliding smoothly from one to the next */
export function pitchAt(pitches: number[], part: number): number {
  const along = part * (pitches.length - 1)
  const i = Math.min(Math.floor(along), Math.max(0, pitches.length - 2))
  const t = along - i
  const from = pitches[i] as number
  const to = pitches[i + 1] ?? from
  return from * (to / from) ** (t * t * (3 - 2 * t))
}

const SHAPES: Record<Shape, (part: number) => number> = {
  swell: (p) => Math.sin(Math.PI * p ** 0.85) ** 0.8,
  hold: (p) => 1 - 0.25 * p,
  punch: (p) => Math.exp(-2.6 * p),
  fade: (p) => (1 - p) ** 0.9,
  rise: (p) => 0.4 + 0.6 * p ** 1.5,
}

/** No two goes are quite the same, as with anything alive. */
export function perform(
  audio: BaseAudioContext,
  score: Score,
  /** At least a second of white noise */
  noise: AudioBuffer,
  into: AudioNode,
  start: number,
  chance: () => number = Math.random,
) {
  const how = score.plays
  const about = (much: number) => 1 + (chance() * 2 - 1) * much
  let mouth = into
  if (how.push) {
    const { push: hard } = how
    const push = audio.createWaveShaper()
    push.curve = Float32Array.from({ length: 513 }, (_, i) => Math.tanh((i / 256 - 1) * hard))
    push.connect(into)
    mouth = push
  }
  const wave = audio.createPeriodicWave(
    new Float32Array(how.tone.length + 1),
    Float32Array.from([0, ...how.tone]),
  )
  const whole = about(0.015)
  for (const sung of laidOut(score)) {
    const { at, long, loud = 1, shape = 'swell', flutter, vibrato } = sung
    const pitches = pitchesOf(sung)
    const from = start + at * about(0.006)
    const steps = Math.max(8, Math.ceil(long * Math.max(250, 7 * (flutter?.[0] ?? 0))))
    const tune = whole * about(0.008)
    const drift = chance() * 7
    const strength = loud * about(0.08)
    const notes = new Float32Array(steps)
    const swells = new Float32Array(steps)
    const [starts, stops] = how.tongue.map((each) => Math.min(each, long * 0.4)) as [number, number]
    for (let i = 0; i < steps; i++) {
      const part = i / (steps - 1)
      const t = part * long
      const waver = vibrato ? vibrato[1] * Math.sin(2 * Math.PI * vibrato[0] * t) : 0
      const unsteady = 0.08 * Math.sin(t * 23 + drift) + 0.06 * Math.sin(t * 41 + drift * 3)
      notes[i] = pitchAt(pitches, part) * tune * 2 ** ((waver + unsteady) / 12)
      const beat = flutter
        ? 1 - flutter[1] * (0.5 + 0.5 * Math.cos(2 * Math.PI * flutter[0] * t + Math.PI))
        : 1
      const edge = Math.min(1, t / starts) * Math.min(1, (long - t) / stops)
      swells[i] = strength * SHAPES[shape](part) * beat * Math.sin((Math.PI / 2) * edge) ** 2
    }
    swells[steps - 1] = 0
    const gain = audio.createGain()
    gain.gain.setValueAtTime(0, 0)
    gain.gain.setValueCurveAtTime(swells, from, long)
    gain.connect(mouth)
    const note = audio.createOscillator()
    const { above = 1 } = how
    note.setPeriodicWave(wave)
    note.frequency.setValueCurveAtTime(
      notes.map((hz) => hz / above),
      from,
      long,
    )
    // Roughness is the loudness shaking, half steadily and half at random
    const shake = audio.createGain()
    shake.gain.value = 0.5
    note.connect(shake).connect(gain)
    const air = audio.createBufferSource()
    air.buffer = noise
    air.loop = true
    const near = audio.createBiquadFilter()
    near.type = 'bandpass'
    near.Q.value = how.around
    near.frequency.setValueCurveAtTime(notes, from, long)
    const breath = audio.createGain()
    // A narrow band lets less through, so it needs more
    breath.gain.value =
      how.breath * Math.sqrt((audio.sampleRate / 2) * (how.around / pitchAt(pitches, 0.5)))
    air.connect(near).connect(breath).connect(gain)
    if (how.rough) {
      const [much, hz] = how.rough
      const steady = audio.createOscillator()
      steady.frequency.value = hz * about(0.1)
      const slow = audio.createBiquadFilter()
      slow.type = 'lowpass'
      slow.frequency.value = hz * 2
      const some = audio.createGain()
      some.gain.value = much * 0.25
      const more = audio.createGain()
      more.gain.value = much * 0.5 * Math.sqrt(audio.sampleRate / 4 / hz)
      steady.connect(some).connect(shake.gain)
      air.connect(slow).connect(more).connect(shake.gain)
      steady.start(from)
      steady.stop(from + long + 0.02)
    }
    note.start(from)
    note.stop(from + long + 0.02)
    air.start(from, chance() * 0.9)
    air.stop(from + long + 0.02)
  }
}
