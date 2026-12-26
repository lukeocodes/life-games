/** Four little voices: two squares, a triangle and some noise. All made here, no files. */

export type Effect =
  | 'move'
  | 'ok'
  | 'back'
  | 'no'
  | 'talk'
  | 'step'
  | 'hit'
  | 'crit'
  | 'hurt'
  | 'guard'
  | 'heal'
  | 'coin'
  | 'chest'
  | 'level'
  | 'windup'
  | 'faint'
  | 'encounter'
export type Tune = 'town' | 'scroll' | 'battle' | 'boss' | 'ending'

type Song = {
  /** Steps a minute, two to a beat. */
  pace: number
  /** One a bar, eight steps: the bass note, then the chord's shape. */
  chords: [number, 'major' | 'minor'][]
  /** One character a step: a scale step above the tonic, `-` holds, `.` rests. */
  lead: string
  /** Which of the chord's notes to run through, one a step. */
  run: string
  bass: string
  drums: string
  tonic: number
  scale: 'major' | 'minor'
}

const SONGS: Record<Tune, Song> = {
  town: {
    pace: 230,
    tonic: 60,
    scale: 'major',
    chords: [
      [0, 'major'],
      [9, 'minor'],
      [5, 'major'],
      [7, 'major'],
      [0, 'major'],
      [4, 'minor'],
      [5, 'major'],
      [7, 'major'],
    ],
    lead: '4-2-4-5-7---5-4-5-4-2-1-4-------4-2-4-5-7-8-7-5-5-4-2-3-1-------',
    run: '01210121',
    bass: '0..00.4.',
    drums: 'k.h.s.h.',
  },
  scroll: {
    pace: 200,
    tonic: 57,
    scale: 'minor',
    chords: [
      [0, 'minor'],
      [0, 'minor'],
      [8, 'major'],
      [7, 'minor'],
      [0, 'minor'],
      [3, 'major'],
      [5, 'minor'],
      [7, 'minor'],
    ],
    lead: '4-------2---3---5---4---2-------0-------2---4---3---2---1-------',
    run: '02120212',
    bass: '0...0...',
    drums: 'k...h...',
  },
  battle: {
    pace: 330,
    tonic: 57,
    scale: 'minor',
    chords: [
      [0, 'minor'],
      [0, 'minor'],
      [8, 'major'],
      [10, 'major'],
      [0, 'minor'],
      [5, 'minor'],
      [8, 'major'],
      [7, 'major'],
    ],
    lead: '4.4.5.4.7-5-4-2-5.5.4.5.6-5-4-2-4.4.5.7.9-7-5-4-5-4-3-2-1---4---',
    run: '01201201',
    bass: '00700070',
    drums: 'k.hks.hh',
  },
  boss: {
    pace: 360,
    tonic: 52,
    scale: 'minor',
    chords: [
      [0, 'minor'],
      [0, 'minor'],
      [1, 'major'],
      [1, 'major'],
      [0, 'minor'],
      [8, 'major'],
      [6, 'major'],
      [7, 'major'],
    ],
    lead: '7-7.6-7.9---7---8-8.7-8.a---8---7-7.6-7.b-a-9-7-9-8-7-5-6---4---',
    run: '02102102',
    bass: '00070070',
    drums: 'k.kks.hk',
  },
  ending: {
    pace: 190,
    tonic: 60,
    scale: 'major',
    chords: [
      [5, 'major'],
      [7, 'major'],
      [4, 'minor'],
      [9, 'minor'],
      [5, 'major'],
      [7, 'major'],
      [0, 'major'],
      [0, 'major'],
    ],
    lead: '7---5-4-8---6-4-6---4-2-5-------7---5-4-8-9-8-6-7-------7-------',
    run: '01230123',
    bass: '0---4---',
    drums: '........',
  },
}
const SCALES = { major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10] }

const KEPT = 'endless-scroll:sound'

export class Sound {
  on = true
  private audio: AudioContext | undefined
  private out: GainNode | undefined
  private noise: AudioBuffer | undefined
  private tune: Tune | undefined
  private step = 0
  private nextAt = 0
  private timer = 0

  constructor() {
    try {
      this.on = localStorage.getItem(KEPT) !== 'off'
    } catch {}
  }

  /** Browsers allow sound only once the player has done something. */
  wake(): void {
    if (this.audio) {
      if (this.audio.state === 'suspended') void this.audio.resume()
      return
    }
    try {
      const audio = new AudioContext()
      this.audio = audio
      this.out = audio.createGain()
      this.out.gain.value = this.on ? 0.5 : 0
      this.out.connect(audio.destination)
      this.noise = audio.createBuffer(1, audio.sampleRate / 2, audio.sampleRate)
      const data = this.noise.getChannelData(0)
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
      this.nextAt = audio.currentTime + 0.05
      this.timer = window.setInterval(() => this.schedule(), 60)
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) void audio.suspend()
        else void audio.resume()
      })
    } catch {
      clearInterval(this.timer)
    }
  }

  toggle(): boolean {
    this.on = !this.on
    if (this.out && this.audio)
      this.out.gain.setTargetAtTime(this.on ? 0.5 : 0, this.audio.currentTime, 0.02)
    try {
      localStorage.setItem(KEPT, this.on ? 'on' : 'off')
    } catch {}
    return this.on
  }

  music(tune: Tune | undefined): void {
    if (this.tune === tune) return
    this.tune = tune
    this.step = 0
    if (this.audio) this.nextAt = this.audio.currentTime + 0.08
  }

  private schedule(): void {
    const { audio, tune } = this
    if (!audio || !tune || audio.state !== 'running') return
    const song = SONGS[tune]
    const length = 60 / song.pace
    if (this.nextAt < audio.currentTime) this.nextAt = audio.currentTime + 0.02
    while (this.nextAt < audio.currentTime + 0.2) {
      const i = this.step % 64
      const beat = i % 8
      const [root, kind] = song.chords[i >> 3] as [number, 'major' | 'minor']
      const shape = [0, kind === 'major' ? 4 : 3, 7, 12]
      const at = this.nextAt
      const lead = song.lead[i] as string
      if (!'-.'.includes(lead)) {
        let held = 1
        while (song.lead[i + held] === '-') held++
        const degree = Number.parseInt(lead, 36)
        const scale = SCALES[song.scale]
        const note = song.tonic + 12 + (scale[degree % 7] as number) + 12 * Math.floor(degree / 7)
        this.note('square', note, at, length * held * 0.92, 0.075)
      }
      this.note(
        'square',
        song.tonic + root + (shape[Number(song.run[beat])] as number),
        at,
        length * 0.6,
        0.026,
      )
      const bass = song.bass[beat] as string
      if (!'-.'.includes(bass))
        this.note('triangle', song.tonic - 24 + root + Number(bass), at, length * 1.6, 0.2)
      const drum = song.drums[beat]
      if (drum === 'k') this.sweep('sine', 130, 45, at, 0.11, 0.3)
      if (drum === 's') this.hiss(at, 0.09, 0.09, 1800)
      if (drum === 'h') this.hiss(at, 0.025, 0.035, 7000)
      this.nextAt += length
      this.step++
    }
  }

  private envelope(at: number, long: number, loud: number): GainNode | undefined {
    if (!this.audio || !this.out) return undefined
    const gain = this.audio.createGain()
    gain.gain.setValueAtTime(loud, at)
    gain.gain.setValueAtTime(loud, at + long * 0.6)
    gain.gain.linearRampToValueAtTime(0.0001, at + long)
    gain.connect(this.out)
    return gain
  }

  private note(type: OscillatorType, note: number, at: number, long: number, loud: number): void {
    const hz = 440 * 2 ** ((note - 69) / 12)
    this.sweep(type, hz, hz, at, long, loud)
  }

  private sweep(
    type: OscillatorType,
    from: number,
    to: number,
    at: number,
    long: number,
    loud: number,
  ): void {
    const gain = this.envelope(at, long, loud)
    if (!this.audio || !gain) return
    const voice = this.audio.createOscillator()
    voice.type = type
    voice.frequency.setValueAtTime(from, at)
    if (to !== from) voice.frequency.exponentialRampToValueAtTime(to, at + long)
    voice.connect(gain)
    voice.start(at)
    voice.stop(at + long + 0.02)
  }

  private hiss(at: number, long: number, loud: number, above: number): void {
    const gain = this.envelope(at, long, loud)
    if (!this.audio || !gain || !this.noise) return
    const voice = this.audio.createBufferSource()
    voice.buffer = this.noise
    const filter = this.audio.createBiquadFilter()
    filter.type = 'highpass'
    filter.frequency.value = above
    voice.connect(filter).connect(gain)
    voice.start(at, Math.random() * 0.2, long + 0.02)
  }

  play(effect: Effect): void {
    if (!this.audio || !this.on) return
    const at = this.audio.currentTime
    const run = (notes: number[], gap: number, long: number, loud = 0.09) =>
      notes.forEach((note, i) => {
        this.note('square', note, at + i * gap, long, loud)
      })
    switch (effect) {
      case 'move':
        run([76], 0, 0.03, 0.05)
        break
      case 'ok':
        run([76, 83], 0.045, 0.06, 0.07)
        break
      case 'back':
        run([72, 67], 0.045, 0.06, 0.06)
        break
      case 'no':
        run([50, 47], 0.07, 0.09, 0.08)
        break
      case 'talk':
        run([64 + Math.floor(Math.random() * 4)], 0, 0.02, 0.025)
        break
      case 'step':
        this.hiss(at, 0.02, 0.02, 4000)
        break
      case 'hit':
        this.hiss(at, 0.1, 0.22, 900)
        this.sweep('square', 320, 90, at, 0.11, 0.12)
        break
      case 'crit':
        this.hiss(at, 0.2, 0.3, 600)
        this.sweep('square', 700, 70, at, 0.22, 0.16)
        break
      case 'hurt':
        this.hiss(at, 0.12, 0.2, 500)
        this.sweep('sawtooth', 200, 60, at, 0.16, 0.14)
        break
      case 'guard':
        this.hiss(at, 0.05, 0.12, 3000)
        run([88, 84], 0.03, 0.05, 0.08)
        break
      case 'heal':
        run([72, 76, 79, 84], 0.07, 0.12)
        break
      case 'coin':
        run([83, 88], 0.07, 0.14, 0.08)
        break
      case 'chest':
        run([60, 64, 67, 72, 76], 0.08, 0.13)
        break
      case 'level':
        run([67, 67, 67, 72, 76, 79, 84], 0.09, 0.16)
        break
      case 'windup':
        this.sweep('sawtooth', 80, 420, at, 0.5, 0.08)
        break
      case 'faint':
        run([67, 64, 60, 55, 48], 0.14, 0.2)
        break
      case 'encounter':
        this.sweep('square', 200, 1200, at, 0.16, 0.09)
        this.sweep('square', 1200, 150, at + 0.17, 0.3, 0.09)
        break
    }
  }
}
