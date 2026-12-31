import { onSettings, settings } from './settings.ts'

/** Every sound is made here as it's needed, so there are no files to load and nothing to license. */

let audio: AudioContext | undefined
let out: GainNode
let air: { wind: GainNode; tone: BiquadFilterNode } | undefined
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
  source.connect(tone).connect(wind).connect(out)
  source.start()
  air = { wind, tone }
  level()
  onSettings(level)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) void audio?.suspend()
    else void audio?.resume()
  })
}
const level = () => {
  if (audio) out.gain.setTargetAtTime((settings.volume / 100) ** 1.6, audio.currentTime, 0.05)
}

/** A note that starts at once and fades */
function note(
  hz: number,
  after = 0,
  long = 0.25,
  loud = 0.2,
  type: OscillatorType = 'sine',
  to = hz,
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
  voice.connect(gain).connect(out)
  voice.start(at)
  voice.stop(at + long + 0.02)
}
/** A puff of noise: a footstep, a click or a splash */
function puff(hz: number, after = 0, long = 0.08, loud = 0.4, type: BiquadFilterType = 'bandpass') {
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
  source.connect(filter).connect(gain).connect(out)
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
  put: () => note(330, 0, 0.09, 0.12, 'triangle', 420),
} satisfies Record<string, () => void>

export function play(name: keyof typeof EFFECTS) {
  if (audio && settings.effects && settings.volume) EFFECTS[name]()
}

let next = 0
/** The air around them: wind or waves, birds by day and crickets by night. Call it now and then. */
export function around({ sea, night, town }: { sea: boolean; night: boolean; town: boolean }) {
  if (!audio || !air) return
  const { currentTime: now } = audio
  const gust = 0.6 + 0.4 * Math.sin(now * (sea ? 0.7 : 0.19)) * Math.sin(now * 0.07)
  const loud = settings.ambience ? (sea ? 0.5 : town ? 0.16 : 0.22) * gust : 0
  air.wind.gain.setTargetAtTime(loud, now, 0.6)
  air.tone.frequency.setTargetAtTime((sea ? 700 : 380) * (0.7 + 0.5 * gust), now, 0.6)
  if (!settings.ambience || sea || now < next) return
  if (night) {
    next = now + 0.9 + Math.random() * 2.5
    const hz = 3900 + Math.random() * 500
    for (let i = 0; i < 4; i++) note(hz, i * 0.055, 0.04, 0.012)
  } else {
    next = now + 2.5 + Math.random() * (town ? 9 : 5)
    const hz = 2300 + Math.random() * 1600
    const loudness = 0.012 + Math.random() * 0.02
    const many = 2 + Math.floor(Math.random() * 5)
    for (let i = 0; i < many; i++)
      note(hz, i * 0.13, 0.09, loudness, 'sine', hz * (Math.random() < 0.5 ? 1.25 : 0.8))
  }
}
