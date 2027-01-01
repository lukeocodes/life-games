import { type Files, FORMAT, type Release, releaseOf } from '../base.ts'
import type { Query } from './postgres.ts'

/** Every release of the base data that there's been, and the files they're made of */
export type Bases = {
  /** The newest one that the page can read */
  latest(format: number): Promise<Release | undefined>
  file(hash: string): Promise<string | undefined>
  /** All the files of a release, by their names */
  files(name: string): Promise<Files | undefined>
}

/** Only the release that came with this build, for a server without a database */
export function bundledBases(files: Files): Bases {
  const release = releaseOf(files)
  return {
    latest: async (format) => (format === FORMAT ? release : undefined),
    async file(hash) {
      const { files: listed } = await release
      const name = Object.keys(listed).find((each) => listed[each]?.hash === hash)
      return name && files[name]
    },
    files: async (name) => ((await release).name === name ? files : undefined),
  }
}

/**
 * Releases in Postgres. The one that came with this build goes in the first time anyone asks, so
 * releasing the game releases its data too. `publish.ts` adds one without a build.
 */
export function postgresBases(query: Query, bundled: Files): Bases {
  let ready: Promise<void> | undefined
  const begun = () => {
    ready ??= addRelease(query, bundled).then(() => {})
    ready.catch(() => (ready = undefined))
    return ready
  }
  return {
    async latest(format) {
      await begun()
      const [row] = await query(
        'select name, files from base_releases where format = $1 order by n desc limit 1',
        [format],
      )
      return row as Release | undefined
    },
    async file(hash) {
      await begun()
      const [row] = await query('select body from base_files where hash = $1', [hash])
      return row?.body as string | undefined
    },
    async files(name) {
      await begun()
      const rows = await query(
        `select listed.key as name, base_files.body
         from base_releases, json_each(base_releases.files) as listed
         join base_files on base_files.hash = listed.value ->> 'hash'
         where base_releases.name = $1`,
        [name],
      )
      if (!rows.length) return
      return Object.fromEntries(rows.map(({ name: file, body }) => [file, body])) as Files
    },
  }
}

/**
 * Add a release, unless it's been added before. With `again`, one from before becomes the latest
 * once more. Says whether anything changed.
 */
export async function addRelease(query: Query, files: Files, again = false): Promise<boolean> {
  const release = await releaseOf(files)
  const [known] = await query(
    `select n = (select max(n) from base_releases where format = $2) as latest
     from base_releases where name = $1`,
    [release.name, FORMAT],
  )
  if (known && (known.latest || !again)) return false
  const had = await query(
    `select hash from base_files
     where hash in (select value ->> 'hash' from json_each($1::json))`,
    [JSON.stringify(release.files)],
  )
  // The files go first, so that a release never names one that isn't there
  for (const [name, { hash }] of Object.entries(release.files))
    if (!had.some((row) => row.hash === hash))
      await query('insert into base_files (hash, body) values ($1, $2) on conflict do nothing', [
        hash,
        files[name],
      ])
  if (known) await query('delete from base_releases where name = $1', [release.name])
  const added = await query(
    `insert into base_releases (name, format, files) values ($1, $2, $3::json)
     on conflict (name) do nothing returning name`,
    [release.name, FORMAT, JSON.stringify(release.files)],
  )
  return added.length > 0
}
