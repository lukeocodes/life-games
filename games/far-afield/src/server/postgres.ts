import type { Photo, Save } from '../play/save.ts'
import type { Store } from './store.ts'

/** Runs one statement and gives its rows */
export type Query = (text: string, values: unknown[]) => Promise<Record<string, unknown>[]>

export type PostgresStore = Store & {
  /** Take in a whole game from another store, all or nothing, unless they already have one */
  bring(player: string, save: Save, photos: Photo[]): Promise<void>
}

/** Saves in Postgres, in the tables that schema.sql makes. */
export function createPostgresStore(query: Query): PostgresStore {
  return {
    async load(player) {
      const [row] = await query('select save, version::text from saves where player = $1', [player])
      return row && { save: row.save as Save, version: row.version as string }
    },
    async keep(player, save, version) {
      const rows =
        version === undefined
          ? await query(
              `insert into saves (player, save) values ($1, $2::json)
               on conflict (player) do nothing returning player`,
              [player, JSON.stringify(save)],
            )
          : await query(
              `update saves set save = $2::json, version = version + 1, changed_at = now()
               where player = $1 and version = $3::bigint returning player`,
              [player, JSON.stringify(save), version],
            )
      return rows.length > 0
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
           insert into saves (player, save) values ($1, $2::json)
           on conflict (player) do nothing returning player
         )
         insert into photos (player, n, photo)
         select brought.player, (photo ->> 'n')::integer, photo
         from brought, json_array_elements($3::json) as photo`,
        [player, JSON.stringify(save), JSON.stringify(photos)],
      )
    },
    async remove(player) {
      await query('delete from saves where player = $1', [player])
    },
  }
}
