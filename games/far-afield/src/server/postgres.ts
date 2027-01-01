import type { Photo, Save } from '../play/save.ts'
import type { Checked } from './check.ts'
import { pack, unpack } from './pack.ts'
import type { Listed, Ranked, Standing, Store } from './store.ts'

/** Runs one statement and gives its rows */
export type Query = (text: string, values: unknown[]) => Promise<Record<string, unknown>[]>

export type PostgresStore = Store & {
  /** Take in a whole game from another store, all or nothing, unless they already have one */
  bring(player: string, save: Save, photos: Photo[]): Promise<void>
}

/** How many photos go in a pack. Bigger ones save little more, and take longer to look inside */
const PACK = 128
/** Which pack a photo belongs in. They're in the same table, with numbers that no photo has */
const packOf = (n: number) => -Math.ceil(n / PACK)
type PhotoRow = { n: number; photo: Photo | { pack: string } }
const isPack = (photo: PhotoRow['photo']): photo is { pack: string } => 'pack' in photo

/**
 * Makes any tables that are missing, the first time something needs one. So a release that wants a
 * new table can go live without anyone having to do anything to the database first.
 */
export function makingTables(query: Query, schema: string): Query {
  let making: Promise<void> | undefined
  const make = async () => {
    for (const statement of schema.split(/;\s*$/m))
      if (statement.replace(/^--.*$/gm, '').trim()) await query(statement, [])
  }
  return async (text, values) => {
    try {
      return await query(text, values)
    } catch (error) {
      if (!LACKING.includes((error as { code?: string }).code ?? '')) throw error
      making ??= make()
      // If another copy of the server was making them too, they're there now
      await making.catch((problem) => console.error(problem))
      making = undefined
      return query(text, values)
    }
  }
}
/** What Postgres says when there's no such table, or no such column */
const LACKING = ['42P01', '42703']

/** How many saves to remember */
const REMEMBERED = 100
/** Where a new save's versions start. The time, so a game that's begun again never repeats one */
const FIRST = '(extract(epoch from clock_timestamp()) * 1000)::bigint'

/**
 * Saves in Postgres, in the tables that schema.sql makes. It remembers the saves it used last, and
 * only asks for one again if it has changed since, because what a database sends out is limited.
 *
 * Each photo has a row to itself until there's a pack's worth, and then they share one.
 */
export function createPostgresStore(query: Query): PostgresStore {
  const known = new Map<string, { version: string; save: string }>()
  function remember(player: string, version: string, save: string) {
    known.delete(player)
    known.set(player, { version, save })
    for (const old of known.keys()) {
      if (known.size <= REMEMBERED) break
      known.delete(old)
    }
  }

  /** Pack every photo up to this number that isn't yet. Nothing goes until its pack is in. */
  async function packUpTo(player: string, last: number) {
    const loose = (await query(
      'select n, photo from photos where player = $1 and n between 1 and $2 order by n',
      [player, last],
    )) as PhotoRow[]
    const groups = new Map<number, PhotoRow[]>()
    for (const row of loose) groups.set(packOf(row.n), [...(groups.get(packOf(row.n)) ?? []), row])
    // Asked for after the photos, so if something else has just packed some, this has them
    const before = await rowsOf(player, [...groups.keys()])
    for (const [n, rows] of groups) {
      const photos = new Map<number, Photo>()
      for (const { n: at, photo } of before)
        if (at === n && isPack(photo))
          for (const each of unpack(photo.pack)) photos.set(each.n, each)
      const already = photos.size
      for (const { photo } of rows) if (!isPack(photo)) photos.set(photo.n, photo)
      const done = pack([...photos.values()])
      if (!done) continue
      const packed = new Set(done.packed.map((photo) => photo.n))
      const gone = rows.map((row) => row.n).filter((each) => packed.has(each))
      // Never lose any that were in there before
      if (!gone.length || packed.size < already) continue
      // All or nothing. If the photos aren't all still there, something else is packing them
      await query(
        `with mine as (
           select n from photos where player = $1
           and n in (select value::integer from json_array_elements_text($3::json)) for update
         ), put as (
           insert into photos (player, n, photo)
           select $1, $2::integer, $4::json where (select count(*) from mine) = $5::integer
           on conflict (player, n) do update set photo = excluded.photo returning player
         )
         delete from photos using put where photos.player = put.player
         and photos.n in (select n from mine)`,
        [player, n, JSON.stringify(gone), JSON.stringify({ pack: done.pack }), gone.length],
      )
    }
  }

  const rowsOf = async (player: string, numbers: number[]) =>
    (await query(
      `select n, photo from photos where player = $1
       and n in (select value::integer from json_array_elements_text($2::json))`,
      [player, JSON.stringify(numbers)],
    )) as PhotoRow[]

  return {
    async glance(player) {
      const [row] = await query('select version::text, device from saves where player = $1', [
        player,
      ])
      return row && { version: row.version as string, device: row.device as string }
    },
    async load(player) {
      const last = known.get(player)
      const [row] = await query(
        `select version::text, case when version = $2::bigint then null else save end as save
         from saves where player = $1`,
        [player, last?.version ?? null],
      )
      if (!row) {
        known.delete(player)
        return
      }
      const version = row.version as string
      if (row.save) remember(player, version, JSON.stringify(row.save))
      else if (last) remember(player, version, last.save)
      return { save: JSON.parse(known.get(player)?.save ?? '') as Save, version }
    },
    async games(players) {
      // A device can send anything as a save, so nothing here can fail on an odd one
      const rows = await query(
        `select player, version::text, device,
         (extract(epoch from changed_at) * 1000)::float8 as at, save ->> 'coins' as coins,
         case when json_typeof(save -> 'best') = 'object'
           then (select count(*)::integer from json_object_keys(save -> 'best')) else 0 end as animals
         from saves where player in (select json_array_elements_text($1::json))`,
        [JSON.stringify(players)],
      )
      return rows.map((row) => ({ ...row, coins: Number(row.coins) || 0 }) as Listed)
    },
    async keep(player, save, version, device = '') {
      const text = JSON.stringify(save)
      const [row] =
        version === undefined
          ? await query(
              `insert into saves (player, save, device, version) values ($1, $2::json, $3, ${FIRST})
               on conflict (player) do nothing returning version::text`,
              [player, text, device],
            )
          : await query(
              `update saves set save = $2::json, device = $4, version = version + 1,
               changed_at = now()
               where player = $1 and version = $3::bigint returning version::text`,
              [player, text, version, device],
            )
      if (!row) return
      remember(player, row.version as string, text)
      return row.version as string
    },
    async addPhotos(player, photos) {
      // Nothing is added if the save has just been deleted
      await query(
        `insert into photos (player, n, photo)
         select saves.player, (photo ->> 'n')::integer, photo
         from saves, json_array_elements($2::json) as photo where saves.player = $1
         on conflict (player, n) do update set photo = excluded.photo`,
        [player, JSON.stringify(photos)],
      )
      const numbers = photos.map(({ n }) => n)
      const last = Math.floor(Math.max(...numbers) / PACK) * PACK
      if (last < Math.min(...numbers)) return
      // They're safe already, so if packing goes wrong it can wait for next time
      await packUpTo(player, last).catch((error) => console.error(error))
    },
    async photos(player, numbers) {
      const rows = await rowsOf(player, [...new Set([...numbers, ...numbers.map(packOf)])])
      const found = new Map<number, Photo>()
      for (const { photo } of rows)
        for (const each of isPack(photo) ? unpack(photo.pack) : [photo])
          if (!isPack(photo) || !found.has(each.n)) found.set(each.n, each)
      return numbers.flatMap((n) => found.get(n) ?? [])
    },
    async bring(player, save, photos) {
      await query(
        `with brought as (
           insert into saves (player, save, version) values ($1, $2::json, ${FIRST})
           on conflict (player) do nothing returning player
         )
         insert into photos (player, n, photo)
         select brought.player, (photo ->> 'n')::integer, photo
         from brought, json_array_elements($3::json) as photo`,
        [player, JSON.stringify(save), JSON.stringify(photos)],
      )
    },
    async standing(player) {
      const [row] = await query(
        'select name, platform, score, checked from scores where player = $1',
        [player],
      )
      return row as Standing | undefined
    },
    async setStanding(player, { name, platform, score, checked }) {
      await query(
        `insert into scores (player, name, platform, score, checked)
         values ($1, $2, $3, $4::integer, $5::json)
         on conflict (player) do update set name = excluded.name, platform = excluded.platform,
         score = excluded.score, checked = excluded.checked, changed_at = now()`,
        [player, name, platform, score, JSON.stringify(checked satisfies Checked)],
      )
    },
    async rename(players, name) {
      await query(
        `update scores set name = $2
         where player in (select json_array_elements_text($1::json)) and name <> $2`,
        [JSON.stringify(players), name],
      )
    },
    async ranking(most, player) {
      const rows = (await query(
        `select player, name, platform, score, rank::integer from (
           select player, name, platform, score, rank() over (order by score desc) from (
             select distinct on (owner) owner as player, name, platform, score,
             bool_or(hidden) over (partition by owner) as hidden
             from (select *, split_part(player, '~', 1) as owner from scores) as games
             order by owner, score desc
           ) as best where score > 0 and not hidden
         ) as ranked where rank <= $1::integer or player = $2
         order by score desc, name limit $1::integer + 1`,
        [most, player],
      )) as Ranked[]
      const you = rows.find((row) => row.player === player)
      return { top: rows.slice(0, most), ...(you ? { you } : {}) }
    },
    async remove(player) {
      known.delete(player)
      await query('delete from scores where player = $1', [player])
      await query('delete from saves where player = $1', [player])
    },
  }
}
