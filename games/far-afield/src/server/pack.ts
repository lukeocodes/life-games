import { isDeepStrictEqual } from 'node:util'
import { brotliCompressSync, brotliDecompressSync } from 'node:zlib'
import type { Looks, Photo, Snapped } from '../play/save.ts'

/**
 * Many photos in very little room, with everything that drawing them again needs. Each kind of
 * value goes in a list of its own, without a label, as the difference from one near it. That makes
 * most of them tiny, and many of them the same.
 *
 * `who` is left out, because only photos taken lately are compared. When a photo was taken is kept
 * to the second.
 */

/** Goes in front of each pack. If how they're packed changes, change this, and still read old ones. */
const VERSION = '1:'

/** The game's clock, in hundredths of an hour */
const DAY = 2400
const YEAR = 365 * DAY
/** Animals' spots line up with the map's tiles */
const TILE = 32

/**
 * Writes values, or reads them back. Whoever calls it does the same things in the same order both
 * ways, so what's written and what's read can't disagree.
 */
type Tape = {
  number(list: string, value: number | undefined): number
  /** Text that's likely to come up again */
  word(list: string, value: string | undefined): string
}

/** Any whole number, with small ones in one byte */
function putNumber(bytes: number[], value: number) {
  if (!Number.isSafeInteger(value) || Math.abs(value) > 2 ** 50) throw new Error('Not packable')
  let left = value < 0 ? -value * 2 - 1 : value * 2
  for (; left > 127; left = Math.floor(left / 128)) bytes.push((left % 128) + 128)
  bytes.push(left)
}

function readerOf(bytes: Uint8Array) {
  let at = 0
  return {
    number(): number {
      for (let n = 0, by = 1; ; by *= 128) {
        const byte = bytes[at++]
        if (byte === undefined) throw new Error('A pack of photos is cut short')
        n += (byte % 128) * by
        if (byte < 128) return n % 2 ? -(n + 1) / 2 : n / 2
      }
    },
    bytes(long: number) {
      at += long
      return bytes.subarray(at - long, at)
    },
  }
}

/** Every value in a photo, to or from the tape. `last` is the photo before it. */
function each(tape: Tape, last: Photo | undefined, photo?: Photo): Photo {
  const { number, word } = tape
  const near = (list: string, value: number | undefined, to: number) =>
    number(list, value === undefined ? undefined : value - to) + to
  const tenths = (list: string, value: number | undefined, to: number) =>
    near(list, value === undefined ? undefined : Math.round(value * 10), to * 10) / 10

  const n = near('n', photo?.n, (last?.n ?? 0) + 1)
  const second = near(
    'at',
    photo && Math.round(photo.at / 1000),
    Math.round((last?.at ?? 0) / 1000),
  )
  // The game's clock keeps pace with the real one, except when someone waits
  const pace = (at: number) => Math.round(at / 600)
  const was = last ? clockOf(last) - pace(last.at) : 0
  const clock = near('clock', photo && clockOf(photo), was + pace(second * 1000))
  const day = Math.floor((((clock % YEAR) + YEAR) % YEAR) / DAY)
  const flags = number(
    'flags',
    photo &&
      Number(photo.film) +
        2 * Number(photo.portrait ?? false) +
        4 * Number(Boolean(photo.from)) +
        8 * Number(Boolean(photo.fish)) +
        16 * Number(Boolean(photo.fish?.at)) +
        32 * Number(Boolean(photo.land)),
  )
  const has = (flag: number) => (flags & flag) > 0
  const map = word('map', photo?.map)
  const land = has(32) ? number('land', photo?.land) : 0
  const camera = word('camera', photo?.camera)

  const many = number('seen', photo?.seen.length)
  const seen: Snapped[] = []
  for (let i = 0; i < many; i++) {
    const one = photo?.seen[i]
    const along = (list: string, value: number | undefined) =>
      number(list, value === undefined ? undefined : Math.floor(value / TILE)) * TILE +
      number(
        `${list} rest`,
        value === undefined ? undefined : value - Math.floor(value / TILE) * TILE,
      )
    seen.push({
      id: word('id', one?.id),
      many: number('many', one?.many),
      points: number('points', one?.points),
      stars: number('stars', one?.stars) as Snapped['stars'],
      seed: number('seed', one?.seed),
      spot: [word('kind', one?.spot[0]), along('right', one?.spot[1]), along('down', one?.spot[2])],
    })
  }
  const [, right = 0, down = 0] = seen[0]?.spot ?? []
  const sum = seen.reduce((total, { points }) => total + points, 0)
  return {
    n,
    at: second * 1000,
    map,
    ...(land ? { land } : {}),
    day: day || 365,
    hour: (((clock % DAY) + DAY) % DAY) / 100,
    x: tenths('x', photo?.x, right),
    y: tenths('y', photo?.y, down),
    w: tenths('w', photo?.w, 0),
    ...(has(2) ? { portrait: true as const } : {}),
    ...(has(4)
      ? { from: [near('from x', photo?.from?.[0], right), near('from y', photo?.from?.[1], down)] }
      : {}),
    camera,
    film: has(1),
    seen,
    points: near('sum', photo?.points, sum),
    ...(has(8)
      ? {
          fish: {
            cm: number('cm', photo?.fish?.cm),
            looks: JSON.parse(word('looks', photo && JSON.stringify(photo.fish?.looks))) as Looks,
            ...(has(16)
              ? {
                  at: [
                    near('at x', photo?.fish?.at?.[0], right),
                    near('at y', photo?.fish?.at?.[1], down),
                  ],
                }
              : {}),
          },
        }
      : {}),
  }
}

const clockOf = ({ day, hour }: Photo) => day * DAY + Math.round(hour * 100)

function write(photos: Photo[]): string {
  const words = new Map<string, number>()
  const lists = new Map<string, number[]>()
  const number = (list: string, value = 0) => {
    const bytes = lists.get(list) ?? []
    lists.set(list, bytes)
    putNumber(bytes, value)
    return value
  }
  const word = (list: string, value = '') => {
    if (!words.has(value)) words.set(value, words.size)
    number(list, words.get(value))
    return value
  }
  let last: Photo | undefined
  for (const photo of photos) last = each({ number, word }, last, photo)
  const text = new TextEncoder().encode(JSON.stringify([[...words.keys()], [...lists.keys()]]))
  const all: number[] = []
  putNumber(all, photos.length)
  putNumber(all, text.length)
  putNumber(all, lists.size)
  for (const bytes of lists.values()) putNumber(all, bytes.length)
  const parts = [Uint8Array.from(all), text, ...[...lists.values()].map((b) => Uint8Array.from(b))]
  return VERSION + brotliCompressSync(Buffer.concat(parts)).toString('base64')
}

export function unpack(pack: string): Photo[] {
  if (!pack.startsWith(VERSION)) throw new Error('Packed by a newer version of the game')
  const read = readerOf(brotliDecompressSync(Buffer.from(pack.slice(VERSION.length), 'base64')))
  const many = read.number()
  const long = read.number()
  const lengths: number[] = []
  const names = read.number()
  for (let i = 0; i < names; i++) lengths.push(read.number())
  const [words, lists] = JSON.parse(new TextDecoder().decode(read.bytes(long))) as string[][]
  const readers = new Map(
    lengths.map((length, i) => [lists?.[i], readerOf(read.bytes(length))] as const),
  )
  const number = (list: string) => readers.get(list)?.number() ?? 0
  const word = (list: string) => words?.[number(list)] ?? ''
  const photos: Photo[] = []
  for (let i = 0; i < many; i++) photos.push(each({ number, word }, photos.at(-1)))
  return photos
}

/** A photo as a pack gives it back, so that what's lost is only what's meant to be */
const kept = ({ who: _, ...photo }: Photo): Photo => ({
  ...photo,
  at: Math.round(photo.at / 1000) * 1000,
})

/**
 * Pack some photos. They're all read back and compared, and any that would come out different are
 * left out, for the caller to keep as they are.
 */
export function pack(photos: Photo[]): { pack: string; packed: Photo[] } | undefined {
  const packed = [...photos].sort((a, b) => a.n - b.n)
  const whole = tryPack(packed)
  if (whole) return { pack: whole, packed }
  const some = packed.filter((photo) => tryPack([photo]))
  const rest = some.length ? tryPack(some) : undefined
  return rest ? { pack: rest, packed: some } : undefined
}

function tryPack(photos: Photo[]): string | undefined {
  try {
    const pack = write(photos)
    if (isDeepStrictEqual(unpack(pack), photos.map(kept))) return pack
  } catch {}
  return
}
