import { expect, it } from 'vitest'
import { ACTIONS, ariaKey, isFixed, rebind, second, settingsFrom } from './settings'

it('starts with a different key for everything', () => {
  const { keys } = settingsFrom(null)
  const given = Object.values(keys).filter(Boolean)
  expect(new Set(given).size).toBe(given.length)
  for (const { id } of ACTIONS) expect(keys[id], id).toBeTruthy()
  for (const key of given) expect(isFixed(key), key).toBe(false)
})

it('swaps keys, so nothing is left without one', () => {
  const { keys } = settingsFrom(null)
  const next = rebind(keys, 'camera', 'KeyB')
  expect(next).toMatchObject({ camera: 'KeyB', binoculars: 'KeyC' })
  expect(rebind(keys, 'camera', 'KeyX')).toMatchObject({ camera: 'KeyX', binoculars: 'KeyB' })
  // Arrows, Enter and Escape can be changed like any other
  expect(rebind(keys, 'menu', 'Enter')).toMatchObject({ menu: 'Enter', [second('use')]: 'Escape' })
})

it('gives something a second key, but never takes the only one something else has', () => {
  const { keys } = settingsFrom(null)
  expect(rebind(keys, second('camera'), 'F2')).toMatchObject({ camera: 'KeyC', 'camera:2': 'F2' })
  expect(rebind(keys, second('camera'), 'KeyB')).toBeUndefined()
  expect(rebind(keys, second('camera'), 'Enter')).toMatchObject({
    'camera:2': 'Enter',
    'use:2': '',
  })
})

it('leaves their keys alone when something new starts with one of them', () => {
  const { keys } = settingsFrom('{"keys":{"camera":"KeyX","fish":"ArrowUp"}}')
  expect(keys).toMatchObject({ camera: 'KeyX', fish: 'ArrowUp', up: 'KeyW', 'up:2': '' })
  expect(keys.labels).toBeTruthy()
  const given = Object.values(keys).filter(Boolean)
  expect(new Set(given).size).toBe(given.length)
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

it('names keys as a screen reader expects them', () => {
  const codes = ['KeyE', 'Escape', 'Backspace', 'Equal', 'Minus', 'BracketLeft', 'ShiftLeft']
  expect(codes.map(ariaKey)).toEqual(['E', 'Escape', 'Backspace', '=', '-', '[', 'Shift'])
  expect(['ArrowLeft', 'Space', 'PageUp', 'Digit1', 'NumpadAdd'].map(ariaKey)).toEqual([
    'ArrowLeft',
    'Space',
    'PageUp',
    '1',
    'Plus',
  ])
})
