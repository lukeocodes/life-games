/**
 * Gives Sam, the player in pretend Life, a game that's well under way. For development only: it
 * writes to `.saves`, which never leaves your machine. Restart the game afterwards.
 */
import { mkdirSync, readFileSync, rmSync } from 'node:fs'
import { newSave } from './src/play/save.ts'
import { looksFrom } from './src/server/play.ts'
import { createMemoryStore } from './src/server/store.ts'

const SAM = '3f0c8f3e-5a0b-4c57-9d55-0e6b1f1f6a01'
const here = import.meta.dirname
const players = JSON.parse(readFileSync(`${here}/seeds/test/players.json`, 'utf8'))
const name = process.argv[2] ?? 'well-travelled'
if (!players[name]) throw new Error(`Pick one of: ${Object.keys(players).join(', ')}`)

const file = `${here}/.saves/players.json`
mkdirSync(`${here}/.saves`, { recursive: true })
rmSync(file, { force: true })
const save = newSave(looksFrom({}, []), 'GB-ENG-T1', Date.now())
await createMemoryStore(file).keep(SAM, { ...save, ...players[name] })
console.log(`Sam is now ${name}. Start the game with "pnpm --filter @life-games/far-afield dev"`)
