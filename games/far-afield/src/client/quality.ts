import { change, keep, settings } from './settings.ts'

/** How much work goes into each picture. Less is softer and plainer, and keeps a phone cooler. */
export type Quality = {
  name: string
  /** What someone choosing it should know */
  words: string
  /** The most dots for each pixel */
  dots: number
  /** The most pictures a second, while they're doing something and while there's only the wind to watch */
  busy: number
  quiet: number
  /** The most pieces a plant is cut into to bend in the wind. With none, it stands still */
  cuts: number
  /** How long the shadows of what stands still are kept, in milliseconds */
  shadows: number
  /** Whether street lamps throw shadows */
  lamps: boolean
  /** How much falls, next to what's normal for the weather */
  falling: number
  /** Whether fog comes in banks, or as one even haze */
  banks: boolean
  /** How many of the small plants on the ground are drawn, out of 100. None of them matter to the game */
  lush: number
}

const LEVELS: readonly [Quality, Quality, Quality, Quality, Quality] = [
  {
    name: 'Lowest',
    words: 'Coolest, and easiest on the battery. Softer and less smooth, with still plants.',
    dots: 1,
    busy: 30,
    quiet: 12,
    cuts: 0,
    shadows: 1000,
    lamps: false,
    falling: 0.3,
    banks: false,
    lush: 30,
  },
  {
    name: 'Low',
    words: 'Runs cool. Less smooth, with fewer small plants and lighter rain and snow.',
    dots: 1.5,
    busy: 30,
    quiet: 20,
    cuts: 2,
    shadows: 150,
    lamps: true,
    falling: 0.6,
    banks: true,
    lush: 65,
  },
  {
    name: 'Medium',
    words: 'Smooth, with all the plants, and a little softer.',
    dots: 1.5,
    busy: 60,
    quiet: 20,
    cuts: 3,
    shadows: 120,
    lamps: true,
    falling: 0.8,
    banks: true,
    lush: 100,
  },
  {
    name: 'High',
    words: 'Smooth and sharp, with everything drawn.',
    dots: 2,
    busy: 60,
    quiet: 30,
    cuts: 4,
    shadows: 90,
    lamps: true,
    falling: 1,
    banks: true,
    lush: 100,
  },
  {
    name: 'Highest',
    words: 'As sharp as the screen, with heavier rain and snow. Phones get hot.',
    dots: 3,
    busy: 60,
    quiet: 60,
    cuts: 6,
    shadows: 45,
    lamps: true,
    falling: 1.5,
    banks: true,
    lush: 100,
  },
]
export const MOST = LEVELS.length
export const levelOf = (level: number) =>
  LEVELS[Math.max(1, Math.min(MOST, Math.round(level))) - 1] as Quality

/** What photos are drawn at, whatever they've set, so that everyone sees the same one */
export const FULL = levelOf(4)

/** What a browser says about what it runs on. Safari never tells the memory, and hides how many cores. */
export type Device = { touch: boolean; cores?: number | undefined; memory?: number | undefined }

/** Where to start. Phones are quick enough for more, but they've no fan, so they get hot. */
export function guess({ touch, cores = 8, memory }: Device): number {
  if (touch) return memory && (memory < 4 || cores <= 4) ? 2 : 3
  if (cores <= 2 || (memory && memory <= 2)) return 2
  return cores <= 4 || (memory && memory <= 4) ? 3 : 4
}

const device = (): Device => ({
  touch: matchMedia('(pointer: coarse)').matches,
  cores: navigator.hardwareConcurrency,
  memory: (navigator as { deviceMemory?: number }).deviceMemory,
})

/**
 * How low the game has turned itself down on this device, and when. It's kept so that it needn't
 * struggle again each time it's opened, but only for a day, because a phone that was hot cools down.
 */
const KEY = 'far-afield-quality'
const DAY = 24 * 60 * 60 * 1000
export function turnedTo(kept: string | null, now: number): number {
  const [low, at] = (kept ?? '').split('@').map(Number)
  return low && at && now - at < DAY ? low : MOST
}
let turned = turnedTo(keep.get(KEY), Date.now())
let start: number | undefined

/** The level in use, from 1 to 5: theirs if they've set one, and otherwise the game's own choice */
export function level(): number {
  if (settings.quality) return settings.quality
  start ??= guess(device())
  return Math.min(start, turned)
}
export const quality = () => levelOf(level())

/** Let the game choose again, from the start */
export function chooseForMe() {
  turned = MOST
  keep.remove(KEY)
  change({ quality: 0 })
}

/** One level lower, if it's the game's choice and there is one. Says whether it did. */
export function turnDown(): boolean {
  const now = level()
  if (settings.quality || now <= 1) return false
  turned = now - 1
  keep.set(KEY, `${turned}@${Date.now()}`)
  // So that everything that follows the settings looks again
  change({})
  return true
}

/** How long it watches before it makes up its mind, in milliseconds, and how many times running */
const WATCH = 4000
const TIMES = 2
/** How many of the screen's own frames it goes by */
const FRAMES = 12

/**
 * Watches how far apart pictures come while someone's walking. One slow moment means nothing, such as
 * when a new part of the map is drawn, so it takes a while of them.
 */
export class Pace {
  private spent = 0
  private many = 0
  private late = 0
  private slow = 0
  private seen = 0
  private drew = true
  /** How long the screen's last few frames were, when nothing was drawn to hold them up */
  private readonly frames: number[] = []

  /**
   * Hear about every frame, whether it was drawn or not. Low Power Mode shows a page half as many as
   * usual, and drawing less wouldn't bring any back, so those pictures aren't late.
   */
  frame(now: number) {
    if (!this.drew) this.frames.unshift(now - this.seen)
    this.frames.length = Math.min(this.frames.length, FRAMES)
    this.seen = now
    this.drew = false
  }

  /** Call it when this frame's being drawn, because that can hold up the next. */
  draws() {
    this.drew = true
  }

  /** How long each of the screen's frames is, leaving out any that were held up */
  private get usual(): number {
    if (this.frames.length < FRAMES) return 0
    return this.frames.toSorted((a, b) => a - b)[FRAMES / 4] ?? 0
  }

  /** Count the time since the last picture, and say whether the device can't keep up. */
  isStruggling(gap: number, wanted: number): boolean {
    // They were away, or a map was loading
    if (gap > 400) return false
    this.spent += gap
    this.many++
    if (gap > Math.max(1000 / wanted, this.usual) * 1.6) this.late++
    if (this.spent < WATCH) return false
    this.slow = this.late > this.many * 0.3 ? this.slow + 1 : 0
    this.spent = this.many = this.late = 0
    if (this.slow < TIMES) return false
    this.slow = 0
    return true
  }
}
