-- Where Far Afield keeps saves when it has a DATABASE_URL. Run it once on a new Postgres
-- database, such as in Neon's SQL editor. Running it again changes nothing.

-- Each player's one save. The version goes up whenever it changes, so that two requests can't
-- both spend a coin.
create table if not exists saves (
  player text primary key,
  version bigint not null default 1,
  save json not null,
  changed_at timestamptz not null default now()
);

-- The rows of each player's album. They go when the save does. A row whose number is below 0 is a
-- pack of 128 photos, which src/server/pack.ts reads and writes.
create table if not exists photos (
  player text not null references saves (player) on delete cascade,
  n integer not null,
  photo json not null,
  primary key (player, n)
);
