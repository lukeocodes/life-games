---

status: accepted, not built yet
date: 2027-01-01
decision-makers: Luke Oliff
---

# Number the releases, and have an older page refuse a newer save

## Context and Problem Statement

A release is only known by a code worked out from its files, such as `a1b2c3d`. That says whether two are the same, and not which is newer or whether saves changed. A major version has to be announced ([0034](0034-convert-old-saves-once-apart-from-the-game.md)), so how is one told from another, and what happens when an old page meets a save from a new one?

## Decision Drivers

- People should know when a release changes their save.
- One device can be a version behind another, as the page is kept for offline play ([0025](0025-keep-the-whole-page-for-offline-play.md)).
- An old page mustn't damage a save that it can't read.

## Considered Options

- A number for each release, and an older page that refuses a newer save
- Only the code for each build, as today

## Decision Outcome

Chosen option: "A number for each release, and an older page that refuses a newer save" (Luke, 2027-01-01).

- The first number goes up when saves have to be converted.
- A page that's given a save from a newer major version leaves it alone, and asks to load the new version. **The game already offers Reload when there's one**, so this uses the same message.

### Consequences

- Good, because a player and a bug report can both say which version it was.
- Good, because converting a save on one device can't break it on another.
- Bad, because someone offline with an old page can't open the newer save until they're back online.

### Confirmation

Nothing yet. It isn't built.

## Pros and Cons of the Options

### Only the code for each build

- Good, because nobody has to choose a number.
- Bad, because it can't say which of two is newer.

## Still open

- **Add the number.** `buildName` in [`src/seeds/build.ts`](../../src/seeds/build.ts) makes the code there is now, and every save says it's version 1.
- **Refuse a newer save.** The server already turns away any save that isn't version 1. The page doesn't look.
- Where releases are announced, and what goes up for smaller changes, haven't been decided.
