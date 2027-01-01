/**
 * Puts descriptions of animals' calls into `seeds/base/sounds.csv`, with their pitch corrected from
 * recordings where there are clear ones. See README.md, which is beside this.
 *
 *     node add.ts described.json [measured.json]
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { parseCsv } from '../../src/seeds/read.ts'

/** What someone, or an AI, writes for an animal */
type Described = {
  id: string
  silent?: boolean
  call: string
  phrase: {
    hz: number[]
    ms: number
    gap?: number
    loud?: number
    repeat?: number
    flutter?: number
  }[]
  base: number
  times: number
  rest?: number
  pure: number
  rough: number
  varies?: boolean
  sure: number
  far?: number
}
/** What `measure.py` finds: the pitch, how far it stands out, and how many recordings had it */
type Measured = { hz: number; clear: number; n: number }

const [described = '', measured] = process.argv.slice(2)
const read = (path: string) => JSON.parse(readFileSync(path, 'utf8'))
const real: Record<string, Measured> = measured ? read(measured) : {}
const FILE = `${import.meta.dirname}/../../seeds/base/sounds.csv`
const COLUMNS = 'id,call,notes,base,times,rest,pure,rough,varies,far,pitch'.split(',')
const rows = new Map(parseCsv(readFileSync(FILE, 'utf8')).map((row) => [row.id ?? '', row]))

/** The pitch of it on the whole */
function middleOf({ phrase }: Described) {
  let sum = 0
  let all = 0
  for (const { hz, ms, loud = 1, repeat = 1 } of phrase) {
    const weight = ms * loud * repeat
    sum += (weight * hz.reduce((a, b) => a + Math.log2(b), 0)) / hz.length
    all += weight
  }
  return 2 ** (sum / all)
}

const counts = { described: 0, measured: 0, check: 0, silent: 0 }
for (const one of read(described) as Described[]) {
  if (one.silent) {
    rows.delete(one.id)
    counts.silent++
    continue
  }
  let by = 1
  let pitch: keyof typeof counts = 'described'
  const heard = real[one.id]
  // A rumble under something that's known to be high is the wind, or a road
  const rumble = heard && heard.hz < 300 && middleOf(one) > heard.hz * 2
  if (heard && !rumble && heard.clear >= 3 && heard.n >= 5) {
    by = heard.hz / middleOf(one)
    pitch = 'measured'
    // Too far apart, and they're of different calls, or one's the wind. It takes more to overrule
    // a description that's sure of itself
    if (Math.abs(Math.log2(by)) > (one.sure >= 0.8 ? 0.5 : 1)) {
      by = 1
      pitch = 'check'
    }
  }
  counts[pitch]++
  const notes = one.phrase.map(({ hz, ms, gap = 0, loud = 1, repeat = 1, flutter = 0 }) =>
    [
      hz.map((each) => Math.round(Math.min(14_000, each * by))).join('-'),
      `:${Math.round(ms)}+${Math.round(gap)}`,
      repeat > 1 ? `x${repeat}` : '',
      loud < 1 ? `*${Number(loud.toFixed(2))}` : '',
      flutter > 0 ? `~${Math.round(flutter)}` : '',
    ].join(''),
  )
  rows.set(one.id, {
    id: one.id,
    call: one.call,
    notes: notes.join(' '),
    base: `${Math.round(one.base * by)}`,
    times: `${one.times}`,
    rest: `${Math.round(one.rest ?? 0)}`,
    pure: `${one.pure}`,
    rough: `${one.rough}`,
    varies: one.varies ? 'yes' : '',
    far: one.far ? `${one.far}` : (rows.get(one.id)?.far ?? ''),
    pitch,
  })
}
const cell = (text = '') => (/[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text)
const lines = [...rows.values()]
  .sort((a, b) => ((a.id ?? '') < (b.id ?? '') ? -1 : 1))
  .map((row) => COLUMNS.map((name) => cell(row[name])).join(','))
writeFileSync(FILE, `${[COLUMNS.join(','), ...lines].join('\n')}\n`)
console.log(counts)
