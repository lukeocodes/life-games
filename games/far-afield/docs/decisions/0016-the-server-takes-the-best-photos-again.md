---

status: accepted
date: 2027-01-01
decision-makers: Luke Oliff
---

# Keep scores honest by having the server take the best photos again

## Context and Problem Statement

Games run on the player's device ([0012](0012-games-run-on-the-players-device.md)), and the code is public. Anyone can change their save. How can a leaderboard mean anything?

## Decision Drivers

- Luke wanted something to stop people sending manipulated scores (Luke, 2027-01-01).
- It has to be cheap for the server.
- It mustn't spy on anyone, or punish honest players.

## Considered Options

- The server works out the best photos again from what they were made from
- Fingerprint the device or the save
- The server runs the whole game

## Decision Outcome

Chosen option: "The server works out the best photos again", because the world can be worked out from a few numbers, so the server can check a claim without having watched.

- What's at a spot depends on the player's id, the place and the time ([`src/play/nature.ts`](../../src/play/nature.ts)). Nobody can use someone else's photos.
- Each backup says what its best photos were made from ([`src/play/proof.ts`](../../src/play/proof.ts)). [`src/server/check.ts`](../../src/server/check.ts) takes them again: was that animal there, could they have got there in time, and what is it worth?
- **A score is the sum of the best checked photo of each species.** Nothing else a device says about a score is believed.
- There are limits on how soon after another a photo can be, how fast anyone travels and how many new species fit in an hour. A program that never rested found 105 in an hour, and the limit is 180.
- `FASTEST` is 680, far above any speed today, because people could once go at 570 and those photos still count.

It stops edited saves, made-up photos, other people's photos and impossible speeds. **It can't tell a person from a program that plays by the rules.** Coins aren't checked, so an edited save can have a camera nobody paid for.

### Consequences

- Good, because honest players never notice it.
- Good, because it needs no extra requests. Proofs go with the backup.
- Bad, because a photo is only checked once. If the way photos are scored changes, scores already on the leaderboard keep what the old way gave them.
- Bad, because the whole scoring code has to give the same answer on the page and on the server.

### Confirmation

[`src/server/app.test.ts`](../../src/server/app.test.ts) checks that everything an honest game scores is counted, and that changed saves, borrowed proofs and impossible paces aren't. [`src/play/nature.test.ts`](../../src/play/nature.test.ts) covers fish.

## Pros and Cons of the Options

### Fingerprint the device or the save

- Good, because it was a quick idea to try, and Luke raised it loosely.
- Bad, because the code that makes the fingerprint is public and runs on the cheat's own device, so it can be copied.
- Bad, because identifying devices needs people's consent in some places, for little gain.

### The server runs the whole game

- Good, because it's the strongest.
- Bad, for the reasons in [0012](0012-games-run-on-the-players-device.md).
