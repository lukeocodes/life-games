import type { Photo, Save } from '../play/save.ts'
import type { Store } from './store.ts'

/** Runs one statement and gives its rows */
export type Query = (text: string, values: unknown[]) => Promise<Record<string, unknown>[]>

export type PostgresStore = Store & {
  /** Take in a whole game from another store, all or nothing, unless they already have one */
  bring(player: string, save: Save, photos: Photo[]): Promise<void>
}

/** How many saves to remember */
const REMEMBERED = 100
/** Where a new save's versions start. The time, so a game that's begun again never repeats one */
const FIRST = '(extract(epoch from clock_timestamp()) * 1000)::bigint'

/**
 * Saves in Postgres, in the tables that schema.sql makes. It remembers the saves it used last, and
 * only asks for one again if it has changed since, because what a database sends out is limited.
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

  return {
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
    async keep(player, save, version) {
      const text = JSON.stringify(save)
      const [row] =
        version === undefined
          ? await query(
              `insert into saves (player, save, version) values ($1, $2::json, ${FIRST})
               on conflict (player) do nothing returning version::text`,
              [player, text],
            )
          : await query(
              `update saves set save = $2::json, version = version + 1, changed_at = now()
               where player = $1 and version = $3::bigint returning version::text`,
              [player, text, version],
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
    },
    async photos(player, numbers) {
      const rows = await query(
        `select photo from photos where player = $1
         and n in (select value::integer from json_array_elements_text($2::json))`,
        [player, JSON.stringify(numbers)],
      )
      const found = new Map(rows.map(({ photo }) => [(photo as Photo).n, photo as Photo]))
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
    async remove(player) {
      known.delete(player)
      await query('delete from saves where player = $1', [player])
    },
  }
}
