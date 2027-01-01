import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { nameFrom } from '../play/name.ts'
import { profile, whoIs } from './profile.ts'

beforeEach(() => {
  const kept = new Map<string, string>()
  vi.stubGlobal('localStorage', {
    getItem: (name: string) => kept.get(name) ?? null,
    setItem: (name: string, value: string) => kept.set(name, value),
    removeItem: (name: string) => kept.delete(name),
  })
})
afterEach(() => vi.unstubAllGlobals())

it('tidies a name, and never cuts an emoji in half', () => {
  expect(nameFrom('  Sam\n  Fox ')).toBe('Sam Fox')
  expect(nameFrom(' \t ')).toBe('')
  expect(nameFrom('🦊'.repeat(40))).toBe('🦊'.repeat(24))
})

it('keeps the name of someone playing on their own', () => {
  expect(whoIs('')).toEqual({ name: '', own: true })
  profile.name = 'Sam'
  expect(whoIs('')).toEqual({ name: 'Sam', own: true })
  profile.forget()
  expect(profile.name).toBe('')
})

it('uses the name that came with them over one this browser has', () => {
  profile.name = 'Sam'
  expect(whoIs('Alex')).toEqual({ name: 'Alex', own: false })
})

it('takes no notice of a profile it can’t read', () => {
  for (const broken of ['{', 'null', '{"name":4}']) {
    localStorage.setItem('far-afield-profile', broken)
    expect(profile.name).toBe('')
  }
})
