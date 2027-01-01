---

status: accepted
date: 2027-01-01
decision-makers: Luke Oliff
---

# Track nobody, and delete everything when a player deletes their game

## Context and Problem Statement

The server keeps backups, and a name and score for the leaderboard. People of any age may play. What do we keep about them, for how long, and what do we watch?

## Decision Drivers

- Keep as little about people as we can ([0015](0015-players-come-from-providers.md)).
- Someone who deletes a game should be able to trust that it's gone.
- We still need to hear when something breaks.

## Considered Options

**How long a game is kept**

- Until the player deletes it
- Until nobody has opened it for two years

**Knowing what happens on people's devices**

- No tracking and no error reports
- Anonymous error reports

## Decision Outcome

Chosen option: "Until the player deletes it". **We delete it when they delete it, entirely, with no exceptions** (Luke, 2027-01-01).

Chosen option: "No tracking and no error reports" (Luke, 2027-01-01).

- The cloud holds a save, its photos as numbers, a score with its checks, the name picked for the leaderboard, and a made-up id for the device. There's no email address, and a save key is never stored.
- Deleting a game takes all of that out of our database, and off the device it's deleted from.
- The page has no analytics in it, and its security policy wouldn't let it report to anyone else. Netlify counts visits itself, without names, and Luke says that can't be turned off.
- People who find a bug can raise it on the public repository.
- Wikipedia, Wikimedia and GBIF see a player's IP address when they read the guidebook ([0028](0028-look-facts-up-in-the-players-browser.md)).

### Consequences

- Good, because there's very little to lose, leak or explain.
- Good, because a game is still there however long someone's away.
- Bad, because we only hear about a bug if someone tells us.
- Bad, because games nobody will open again are kept too.

### Confirmation

[`src/server/app.test.ts`](../../src/server/app.test.ts) checks that a deleted copy is gone for good. Nothing yet checks the two gaps below.

## Pros and Cons of the Options

### Until nobody has opened it for two years

- Good, because the database wouldn't fill with games people have left.
- Bad, because someone could come back and find theirs gone.

### Anonymous error reports

- Good, because we'd hear about faults that nobody reports.
- Bad, because something would be sent from people's devices without them asking.

## Still open

Two things fall short of "entirely", from reading the code:

- **Another device can bring a deleted game back.** If a second device still has the game, its next backup puts it in the cloud again, because the server doesn't remember that it was deleted.
- **A score sent to Life stays on Life.** The page says so when someone deletes a game.

Also:

- No page tells players what's kept.
- Nobody has looked at how long the database's own history keeps deleted rows.
