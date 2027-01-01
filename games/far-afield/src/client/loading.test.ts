import { afterEach, expect, it, vi } from 'vitest'
import { getFile, meter } from './loading.ts'

afterEach(() => vi.unstubAllGlobals())

it('fills up as pieces land, and is only full when it’s told that everything’s ready', () => {
  const shown: number[] = []
  const { came, done } = meter(200, (part) => shown.push(part))
  came(50)
  came(100)
  came(80)
  done()
  expect(shown).toEqual([0.25, 0.75, 0.99, 1])
})

it('counts every byte of a file, and still reads it', async () => {
  const text = JSON.stringify({ name: 'São Tomé', many: 'x'.repeat(5000) })
  vi.stubGlobal('fetch', async () => new Response(text))
  let bytes = 0
  const file = await getFile<{ name: string }>('world', (more) => (bytes += more))
  expect(file.name).toBe('São Tomé')
  expect(bytes).toBe(new TextEncoder().encode(text).length)
})

it('says when a file isn’t there', async () => {
  vi.stubGlobal('fetch', async () => new Response('', { status: 404 }))
  await expect(getFile('world')).rejects.toThrow('world')
})
