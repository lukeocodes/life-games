-- Everything Far Afield keeps when it has a DATABASE_URL. The server runs this itself when a table
-- or a column it needs isn't there. Running it again changes nothing.

-- A copy of each player's save. The real one is on their device. Someone with several games has a
-- row for each: under their id, then their id with ~2, ~3 and so on. The version goes up whenever it
-- changes, so that a copy from one device can't take the place of a newer one from another.
create table if not exists saves (
  player text primary key,
  version bigint not null default 1,
  save json not null,
  changed_at timestamptz not null default now()
);
alter table saves add column if not exists device text not null default '';

-- The rows of each player's album. They go when the save does. A row whose number is below 0 is a
-- pack of 128 photos, which src/server/pack.ts reads and writes.
create table if not exists photos (
  player text not null references saves (player) on delete cascade,
  n integer not null,
  photo json not null,
  primary key (player, n)
);

-- What our server has checked for each player, and their name for the leaderboard. Only
-- src/server/check.ts decides what goes in here, never the player's device. Each game has a row, and
-- the leaderboard shows the player's best.
create table if not exists scores (
  player text primary key,
  name text not null,
  -- Where they played last, as src/play/platform.ts has it
  platform text not null,
  -- Set this to true on any of their rows to take someone off the leaderboard, such as for a name nobody should see
  hidden boolean not null default false,
  score integer not null,
  checked json not null,
  changed_at timestamptz not null default now()
);
create index if not exists scores_best on scores (score desc);

-- The base data: everything about the world that's the same for everyone. Each file is stored once,
-- under a name made from what's in it, and a release lists the files that go together.
create table if not exists base_files (
  hash text primary key,
  body text not null
);
create table if not exists base_releases (
  n bigint generated always as identity primary key,
  name text not null unique,
  format integer not null,
  files json not null,
  made_at timestamptz not null default now()
);
