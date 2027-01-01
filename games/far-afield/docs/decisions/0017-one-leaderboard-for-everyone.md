---

status: accepted
date: 2027-01-01
decision-makers: Luke Oliff
---

# Keep one leaderboard for everyone, under names people pick for it

## Context and Problem Statement

People play on Life and at the game's own address, and may play in apps later. Life has a leaderboard of its own. Whose scores go where, and under what name?

## Decision Drivers

- Everyone should be able to compare themselves with everyone else.
- A Life player's name belongs to Life, and shouldn't appear elsewhere without them choosing it.

## Considered Options

**Boards**

- One for everyone, which then passes scores on to the provider's
- One for each place to play

**Life players' names**

- Ask for a name for this leaderboard
- Show their name on Life

## Decision Outcome

Chosen option: "One for everyone" (Luke, 2027-01-01). Each line says where they play: Life, Browser, Android or iOS, from [`src/play/platform.ts`](../../src/play/platform.ts). Every score goes there first, then to Life for its own players.

Chosen option: "Ask for a name for this leaderboard". They pick a display name for it, and Life gets its own players' scores under their Life name (Luke, 2027-01-01).

- There's one line for each player, for their best game. Someone playing directly has a line for each of their save keys, because we can't tell they're the same person.
- Until a Life player picks a name, theirs says "No name yet".
- Setting `hidden` on any of a player's rows in `scores` takes them off.
- **It's one board for all time** (Luke, 2027-01-01). New countries raise the highest possible score, and that's fine. The way photos are scored only changes if something's broken, because a checked score keeps what it was given ([0016](0016-the-server-takes-the-best-photos-again.md)).
- **Names are guarded by rules that always give the same answer**, from libraries, and anyone can ask for one to be removed by raising an issue on the repository (Luke, 2027-01-01). The libraries aren't in yet.
- It needs Postgres. With Netlify Blobs, people only see their own score.

### Consequences

- Good, because everyone's on the same board, wherever they play.
- Bad, because a rude name stays up until someone notices.
- Bad, because the label for an app comes from the page, so it can't be proven. The page can't claim to be Life, though.

### Confirmation

The leaderboard and several games parts of [`src/server/app.test.ts`](../../src/server/app.test.ts).

## Pros and Cons of the Options

### One for each place to play

- Good, because each provider's rules would stay its own.
- Bad, because people playing directly had none at all, which is how it was before [#27](https://github.com/lukeocodes/life-games/pull/27).

### Show their name on Life

- Good, because there's nothing to ask.
- Bad, because it would publish a name from one site on another.

## Still open

- **Add a library that checks names.** Today `nameFrom` in [`src/play/name.ts`](../../src/play/name.ts) only tidies spaces and cuts a name to 24 characters, so any word gets through.
- No Android or iOS app exists yet, so nothing uses those two labels.
