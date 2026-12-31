import { onSettings, settings } from './settings.ts'

/** Every sound is made here as it's needed, so there are no files to load and nothing to license. */

let audio: AudioContext | undefined
let out: GainNode
/** Everything outdoors comes through here, so that walls can muffle it */
let outdoors: BiquadFilterNode
let wall: GainNode
let inside = false
let air: { wind: GainNode; tone: BiquadFilterNode; rain: GainNode } | undefined
let noise: AudioBuffer

/** Call it from a click, because browsers keep quiet until there's been one. */
export function wake() {
  if (audio) return void audio.resume()
  try {
    audio = new AudioContext()
  } catch {
    return
  }
  out = audio.createGain()
  out.connect(audio.destination)
  wall = audio.createGain()
  outdoors = audio.createBiquadFilter()
  outdoors.type = 'lowpass'
  outdoors.connect(wall).connect(out)
  noise = audio.createBuffer(1, audio.sampleRate * 3, audio.sampleRate)
  const data = noise.getChannelData(0)
  let last = 0
  for (let i = 0; i < data.length; i++) {
    last = last * 0.96 + (Math.random() * 2 - 1) * 0.2
    data[i] = last
  }
  const wind = audio.createGain()
  const tone = audio.createBiquadFilter()
  tone.type = 'lowpass'
  tone.frequency.value = 420
  const source = audio.createBufferSource()
  source.buffer = noise
  source.loop = true
  wind.gain.value = 0
  source.connect(tone).connect(wind).connect(outdoors)
  source.start()
  // The same noise, higher and slower to turn, for rain
  const rain = audio.createGain()
  const thin = audio.createBiquadFilter()
  thin.type = 'highpass'
  thin.frequency.value = 1300
  rain.gain.value = 0
  source.connect(thin).connect(rain).connect(outdoors)
  air = { wind, tone, rain }
  level()
  indoors(inside)
  onSettings(level)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) void audio?.suspend()
    else void audio?.resume()
  })
}
const level = () => {
  if (audio) out.gain.setTargetAtTime((settings.volume / 100) ** 1.6, audio.currentTime, 0.05)
}

/** Going in at a door shuts the wind, the rain and the birds outside. */
export function indoors(on: boolean) {
  inside = on
  if (!audio) return
  outdoors.frequency.setTargetAtTime(on ? 480 : 20_000, audio.currentTime, 0.12)
  wall.gain.setTargetAtTime(on ? 0.45 : 1, audio.currentTime, 0.12)
}

/** A note that starts at once and fades */
function note(
  hz: number,
  after = 0,
  long = 0.25,
  loud = 0.2,
  type: OscillatorType = 'sine',
  to = hz,
  side = 0,
  into: AudioNode = out,
) {
  if (!audio) return
  const at = audio.currentTime + after
  const voice = audio.createOscillator()
  const gain = audio.createGain()
  voice.type = type
  voice.frequency.setValueAtTime(hz, at)
  voice.frequency.exponentialRampToValueAtTime(to, at + long)
  gain.gain.setValueAtTime(0, at)
  gain.gain.linearRampToValueAtTime(loud, at + 0.012)
  gain.gain.exponentialRampToValueAtTime(0.0008, at + long)
  if (side) {
    const pan = audio.createStereoPanner()
    pan.pan.value = side
    voice.connect(gain).connect(pan).connect(into)
  } else voice.connect(gain).connect(into)
  voice.start(at)
  voice.stop(at + long + 0.02)
}
/** A puff of noise: a footstep, a click or a splash */
function puff(
  hz: number,
  after = 0,
  long = 0.08,
  loud = 0.4,
  type: BiquadFilterType = 'bandpass',
  into: AudioNode = out,
) {
  if (!audio) return
  const at = audio.currentTime + after
  const source = audio.createBufferSource()
  source.buffer = noise
  const filter = audio.createBiquadFilter()
  filter.type = type
  filter.frequency.value = hz
  const gain = audio.createGain()
  gain.gain.setValueAtTime(loud, at)
  gain.gain.exponentialRampToValueAtTime(0.0008, at + long)
  source.connect(filter).connect(gain).connect(into)
  source.start(at, Math.random() * 2)
  source.stop(at + long + 0.02)
}

const EFFECTS = {
  step: () => puff(420 + Math.random() * 260, 0, 0.09, 0.32),
  shutter() {
    puff(3200, 0, 0.035, 1.5)
    puff(2100, 0.07, 0.05, 1.2)
  },
  found() {
    note(659, 0, 0.35, 0.13, 'triangle')
    note(880, 0.11, 0.5, 0.13, 'triangle')
  },
  gone: () => note(520, 0, 0.35, 0.12, 'triangle', 240),
  coins() {
    note(1568, 0, 0.18, 0.08)
    note(2093, 0.07, 0.35, 0.08)
  },
  good: () =>
    [523, 659, 784, 1047].forEach((hz, i) => void note(hz, i * 0.1, 0.55, 0.12, 'triangle')),
  open: () => puff(1500, 0, 0.09, 0.35),
  door() {
    puff(260, 0, 0.12, 0.9)
    note(1318, 0.05, 0.5, 0.05)
  },
  splash() {
    puff(900, 0, 0.35, 0.8)
    puff(1700, 0.06, 0.3, 0.4)
  },
  bite() {
    puff(1200, 0, 0.2, 0.7)
    note(740, 0.03, 0.14, 0.14, 'triangle')
    note(988, 0.16, 0.25, 0.14, 'triangle')
  },
  put: () => note(330, 0, 0.09, 0.12, 'triangle', 420),
} satisfies Record<string, () => void>

export function play(name: keyof typeof EFFECTS) {
  if (audio && settings.effects && settings.volume) EFFECTS[name]()
}

let next = 0
/** A bird that's really there: which one, how near from 0 to 1, and which side from −1 to 1 */
type Singer = { i: number; near: number; side: number; loud: number }
type Air = {
  sea: boolean
  night: boolean
  song: Singer | undefined
  /** How hard it's blowing and raining, from 0 to 1, and how bright the lightning is */
  wind: number
  rain: number
  flash: number
}
let struck = 0
/** The air around them: wind or waves, crickets by night, and the nearest bird that's singing. */
export function around({ sea, night, song, wind, rain, flash }: Air) {
  if (!audio || !air) return
  const { currentTime: now } = audio
  const gust = 0.6 + 0.4 * Math.sin(now * (sea ? 0.7 : 0.19)) * Math.sin(now * 0.07)
  const loud = settings.ambience ? (sea ? 0.3 + 0.4 * wind : 0.07 + 0.6 * wind) * gust : 0
  air.wind.gain.setTargetAtTime(loud, now, 0.6)
  air.tone.frequency.setTargetAtTime((sea ? 700 : 380) * (0.6 + 0.4 * gust + 0.8 * wind), now, 0.6)
  air.rain.gain.setTargetAtTime(settings.ambience ? 0.9 * rain : 0, now, 0.8)
  if (flash > 0.5 && now > struck && settings.ambience) {
    // Thunder rolls in a moment after the light
    struck = now + 5
    const after = 0.7 + Math.random() * 1.8
    for (let i = 0; i < 5; i++)
      puff(90 + Math.random() * 60, after + i * 0.32, 0.9, 1.5 / (i + 1), 'bandpass', outdoors)
  }
  // Birds and crickets keep quiet in the worst of it
  if (!settings.ambience || sea || now < next || rain > 0.75) return
  if (song) {
    // Each has its own tune, so that following one doesn't lead to another
    next = now + 1.6 + Math.random() * 2
    const own = (n: number) => ((song.i * 7919 + n * 104_729) % 997) / 997
    const hz = 1900 + own(1) * 1900
    const many = 3 + Math.floor(own(2) * 4)
    for (let n = 0; n < many; n++) {
      const from = hz * (0.8 + own(3 + n) * 0.5)
      const to = from * (own(20 + n) < 0.5 ? 1.3 : 0.75)
      note(
        from,
        n * (0.1 + own(9) * 0.09),
        0.1,
        (0.012 + 0.07 * song.near ** 2) * song.loud,
        'sine',
        to,
        song.side,
        outdoors,
      )
    }
  } else if (night) {
    next = now + 0.9 + Math.random() * 2.5
    const hz = 3900 + Math.random() * 500
    for (let i = 0; i < 4; i++) note(hz, i * 0.055, 0.04, 0.012, 'sine', hz, 0, outdoors)
  }
}
