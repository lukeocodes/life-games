import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { readSeeds } from '../seeds/read.ts'

const game = `${import.meta.dirname}/../..`
type Picture = { src: string; sizes: string; type: string }
const manifest: { icons: Picture[]; screenshots: Picture[] } = JSON.parse(
  readFileSync(`${game}/public/site.webmanifest`, 'utf8'),
)

test('every picture in the manifest is there, at the size it says', () => {
  for (const { src, sizes, type } of [...manifest.icons, ...manifest.screenshots]) {
    const file = `${game}/public${src}`
    expect(existsSync(file), src).toBe(true)
    if (type !== 'image/png') continue
    const bytes = readFileSync(file)
    expect(`${bytes.readUInt32BE(16)}x${bytes.readUInt32BE(20)}`, src).toBe(sizes)
  }
})

test('every achievement has a badge', () => {
  const badges = readdirSync(`${game}/src/client/badges`)
  for (const { id } of readSeeds().achievements) expect(badges).toContain(`${id}.webp`)
  expect(badges).toContain('locked.webp')
  expect(badges).toContain('earned.webp')
})
