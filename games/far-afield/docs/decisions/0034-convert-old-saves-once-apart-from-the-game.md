---

status: accepted, not built yet
date: 2027-01-01
decision-makers: Luke Oliff
---

# Keep saves readable for ever, and convert them once, apart from the game's own code

## Context and Problem Statement

Saves live on people's devices, and someone may come back to one after years. The shape of a save will change. How does an old one still open, without the game's code filling up with checks for every older version?

## Decision Drivers

- An old save must always open (Luke, 2027-01-01).
- The code that plays the game should only know today's shape.
- People should know what's happening to their game.

## Considered Options

- Change data so that older saves still fit, and convert them on the first load when that can't be done
- Check for older shapes wherever they matter

## Decision Outcome

Chosen option: "Change data so that older saves still fit, and convert them on the first load when that can't be done" (Luke, 2027-01-01).

- Changes to data are backwards compatible whenever they can be. Nothing should need to know which version it is.
- When one can't be, it's a major version, and its release says that the data has changed.
- Releases are numbered, so a major one can be told from the rest ([0038](0038-number-the-releases.md)).
- The first time the new version loads, it converts the save by itself and shows that it's doing it, in words such as "Converting your save data to a new version".
- **The conversion lives by itself**, and is only called then. It's never a condition in the core code. Each step from one version to the next may be a package of its own.

### Consequences

- Good, because the rules stay simple however old the game gets.
- Good, because each step can be tested with real old saves and then left alone.
- Bad, because every step has to be kept for as long as someone might have a save that old.
- Bad, because a backup in the cloud can be older than the device, so it has to go through the same steps.

### Confirmation

Nothing yet, as no conversion has been needed since saves moved to the device.

## Pros and Cons of the Options

### Check for older shapes wherever they matter

- Good, because each check is small, and there's nothing to wait for.
- Bad, because they add up, and nobody knows when one can go.

## Still open

There's no conversion screen, and today's code does some of what this record rules out:

- `migrate` in [`src/play/save.ts`](../../src/play/save.ts) fills in what older saves lack each time one loads, without saying so. Every save still says it's version 1.
- There are small checks for older data in [`src/play/nature.ts`](../../src/play/nature.ts), [`src/client/settings.ts`](../../src/client/settings.ts) and [`src/client/providers/direct.ts`](../../src/client/providers/direct.ts), and [`src/server/moving.ts`](../../src/server/moving.ts) still brings games over from Netlify Blobs.

The base data has its own way of doing this, with `FORMAT` ([0014](0014-base-data-comes-in-releases.md)). Old photos have theirs, with editions of maps ([0007](0007-grow-each-map-from-one-line.md)).
