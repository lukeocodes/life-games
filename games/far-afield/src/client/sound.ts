import { CALLS, type Call, call, nextCaller } from './calls.ts'
import { Band, room } from './music/band.ts'
import { onSettings, settings } from './settings.ts'

/** Every sound is made here as it's needed, so there are no files to load and nothing to license. */

/** How loud each thing is next to the others, before the player's own sliders */
export const BASE = { music: 2.4, wind: 0.4, waves: 0.3, rain: 0.2, insects: 1, animals: 1 }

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
  air = { wind, tone, rain, insects: insects(audio), far: distance(audio, animals) }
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

/** Crickets, each with its own note and its own time, on a loop that's played twice at once */
function insects(audio: AudioContext): GainNode {
  const rate = 24_000
  const loop = audio.createBuffer(1, rate * 7, rate)
  const data = loop.getChannelData(0)
  for (let each = 0; each < 6; each++) {
    const hz = 3700 + each * 170 + Math.random() * 90
    // A whole number of chirps, so the loop has no seam
    const chirps = 6 + each * 2
    const loud = 0.16 / (1 + each * 0.4)
    for (let n = 0; n < chirps * 4; n++) {
      if (n % 4 === 3) continue
      const from = Math.floor(((Math.floor(n / 4) + 0.2) / chirps) * data.length + (n % 4) * 1300)
      for (let i = 0; i < 850; i++) {
        const at = (from + i) % data.length
        data[at] =
          (data[at] as number) +
          loud * Math.sin((2 * Math.PI * hz * i) / rate) * Math.sin((Math.PI * i) / 850)
      }
    }
  }
  const all = audio.createGain()
  all.gain.value = 0
  for (const side of [-0.7, 0.7]) {
    const source = audio.createBufferSource()
    source.buffer = loop
    source.loop = true
    source.playbackRate.value = side < 0 ? 1 : 0.937
    const pan = audio.createStereoPanner()
    pan.pan.value = side
    source.connect(pan).connect(all)
    source.start()
  }
  all.connect(outdoors)
  return all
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
/** Whether they've asked to hear an animal now */
let asked = false
const called = new Map<string, number>()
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
  /** In degrees Celsius. Crickets like it warm */
  heat: number
  /** Whose music it is: a map, or the town they sailed from */
  home: string
  biome: string
  /** Everything that could be calling from far away */
  callers: () => string[]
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
    const chirping =
      BASE.insects * warm * loudest * (night ? 1 : 0.4) * (1 - rain) * (1 - 0.7 * wind)
    air.insects.gain.setTargetAtTime(chirping, now, 2)
    hush.gain.setTargetAtTime(1 - 0.6 * (song?.near ?? 0), now, 0.8)
  }
  if (!callAt) callAt = now + 5 + Math.random() * 5
  if ((now > callAt || asked) && settings.ambience && settings.volume) {
    if (asked || (rain < 0.6 && wind < 0.75)) {
      if (asked) called.clear()
      const id = nextCaller(here.callers(), now, called, Math.random)
      if (id) {
        called.set(id, now)
        call(audio, CALLS[id] as Call, noise, air.far, now + 0.1)
      }
    }
    asked = false
    callAt = now + 14 + Math.random() * 20
  }
  if (flash > 0.5 && now > struck && settings.ambience) {
    // Thunder rolls in a moment after the light
    struck = now + 5
    const after = 0.7 + Math.random() * 1.8
    for (let i = 0; i < 5; i++)
      puff(90 + Math.random() * 60, after + i * 0.32, 0.9, 1.5 / (i + 1), 'bandpass', outdoors)
  }
  // Birds keep quiet in the worst of it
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
  }
}
