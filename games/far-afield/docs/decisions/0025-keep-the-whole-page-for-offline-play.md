---

status: accepted
date: 2027-01-01
decision-makers: Luke Oliff
---

# Keep the whole game on the device with a service worker

## Context and Problem Statement

Saves, photos and base data are already on the device ([0012](0012-games-run-on-the-players-device.md)), but the page itself still came from the network. Wildlife is often where there's no signal. How does the game open without one, and how does it update?

## Decision Drivers

- It should play offline (Luke, 2027-01-01).
- Nobody should run half of one version and half of another.
- Nobody should be interrupted by an update.

## Considered Options

- A service worker of our own, with a list of every file made by the build

No other option was written down.

## Decision Outcome

Chosen option: "A service worker of our own", because the build already knows every file, so there's no list to keep by hand ([#34](https://github.com/lukeocodes/life-games/pull/34)).

- [`src/offline/kept.ts`](../../src/offline/kept.ts) makes the list as the last step of a build. [`src/offline/worker.ts`](../../src/offline/worker.ts) keeps the files.
- **Nothing under `/api` is ever kept.**
- A new version is fetched whole in the background, only the files that changed, each checked against its hash. On the title the page moves to it by itself. During a game it offers Reload, which comes back to the same spot.
- One earlier release is kept for pages that are still open.
- There's no worker inside Life, where the game can't open without Life anyway, and none while developing.
- It only goes online for new versions and data, signing in, backups, the leaderboard, and articles and photos nobody has opened yet.

### Consequences

- Good, because after one visit the game opens anywhere.
- Good, because a new picture or font works offline without being listed.
- Bad, because a mistake in the worker can outlast a release on someone's device.
- Bad, because players on Life don't get it.

### Confirmation

[`src/offline/worker.test.ts`](../../src/offline/worker.test.ts) installs it, goes offline and updates it. `browser/play.ts` opens the game with no connection.
