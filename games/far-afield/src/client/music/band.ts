import { compose, type Note, type Piece } from './compose.ts'
import { type Mood, moodFor, type Pluck, traditionOf } from './traditions.ts'

const hertz = (pitch: number) => 440 * 2 ** ((pitch - 69) / 12)

/** How each stringed thing sounds: how dull the pluck is, how fast it dies, and a little buzz */
const STRINGS: Record<Exclude<Pluck, 'bars'>, { soft: number; damp: number; buzz: number }> = {
  harp: { soft: 0.72, damp: 0.42, buzz: 0 },
  lyre: { soft: 0.62, damp: 0.5, buzz: 0.9 },
  oud: { soft: 0.45, damp: 0.66, buzz: 0.6 },
}
const RATE = 24_000

/**
 * A string is a loop of noise that loses its edge each time round, which is how Karplus and Strong
 * did it in 1983. It's worked out once for every third note, then sped up or slowed down.
 */
export function pluck(kind: Pluck, hz: number): Float32Array<ArrayBuffer> {
  const out = new Float32Array(Math.round(RATE * 2.4))
  if (kind === 'bars') {
    for (let i = 0; i < out.length; i++) {
      const t = i / RATE
      const wave = (times: number, loud: number, dies: number) =>
        loud * Math.sin(2 * Math.PI * hz * times * t) * Math.exp(-t * dies)
      out[i] = (wave(1, 0.8, 5) + wave(3.93, 0.16, 16) + wave(9.2, 0.05, 40)) * Math.min(1, t * 500)
    }
    return out
  }
  const { soft, damp, buzz } = STRINGS[kind]
  // The softening below delays it by `damp` of a sample, and the last bit is made up between two
  const period = RATE / hz - damp
  const whole = Math.floor(period)
  const part = period - whole
  const line = new Float32Array(whole + 1)
  let seed = 7
  let last = 0
  for (let i = 0; i < line.length; i++) {
    seed = (seed * 16_807) % 2_147_483_647
    last = last * soft + (seed / 1_073_741_823.5 - 1) * (1 - soft)
    line[i] = last
  }
  const mean = line.reduce((sum, n) => sum + n, 0) / line.length
  // Lower strings go round less often, so each time round takes more off
  const keep = 0.001 ** (1 / (hz * (kind === 'oud' ? 1.7 : 3.2)))
  let before = 0
  for (let i = 0, on = 0; i < out.length; i++) {
    const now = (line[on] as number) - (i < line.length ? mean : 0)
    const next = (line[(on + 1) % line.length] as number) - (i + 1 < line.length ? mean : 0)
    const heard = now * part + next * (1 - part)
    out[i] = buzz ? Math.tanh(heard * (1 + buzz) * 2) / 2 : heard
    line[on] = keep * (heard * (1 - damp) + before * damp)
    before = heard
    on = (on + 1) % line.length
  }
  const peak = out.reduce((most, n) => Math.max(most, Math.abs(n)), 0.001)
  for (let i = 0; i < out.length; i++) {
    const ending = Math.min(1, (out.length - i) / 2400)
    out[i] = ((out[i] as number) / peak) * 0.8 * ending * Math.min(1, i / 40)
  }
  return out
}

/**
 * The echo of a big space. Four delays that feed themselves cost a phone about a fifth of what a
 * recorded echo does. Their lengths share no beat, so it's a wash and not a stutter.
 */
export function room(audio: BaseAudioContext, into: AudioNode): AudioNode {
  const way = audio.createGain()
  way.gain.value = 0.45
  for (const [i, seconds] of [0.0437, 0.0531, 0.0677, 0.0793].entries()) {
    const wait = audio.createDelay(0.1)
    wait.delayTime.value = seconds
    const dull = audio.createBiquadFilter()
    dull.type = 'lowpass'
    dull.frequency.value = 2600
    dull.Q.value = -3
    const keep = audio.createGain()
    // It's gone in about two seconds, however long the delay is
    keep.gain.value = 0.001 ** (seconds / 2)
    const pan = audio.createStereoPanner()
    pan.pan.value = i % 2 ? 0.7 : -0.7
    way.connect(wait)
    wait.connect(dull).connect(keep).connect(wait)
    wait.connect(pan).connect(into)
  }
  return way
}

/** Plays pieces, one at a time, with a good long quiet between them. */
export class Band {
  private readonly audio: BaseAudioContext
  private readonly dry: AudioNode
  private readonly echo: AudioNode
  private readonly strings = new Map<string, AudioBuffer>()
  private readonly hiss: AudioBuffer
  private stage: { dry: GainNode; wet: GainNode } | undefined
  private playing: { piece: Piece; began: number; next: number } | undefined
  private key = ''
  private here = ''
  private from: { id: string; mood: Mood } | undefined
  /** When the next piece can start */
  private due = 0

  constructor(audio: BaseAudioContext, into: AudioNode) {
    this.audio = audio
    this.dry = into
    this.echo = room(audio, into)
    this.hiss = audio.createBuffer(1, RATE, RATE)
    const data = this.hiss.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  }

  /** Where they are. Somewhere with different music fades out what's playing, but nightfall waits. */
  move(id: string, biome: string, night: boolean) {
    const here = `${id} ${biome} ${night}`
    if (here === this.here) return
    this.here = here
    this.from = { id, mood: moodFor(biome, night) }
    const tradition = traditionOf(id)
    const key = `${tradition ? JSON.stringify(tradition) : ''}${biome}`
    if (key === this.key) return
    this.key = key
    this.stop()
    this.due = this.audio.currentTime + 4
  }

  /** Whether there's a tune on */
  get busy(): boolean {
    return !!this.playing
  }

  /** Start soon, for someone who has just turned it up. */
  soon() {
    if (!this.playing) this.due = Math.min(this.due, this.audio.currentTime + 0.3)
  }

  stop() {
    this.playing = undefined
    if (!this.stage) return
    const { currentTime: now } = this.audio
    const { dry, wet } = this.stage
    this.stage = undefined
    for (const each of [dry, wet]) each.gain.setTargetAtTime(0, now, 0.8)
    setTimeout(() => {
      dry.disconnect()
      wet.disconnect()
    }, 9000)
  }

  /** Call it a few times a second. It lines up whatever's coming in the next second or so. */
  tick() {
    const { currentTime: now } = this.audio
    if (!this.playing) {
      const tradition = traditionOf(this.from?.id ?? '')
      if (now < this.due || !this.from || !tradition) return
      this.playing = {
        piece: compose(tradition, this.from.mood, Math.random),
        began: now + 0.15,
        next: 0,
      }
      this.set(this.playing.piece)
    }
    const { piece, began } = this.playing
    for (;;) {
      const note = piece.notes[this.playing.next]
      if (!note || began + note.at > now + 1.6) break
      this.playing.next++
      // After a hiccup, leave out what's already late
      if (began + note.at > now - 0.05) this.sound(note, began + note.at)
    }
    if (now > began + piece.long) {
      this.stop()
      this.due = now + 90 + Math.random() * 90
    }
  }

  /** Line a whole piece up at once, for making a recording. */
  perform(piece: Piece, at: number) {
    this.set(piece)
    for (const note of piece.notes) this.sound(note, at + note.at)
  }

  private set({ echo }: Piece) {
    const dry = this.audio.createGain()
    const wet = this.audio.createGain()
    dry.gain.value = 1 - echo * 0.45
    wet.gain.value = echo * 1.1
    dry.connect(this.dry)
    wet.connect(this.echo)
    this.stage = { dry, wet }
  }

  private string(kind: Pluck, pitch: number): [AudioBuffer, number] {
    const near = Math.round(pitch / 3) * 3
    const name = `${kind}${near}`
    let buffer = this.strings.get(name)
    if (!buffer) {
      const data = pluck(kind, hertz(near))
      buffer = this.audio.createBuffer(1, data.length, RATE)
      buffer.copyToChannel(data, 0)
      this.strings.set(name, buffer)
    }
    return [buffer, 2 ** ((pitch - near) / 12)]
  }

  private sound({ voice, pitch, long, loud, side }: Note, asked: number) {
    const { audio, stage } = this
    if (!stage) return
    const at = Math.max(asked, audio.currentTime)
    const gain = audio.createGain()
    const pan = audio.createStereoPanner()
    pan.pan.value = side
    gain.connect(pan)
    pan.connect(stage.dry)
    pan.connect(stage.wet)
    const { gain: level } = gain
    const hz = hertz(pitch)
    const tone = (type: OscillatorType, from: number, amount: number, into: AudioNode = gain) => {
      const one = audio.createOscillator()
      one.type = type
      one.frequency.setValueAtTime(from, at)
      const part = audio.createGain()
      part.gain.value = amount
      one.connect(part).connect(into)
      one.start(at)
      one.stop(at + long + 0.4)
      return one
    }
    const noise = (kind: BiquadFilterType, about: number, q: number, amount: number) => {
      const source = audio.createBufferSource()
      source.buffer = this.hiss
      source.loop = true
      const filter = audio.createBiquadFilter()
      filter.type = kind
      filter.frequency.value = about
      filter.Q.value = q
      const part = audio.createGain()
      part.gain.value = amount
      source.connect(filter).connect(part).connect(gain)
      source.start(at, Math.random() * 0.8)
      source.stop(at + long + 0.4)
    }
    const fade = (rise: number, fall: number) => {
      level.setValueAtTime(0, at)
      level.linearRampToValueAtTime(loud, at + rise)
      level.setValueAtTime(loud, Math.max(at + rise, at + long - fall))
      level.linearRampToValueAtTime(0, at + long + fall)
    }

    if (voice === 'flute') {
      // Mostly one note, with breath round it and a wobble that comes in on the long ones
      const soft = Math.min(0.07, long * 0.4)
      fade(soft, soft)
      const wobble = audio.createOscillator()
      wobble.frequency.value = 4.8
      const depth = audio.createGain()
      depth.gain.setValueAtTime(0, at)
      depth.gain.linearRampToValueAtTime(long > 0.5 ? hz * 0.006 : 0, at + Math.min(long, 0.9))
      wobble.connect(depth)
      for (const [times, amount] of [
        [1, 0.3],
        [2, 0.06],
        [3, 0.018],
      ] as const)
        depth.connect(tone('sine', hz * times, amount).frequency)
      wobble.start(at)
      wobble.stop(at + long + 0.4)
      noise('bandpass', hz * 1.5, 1.2, 0.022)
    } else if (voice === 'reed' || voice === 'pipes') {
      // Two reeds a hair apart, which is what makes a concertina shimmer. Pipes are one, and plainer
      const soft = Math.min(voice === 'reed' ? 0.09 : 0.025, long * 0.4)
      fade(soft, soft)
      const dull = audio.createBiquadFilter()
      dull.type = 'lowpass'
      dull.frequency.value = Math.min(2400, hz * 3.5)
      dull.connect(gain)
      if (voice === 'reed') {
        tone('sawtooth', hz, 0.11, dull)
        tone('sawtooth', hz * 1.004, 0.09, dull)
      } else {
        tone('square', hz, 0.09, dull)
        tone('sawtooth', hz, 0.05, dull)
      }
    } else if (voice === 'voices') {
      // A few people singing "oo": a buzz through the shape of a mouth
      const slow = Math.min(0.5, long * 0.3)
      fade(slow, slow)
      for (const [about, q, amount] of [
        [330, 3, 1],
        [780, 5, 0.4],
      ] as const) {
        const mouth = audio.createBiquadFilter()
        mouth.type = 'bandpass'
        mouth.frequency.value = about
        mouth.Q.value = q
        const part = audio.createGain()
        part.gain.value = amount
        mouth.connect(part).connect(gain)
        for (const by of [0.995, 1.004]) tone('sawtooth', hz * by, 0.3, mouth)
      }
    } else if (voice === 'drone') {
      fade(Math.min(4, long / 3), Math.min(4, long / 3))
      const dull = audio.createBiquadFilter()
      dull.type = 'lowpass'
      dull.frequency.value = 520
      dull.connect(gain)
      tone('sawtooth', hz, 0.05, dull)
      tone('sawtooth', hz * 1.003, 0.05, dull)
      tone('triangle', hz * 2, 0.05, dull)
    } else if (voice === 'drum') {
      level.setValueAtTime(loud * 0.8, at)
      level.exponentialRampToValueAtTime(0.001, at + long)
      const skin = tone('sine', hz * 1.6, 1)
      skin.frequency.exponentialRampToValueAtTime(hz, at + 0.07)
      tone('triangle', hz * 2.4, 0.15)
    } else if (voice === 'shaker' || voice === 'bell') {
      level.setValueAtTime(0, at)
      level.linearRampToValueAtTime(loud, at + 0.02)
      level.exponentialRampToValueAtTime(0.0005, at + long)
      if (voice === 'shaker') noise('bandpass', 5200, 0.8, 0.5)
      else for (const each of [3120, 4470, 5900]) tone('sine', each, 0.1)
    } else {
      const [buffer, rate] = this.string(voice, pitch)
      const source = audio.createBufferSource()
      source.buffer = buffer
      source.playbackRate.value = rate
      level.setValueAtTime(loud * 0.55, at)
      level.setValueAtTime(loud * 0.55, at + long * 0.6)
      level.linearRampToValueAtTime(0, at + long)
      source.connect(gain)
      source.start(at)
      source.stop(at + long + 0.02)
    }
  }
}
