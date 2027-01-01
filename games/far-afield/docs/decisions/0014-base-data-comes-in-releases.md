---

status: accepted
date: 2027-01-01
decision-makers: Luke Oliff
---

# Send the world's data in releases, and only the files that changed

## Context and Problem Statement

The seeds ([0004](0004-the-world-is-plain-text-seeds.md)) become over a megabyte that devices need. Facts and prices will change more often than code. How does a device get them, and keep them up to date?

## Decision Drivers

- Loading again should fetch nothing if nothing changed.
- Correcting a fact shouldn't need a build, which uses up the host's plan.
- A page that's already open must not get data it can't read.
- An old photo's score is worked out with the data of its time.

## Considered Options

- Numbered releases in Postgres, made of files named after what's in them
- Files beside the page, which change only with a build

## Decision Outcome

Chosen option: "Numbered releases in Postgres", because Luke asked for the cloud's database to hold the seed data, and for the loading screen to make sure a device has the latest (Luke, 2027-01-01). It was built in [#27](https://github.com/lukeocodes/life-games/pull/27).

- [`src/base.ts`](../../src/base.ts) names each file by a hash of its contents, and a release is a list of names. The device keeps the files and asks for what it lacks.
- Each build adds its own release the first time anyone asks for it.
- `pnpm --filter @life-games/far-afield publish-data` adds one without a build. That's also how to go back to older data.
- **`FORMAT` goes up when a file changes shape.** It's 4 today. A page only takes releases in a format it can read, so one that was open before keeps working.
- Old releases stay, because a photo's proof names the release it was taken with ([0016](0016-the-server-takes-the-best-photos-again.md)).
- Without a database, the server hands out the release that came with its build.

### Consequences

- Good, because most visits download no data at all.
- Good, because a wrong fact can be put right in minutes.
- Bad, because data can be newer than the code, so `FORMAT` has to be remembered.
- Bad, because releases are never cleared away. Each file is only stored once, which keeps that small.

### Confirmation

[`src/server/app.test.ts`](../../src/server/app.test.ts) hands out releases from a real Postgres in memory. [`src/client/loading.test.ts`](../../src/client/loading.test.ts) checks the bar.

## Pros and Cons of the Options

### Files beside the page

- Good, because there was nothing to run.
- Bad, because every corrected fact needed a build. The outlines of locked places are still files beside the page.
