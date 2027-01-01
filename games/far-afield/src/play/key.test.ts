import { expect, it } from 'vitest'
import { idOf, makeKey, readKey } from './key.ts'

it('makes keys that are easy to write down, and never the same twice', () => {
  const key = makeKey()
  expect(key).toMatch(/^([0-9A-HJKMNP-TV-Z]{5}-){3}[0-9A-HJKMNP-TV-Z]{5}$/)
  expect(makeKey()).not.toBe(key)
  expect(readKey(key)).toBe(key)
})

it('reads a key however it was typed', () => {
  expect(readKey(' 7kq2m xw4rt9bhce-ozlva ')).toBe('7KQ2M-XW4RT-9BHCE-0Z1VA')
  for (const wrong of ['', '7KQ2M', '7KQ2M-XW4RT-9BHCE-0Z1V!', '7KQ2M-XW4RT-9BHCE-0Z1VAA'])
    expect(readKey(wrong), wrong).toBeUndefined()
})

it('works out the same id every time, which doesn’t give the key away', async () => {
  const key = '7KQ2M-XW4RT-9BHCE-0Z1VA'
  // Saves are kept under these, so they can never change
  expect(await idOf(key)).toBe('guest-24196468ae26e2be2a71795d1b3df0fc')
  expect(await idOf(makeKey())).not.toBe(await idOf(key))
})
