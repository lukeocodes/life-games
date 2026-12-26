import { expect, it } from 'vitest'
import { createSealer } from './seal'

const sealer = createSealer('x'.repeat(32))
const later = Date.now() + 60_000

it('opens what it sealed, for the same purpose, until it runs out', async () => {
  const note = await sealer.seal('session', { name: 'Zoë' }, later)
  expect(await sealer.open('session', note)).toEqual({ name: 'Zoë' })
  expect(await sealer.open('deal', note)).toBeUndefined()
  expect(await sealer.open('session', note, later)).toBeUndefined()
})

it('refuses a note that was changed, or sealed with another secret', async () => {
  const note = await sealer.seal('session', 1, later)
  const middle = Math.floor(note.length / 2)
  const changed =
    note.slice(0, middle) + (note[middle] === 'A' ? 'B' : 'A') + note.slice(middle + 1)
  expect(await sealer.open('session', changed)).toBeUndefined()
  expect(await createSealer('y'.repeat(32)).open('session', note)).toBeUndefined()
  for (const nonsense of ['', '.', 'a.b', '%']) {
    expect(await sealer.open('session', nonsense)).toBeUndefined()
  }
})

it('needs a long enough secret', () => {
  expect(() => createSealer('short')).toThrow()
})
