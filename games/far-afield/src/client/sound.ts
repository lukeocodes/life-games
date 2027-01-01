import type { AnimalSeed } from '../seeds/types.ts'
import { type Caller, nextCaller } from './calls.ts'
import { Band, room } from './music/band.ts'
import { onSettings, settings } from './settings.ts'
import { type Take, Voices } from './voices/voice.ts'

/** Every sound is made here as it's needed, so there are no files to load and nothing to license. */

/** How loud each thing is next to the others, before the player's own sliders */
export const BASE = { music: 2.4, wind: 0.25, waves: 0.15, rain: 0.1, insects: 0.3, animals: 0.6 }

let audio: AudioContext | undefined
let out: GainNode
/** What each slider in the settings turns up and down. They all go through `out` */
let effects: GainNode
let nature: GainNode
let music: GainNode
/** Animals calling a long way off */
let animals: GainNode
/** Music steps back while a bird that's really there is singing close by */
let hush: GainNode
let band: Band | undefined
/** Everything outdoors comes through here, so that walls can muffle it */
let outdoors: BiquadFilterNode
let wall: GainNode
let inside = false
let air:
  | { wind: GainNode; tone: BiquadFilterNode; rain: GainNode; insects: GainNode; far: AudioNode }
  | undefined
let noise: AudioBuffer

/** Call it from a click, because browsers keep quiet until there's been one. */
export function wake() {
  if (audio) return level()
  try {
    audio = new AudioContext()
  } catch {
    return
  }
  out = audio.createGain()
  out.connect(audio.destination)
  effects = audio.createGain()
  nature = audio.createGain()
  music = audio.createGain()
  hush = audio.createGain()
  animals = audio.createGain()
  for (const each of [effects, nature, music]) each.connect(out)
  hush.connect(music)
  band = new Band(audio, hush)
  wall = audio.createGain()
  outdoors = audio.createBiquadFilter()
  outdoors.type = 'lowpass'
  outdoors.connect(wall).connect(nature)
  animals.connect(outdoors)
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
  const insects = audio.createGain()
  insects.gain.value = 0
  insects.connect(outdoors)
  air = { wind, tone, rain, insects, far: distance(audio, animals) }
  level()
  indoors(inside)
  onSettings(level)
  // Its own clock, so that a piece carries on while a panel's open
  setInterval(() => {
    if (settings.music && settings.volume && !document.hidden) band?.tick()
  }, 400)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) void audio?.suspend()
    else level()
  })
}

/** Wake at the first press of anything, for when they're playing without having pressed Play. */
export function wakeWhenPressed() {
  const presses = ['pointerup', 'keydown'] as const
  const press = () => {
    wake()
    // Not every key counts as a press, so keep trying until the browser lets it play
    if (audio?.state === 'running')
      for (const each of presses) window.removeEventListener(each, press, true)
  }
  for (const each of presses) window.addEventListener(each, press, true)
}

const level = () => {
  if (!audio) return
  for (const [each, percent, base] of [
    [out, settings.volume, 1],
    [effects, settings.effects, 1],
    [nature, settings.ambience, 1],
    [music, settings.music, BASE.music],
    [animals, 100, BASE.animals],
  ] as const)
    each.gain.setTargetAtTime(base * (percent / 100) ** 1.6, audio.currentTime, 0.05)
  if (!settings.music || !settings.volume) band?.stop()
  // With everything off there's nothing to work out, which saves a phone's battery
  if (settings.volume && !document.hidden) void audio.resume()
  else if (!settings.volume) void audio.suspend()
}

/** One cricket, off to one side, chirps a few times and stops. Returns how long it goes on. */
function cricket(audio: AudioContext, into: AudioNode): number {
  const hz = 3700 + Math.random() * 900
  const many = 2 + Math.floor(Math.random() * 3)
  const apart = 0.55 + Math.random() * 0.35
  const voice = audio.createOscillator()
  voice.frequency.value = hz
  const wings = audio.createGain()
  wings.gain.value = 0
  const pan = audio.createStereoPanner()
  pan.pan.value = Math.random() * 1.6 - 0.8
  const loud = 0.08 + Math.random() * 0.08
  const from = audio.currentTime + 0.1
  for (let chirp = 0; chirp < many; chirp++)
    for (let pulse = 0; pulse < 3; pulse++) {
      const at = from + chirp * apart + pulse * 0.054
      wings.gain.setValueAtTime(0, at)
      wings.gain.linearRampToValueAtTime(loud, at + 0.018)
      wings.gain.linearRampToValueAtTime(0, at + 0.036)
    }
  voice.connect(wings).connect(pan).connect(into)
  voice.start(from)
  voice.stop(from + many * apart)
  return many * apart
}

/** Anything put into this comes out dull, faint and echoing, as if it's a mile away. */
export function distance(audio: BaseAudioContext, into: AudioNode): AudioNode {
  const dull = audio.createBiquadFilter()
  dull.type = 'lowpass'
  dull.frequency.value = 1100
  const straight = audio.createGain()
  straight.gain.value = 0.16
  const back = audio.createGain()
  back.gain.value = 0.3
  dull.connect(straight).connect(into)
  back.connect(into)
  dull.connect(room(audio, back))
  return dull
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
  into: AudioNode = effects,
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
  into: AudioNode = effects,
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
  /** Leaves and twigs, pushed aside */
  brush() {
    puff(2600 + Math.random() * 900, 0, 0.16, 0.22)
    puff(1500 + Math.random() * 500, 0.08, 0.14, 0.16)
  },
  wade() {
    puff(620 + Math.random() * 200, 0, 0.3, 0.4)
    puff(1500, 0.1, 0.22, 0.14)
  },
  /** A freewheel, ticking over */
  pedal() {
    for (const after of [0, 0.07, 0.14]) puff(3600, after, 0.02, 0.16)
  },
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

/** Let someone hear what they've just turned up. */
export function sample(what: 'effects' | 'ambience' | 'music') {
  if (what === 'effects') play('coins')
  if (what === 'music') band?.soon()
  // Whoever's about, even if they've just called or it's pouring
  if (what === 'ambience') asked = true
}

let next = 0
/** When the levels were last set. A few times a second is plenty */
let setAt = -1
let callAt = 0
let chirpAt = 0
/** How loud the crickets are, which is nothing when it's cold or wet */
let chirping = 0
/** Whether they've asked to hear an animal now */
let asked = false
const called = new Map<string, number>()
const voices = new Voices()
/** Whoever's about to call, while it's being made */
let waiting: { animal: AnimalSeed; since: number } | undefined

/** A bird that's really there: which spot it's at, what it is, how near from 0 to 1, and which side from −1 to 1 */
type Singer = { i: number; animal: AnimalSeed; near: number; side: number; loud: number }
type Air = {
  sea: boolean
  night: boolean
  song: Singer | undefined
  /** How hard it's blowing and raining, from 0 to 1, and how bright the lightning is */
  wind: number
  rain: number
  flash: number
  /** In degrees Celsius. Crickets like it warm */
  heat: number
  /** Whose music it is: a map, or the town they sailed from */
  home: string
  biome: string
  /** Everything that could be calling from far away */
  callers: () => Caller[]
}
/** Play one into something that makes it sound far away. */
export function faraway(audio: BaseAudioContext, { buffer, far }: Take, into: AudioNode) {
  const gain = audio.createGain()
  gain.gain.value = far
  again(audio, buffer).connect(gain).connect(into)
}
/** The same call again, but never at quite the same pitch */
function again(audio: BaseAudioContext, buffer: AudioBuffer) {
  const voice = audio.createBufferSource()
  voice.buffer = buffer
  voice.playbackRate.value = 0.985 + Math.random() * 0.03
  voice.start()
  return voice
}

let struck = 0
/** The air around them: wind or waves, crickets, the nearest bird, and whoever's calling far off. */
export function around(here: Air) {
  if (!audio || !air) return
  const { sea, night, song, wind, rain, flash, heat } = here
  const { currentTime: now } = audio
  band?.move(here.home, here.biome, night)
  if (now - setAt > 0.25) {
    setAt = now
    const gust = 0.6 + 0.4 * Math.sin(now * (sea ? 0.7 : 0.19)) * Math.sin(now * 0.07)
    const loud = (sea ? BASE.waves * (0.3 + 0.4 * wind) : BASE.wind * (0.07 + 0.6 * wind)) * gust
    air.wind.gain.setTargetAtTime(loud, now, 0.6)
    air.tone.frequency.setTargetAtTime(
      (sea ? 700 : 380) * (0.6 + 0.4 * gust + 0.8 * wind),
      now,
      0.6,
    )
    air.rain.gain.setTargetAtTime(BASE.rain * 0.9 * rain, now, 0.8)
    const warm = sea ? 0 : Math.max(0, Math.min(1, (heat - 9) / 9))
    const loudest = here.biome === 'town' ? 0.2 : 0.5
    chirping = BASE.insects * warm * loudest * (night ? 1 : 0.4) * (1 - rain) * (1 - 0.7 * wind)
    air.insects.gain.setTargetAtTime(chirping, now, 0.5)
    hush.gain.setTargetAtTime(1 - 0.6 * (song?.near ?? 0), now, 0.8)
  }
  if (!callAt) callAt = now + 5 + Math.random() * 5
  // One thing at a time: fewer of these during a tune, and none over a bird that's close by
  const calm = band?.busy ? 2.5 : 1
  if ((now > callAt || asked) && settings.ambience && settings.volume) {
    if (asked || (rain < 0.6 && wind < 0.75 && (song?.near ?? 0) < 0.4)) {
      if (asked) called.clear()
      const caller = nextCaller(here.callers(), now, called, Math.random)
      if (caller) waiting = { animal: caller.animal, since: now }
    }
    asked = false
    callAt = now + (16 + Math.random() * 24) * calm
  }
  const call = waiting && voices.get(waiting.animal)
  if (waiting && call) {
    const { duration } = call.buffer
    called.set(waiting.animal.id, now)
    faraway(audio, call, air.far)
    callAt += duration
    // The crickets wait for it to finish
    chirpAt = Math.max(chirpAt, now + duration + 2)
    waiting = undefined
  } else if (waiting && now - waiting.since > 8) waiting = undefined
  if (now > chirpAt && settings.ambience && settings.volume) {
    const long = chirping > 0.004 ? cricket(audio, air.insects) : 0
    chirpAt = now + long + (5 + Math.random() * 9) * calm
    if (long) callAt = Math.max(callAt, now + long + 1)
  }
  if (flash > 0.5 && now > struck && settings.ambience) {
    // Thunder rolls in a moment after the light
    struck = now + 5
    const after = 0.7 + Math.random() * 1.8
    for (let i = 0; i < 5; i++)
      puff(90 + Math.random() * 60, after + i * 0.32, 0.9, 1.5 / (i + 1), 'bandpass', outdoors)
  }
  sing(audio, here)
}

/** The bird singing close by, and where the sound of it is coming from */
let singing:
  | { i: number; until: number; level: number; gain: GainNode; pan: StereoPannerNode }
  | undefined
/** How loud a bird is, from how near it is */
const nearness = ({ near, loud }: Singer) => (0.04 + 0.23 * near ** 2) * loud

/** Each bird has its own song, and it gets louder and moves across as they walk. */
function sing(audio: AudioContext, { sea, song, rain }: Air) {
  const { currentTime: now } = audio
  if (singing && now > singing.until) singing = undefined
  if (singing) {
    // It stops when they've found it or it's flown, and they can't walk away from its echo
    const still = song?.i === singing.i ? song : undefined
    singing.gain.gain.setTargetAtTime(
      still ? nearness(still) * singing.level : 0,
      now,
      still ? 0.1 : 0.15,
    )
    if (still) singing.pan.pan.setTargetAtTime(still.side, now, 0.1)
    else {
      singing = undefined
      next = now + 0.8
    }
    return
  }
  // Birds keep quiet in the worst of it
  if (!song || !settings.ambience || !settings.volume || sea || now < next || rain > 0.75) return
  const call = voices.get(song.animal)
  if (!call) return
  const voice = again(audio, call.buffer)
  const gain = audio.createGain()
  gain.gain.value = nearness(song) * call.near
  const pan = audio.createStereoPanner()
  pan.pan.value = song.side
  voice.connect(gain).connect(pan).connect(outdoors)
  const until = now + call.buffer.duration / voice.playbackRate.value
  singing = { i: song.i, until, level: call.near, gain, pan }
  next = until + 1.6 + Math.random() * 2
}
