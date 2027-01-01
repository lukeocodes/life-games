---

status: accepted
date: 2027-01-01
decision-makers: Luke Oliff
---

# Make a free, open source, single-player game set in the real world

## Context and Problem Statement

Far Afield began as one of several ideas for a game to go on Life. It's a wildlife photography game seen from above: walk around real places, find real animals and photograph them. What kind of game is it, who pays for it, and do players meet each other?

## Decision Drivers

- It should show what a game on Life can be, and be something others can learn from.
- It has to run on free hosting ([0003](0003-host-on-netlify-with-one-project.md)).

## Considered Options

**Money**

- Free and open source, with nothing to buy
- A commercial game

**Other players**

- Single player, with one shared leaderboard
- Chat rooms and a live feed of what others find

**Names on it**

- Its own name and look
- Life's branding

## Decision Outcome

Chosen options: "Free and open source", "Single player" and "Its own name and look".

- It isn't commercial. It's free and open source (Luke, 2026-12-31). Coins are only ever earned in the game.
- There are no chat rooms (Luke, 2026-12-30), and no live feed. The only things one player sees of another are a name and a score ([0017](0017-one-leaderboard-for-everyone.md)) and an invite they choose to send ([0029](0029-share-a-catch-as-an-invite.md)).
- The games aren't branded as Life's (Luke, 2026-12-30). Far Afield has its own name, icon and design system ([0030](0030-the-design-system-owns-the-look.md)).
- It's also meant to stand alone, at its own address and later perhaps as an app (Luke, 2027-01-01). See [0015](0015-players-come-from-providers.md).

### Consequences

- Good, because there's nothing to moderate except names on the leaderboard.
- Good, because what the hosting costs depends on few things.
- Bad, because anyone can read how everything works, including where animals come from. [0016](0016-the-server-takes-the-best-photos-again.md) says what that means for scores.

### Confirmation

Nothing takes payment, and no table in [`schema.sql`](../../schema.sql) holds a message.

## Pros and Cons of the Options

### A commercial game

- Bad, because it isn't what Luke wants it to be. He corrected it when a plan assumed it was.

### Chat rooms and a live feed

- Luke ruled them out without a reason being written down. What's certain is that they'd need moderating, and a server that players stay connected to.

### Life's branding

- No reason was written down for leaving it, beyond Luke's decision that games won't have it.
