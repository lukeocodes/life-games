import { expect, it } from 'vitest'
import { ACTIONS, FIXED, rebind, settingsFrom } from './settings'

it('starts with a different key for everything', () => {
  const { keys } = settingsFrom(null)
  expect(new Set(Object.values(keys)).size).toBe(ACTIONS.length)
  for (const key of Object.values(keys)) expect(FIXED).not.toContain(key)
})

it('swaps keys, so nothing is left without one', () => {
  const { keys } = settingsFrom(null)
  const next = rebind(keys, 'camera', 'KeyB')
  expect(next).toMatchObject({ camera: 'KeyB', binoculars: 'KeyC' })
  expect(rebind(keys, 'camera', 'KeyX')).toMatchObject({ camera: 'KeyX', binoculars: 'KeyB' })
})

it('keeps what was set, and ignores what makes no sense', () => {
  const kept = settingsFrom(
    '{"volume":20,"arrow":"yes","run":true,"keys":{"camera":"KeyX","fly":"KeyV"}}',
  )
  expect(kept).toMatchObject({ volume: 20, arrow: true })
  expect(kept).not.toHaveProperty('run')
  expect(kept.keys).toMatchObject({ camera: 'KeyX', use: 'KeyE' })
  expect(kept.keys).not.toHaveProperty('fly')
  expect(settingsFrom('not json').volume).toBe(60)
})

it('sounds that used to be on or off keep how they were', () => {
  const kept = settingsFrom('{"effects":false,"ambience":true}')
  expect([kept.effects, kept.ambience]).toEqual([0, 100])
  expect(settingsFrom('{"music":0,"ambience":35}')).toMatchObject({ music: 0, ambience: 35 })
})

it('the switch to run cooler becomes the low graphics quality', () => {
  expect(settingsFrom('{"cool":true}').quality).toBe(2)
  expect(settingsFrom('{"cool":false}').quality).toBe(0)
  expect(settingsFrom('{"cool":true,"quality":4}').quality).toBe(4)
})
