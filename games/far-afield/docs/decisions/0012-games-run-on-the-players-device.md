---

status: accepted
date: 2027-01-01
decision-makers: Luke Oliff
---

# Run every rule on the player's device, and keep the game there

## Context and Problem Statement

Something has to decide which animal is behind a bush, what a photo earns and whether a fish bites. It can be the server, which nobody can tamper with, or the player's device, which nobody has to wait for. Which one runs the game?

## Decision Drivers

- Hosting is free and limited ([0003](0003-host-on-netlify-with-one-project.md)).
- Saves had become small enough to keep anywhere.
- It should play without a connection, and could become an app for iOS and Android later (Luke, 2027-01-01).
- Scores still have to mean something.

## Considered Options

- The device runs the game, and the server keeps a copy
- The server runs every action

## Decision Outcome

Chosen option: "The device runs the game, and the server keeps a copy", because Luke asked for progress to be kept on the device with small, infrequent backups (Luke, 2027-01-01). It was worked out to take each player from about 200 requests an hour to about 8 ([#27](https://github.com/lukeocodes/life-games/pull/27)).

- [`src/play`](../../src/play) is every rule. [`src/device/saves.ts`](../../src/device/saves.ts) runs them and keeps the result in the browser's own database.
- Everything goes through the small `Disk` in [`src/device/disk.ts`](../../src/device/disk.ts). A phone app could give it SQLite instead of IndexedDB, and nothing else would change.
- **Several games.** The title lists them and starts new ones, and a new one never touches another ([#32](https://github.com/lukeocodes/life-games/pull/32)). Someone signed in with Life has up to six, and someone playing directly has a save key for each.
- **Apps for the App Store and Google Play come later** (Luke, 2027-01-01). Until then, people can install the page ([0024](0024-fit-phones-the-way-browsers-expect.md)).
- The cloud's copy is in [0013](0013-back-games-up-to-postgres.md), and how scores stay honest in [0016](0016-the-server-takes-the-best-photos-again.md).

### Consequences

- Good, because nothing waits for a server, and it all works offline.
- Good, because cost barely grows with how long people play.
- Bad, because anyone can edit their own save. It spoils nobody else's game, and it doesn't reach the leaderboard.
- Bad, because a browser can forget what a page keeps. Safari soon does for a game in another site's frame, so players on Life rely on the backup.

### Confirmation

[`src/device/saves.test.ts`](../../src/device/saves.test.ts) plays through the rules as the device does. `browser/play.ts` plays with the connection off.

## Pros and Cons of the Options

### The server runs every action

- Good, because nobody could cheat or read ahead, and there was only one copy of a game.
- Bad, because every step cost a request. Asking less often ([#13](https://github.com/lukeocodes/life-games/pull/13)) and sending photos together ([#16](https://github.com/lukeocodes/life-games/pull/16)) cut them by about half, which still wasn't enough for a free plan.
- Bad, because a lost connection stopped the game.
