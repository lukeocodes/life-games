import type { Voice } from './compose.ts'

/**
 * How we'd describe the music of each place, before turning it into a recipe. README.md says how
 * to write one. The game never loads these: the tests hold every recipe in `traditions.ts` to its
 * description, so the two can't drift apart.
 */
export type Brief = {
  /** Answering "how would you describe music from here?" to someone who's never heard it */
  words: string
  /** Whatever carries the tune, first, then everything else allowed to play */
  plays: [lead: Voice, ...others: Voice[]]
  /** What those stand for, so that anyone from there can say if they're wrong */
  after: string
  /** Seconds that a bar, or one time round a pattern, can last in daylight */
  bar: [least: number, most: number]
  /** The scales it can be in, as semitones from home */
  scales: number[][]
  /** What would make it sound like somewhere else, or like a joke about here */
  never: string
}

const MAJOR = [0, 2, 4, 5, 7, 9, 11]
const DORIAN = [0, 2, 3, 5, 7, 9, 10]
const MIXOLYDIAN = [0, 2, 4, 5, 7, 9, 10]
const FIVE = [0, 2, 4, 7, 9]

export const BRIEFS: Record<string, Brief> = {
  GB: {
    words:
      'Gentle and lilting, for dancing on a village green. Tunes move by step, go round in even phrases and come home at the end. As often in an old folk mode as in a major key.',
    plays: ['reed', 'drum', 'shaker', 'drone'],
    after: 'A concertina, playing the tune and its own chords.',
    bar: [1.9, 3.2],
    scales: [DORIAN, MAJOR],
    never: 'Brass bands, harpsichords or anything royal.',
  },
  'GB-SCT': {
    words:
      'Proud and wistful. A short note snaps into a long one, over a drone that never stops, with quick notes flicked in before the main ones. Five notes do most of the work.',
    plays: ['pipes', 'drone', 'drum', 'shaker'],
    after: 'Small pipes, which are played indoors and are much softer than Highland pipes.',
    bar: [2, 3.6],
    scales: [MIXOLYDIAN],
    never: 'Loud Highland pipes, or a military march.',
  },
  'GB-WLS': {
    words:
      'Warm and hymn-like. A harp has the tune and ripples round it, and a choir holds the harmony underneath. Major, with full chords that move slowly.',
    plays: ['harp', 'voices', 'drum', 'shaker', 'drone'],
    after: 'The Welsh harp, and chapel choirs.',
    bar: [1.8, 3],
    scales: [MAJOR],
    never: 'A fast jig, which would sound Irish.',
  },
  'GB-NIR': {
    words:
      'Quick on its feet even when it’s slow. A jig in threes on a whistle, full of little ornaments, over held chords and a soft drum on the main beats.',
    plays: ['flute', 'reed', 'drum', 'drone'],
    after: 'A tin whistle, a concertina and a bodhrán.',
    bar: [1.4, 2.4],
    scales: [MIXOLYDIAN, MAJOR, DORIAN],
    never: 'Marching flutes and big drums, which belong to one side.',
  },
  KE: {
    words:
      'Warm, bright and shared. One calls and the others answer, over a drum in twos and a shaker in threes that pull against each other. Melodies start high and fall, on five notes.',
    plays: ['flute', 'voices', 'drum', 'shaker'],
    after:
      'Flutes such as the Kikuyu mũtũrĩrũ and the Kalenjin ndererut, and singing in a group. Over 40 peoples live here, so this is what many of them share and not any one people’s music.',
    bar: [2, 3.2],
    scales: [FIVE],
    never: 'Film-score chanting, thunderous drums, or the Zimbabwean mbira.',
  },
  'KE-08': {
    words:
      'Circling and hypnotic. One player’s two hands lock together on a buzzing lyre, with the tune in the low strings, while bells on an ankle keep a beat in threes.',
    plays: ['lyre', 'flute', 'drum', 'bell', 'shaker', 'drone'],
    after: 'The Luo nyatiti, with its ankle bells, in its usual tuning of eight strings.',
    bar: [2.4, 3.6],
    scales: [[0, 2, 5, 7, 11]],
    never: 'Strummed chords, or a harp’s ripples.',
  },
  'KE-18': {
    words:
      'Woody and light, made for dancing in a circle. Patterns on wooden bars fit between each other, seed shakers keep time, and a flute comes in over the top.',
    plays: ['bars', 'flute', 'drum', 'shaker', 'bell', 'drone'],
    after: 'The Mijikenda marimba, chivoti flute and kayamba shaker.',
    bar: [2.5, 3.6],
    scales: [FIVE],
    never: 'Steel drums, or anything Caribbean.',
  },
  'KE-T2': {
    words:
      'Unhurried and poetic, swaying in sixes. A lute’s melody curls round close notes with one wide step between them, over a light hand drum. You can hear Arabia across the water.',
    plays: ['oud', 'flute', 'drum', 'drone'],
    after: 'Swahili taarab: the oud, the ney flute and a goblet drum.',
    bar: [2.6, 3.8],
    scales: [[0, 1, 4, 5, 7, 8, 10]],
    never: 'Snake-charmer tunes or belly-dance beats.',
  },
}
