/**
 * Puts the base data in the seeds into the database that DATABASE_URL names, without a build.
 * Players get it from their loading screen, within about five minutes. It's for facts, prices and
 * words. A release of the game adds
 * its own the first time, so this is also how to go back to data from before.
 */
import { readFileSync } from 'node:fs'
import { neon } from '@neondatabase/serverless'
import { releaseOf } from './src/base.ts'
import { baseFiles } from './src/seeds/plugin.ts'
import { readSeeds } from './src/seeds/read.ts'
import { addRelease } from './src/server/bases.ts'
import { makingTables } from './src/server/postgres.ts'

const address = process.env.DATABASE_URL
if (!address) throw new Error('Set DATABASE_URL to the database to publish to')
const sql = neon(address)
const schema = readFileSync(`${import.meta.dirname}/schema.sql`, 'utf8')
const files = baseFiles(readSeeds())
const { name } = await releaseOf(files)
const isNew = await addRelease(
  makingTables((text, values) => sql.query(text, values), schema),
  files,
  true,
)
console.log(isNew ? `Published ${name}.` : `${name} is the latest already, so nothing changed.`)
