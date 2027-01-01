---

status: accepted, not built yet
date: 2027-01-01
decision-makers: Luke Oliff
---

# Offer the game in more languages than English

## Context and Problem Statement

The game covers the whole world, and is for people of any age. Its words are all in English. Does it stay that way?

## Decision Drivers

- The point is to help people learn about the world (Luke, 2027-01-01).
- Every country opens eventually ([0006](0006-places-open-one-at-a-time.md)).

## Considered Options

- English now, and other languages later
- English only

## Decision Outcome

Chosen option: "English now, and other languages later". English only is "not planned to stay that way at all" (Luke, 2027-01-01).

It stays English until the full release, and the languages are planned after that (Luke, 2027-01-01).

### Consequences

- Good, because more people can play, and learn about their own country in their own language.
- Bad, because none of the code is ready for it.

### Confirmation

Nothing yet. It isn't built.

## Pros and Cons of the Options

### English only

- Good, because there's nothing to do.
- Bad, because it shuts out most of the places the game is about.

## Still open

Which languages come first and who checks them are for that plan. What counts as the full release isn't written down.

What stands in the way today:

- Words are written straight into the code, and some sentences are put together from pieces, as in [`src/play/words.ts`](../../src/play/words.ts) and [`src/play/quests.ts`](../../src/play/quests.ts). Other languages order those differently.
- Names of animals, places and kit are in the seeds in English only. Unicode CLDR has countries' names in other languages.
- Numbers and dates are always written the British way (`en-GB`).
- The guidebook only asks the English Wikipedia, and the page's security policy only allows that one.
- The drawn font and the invite's lettering would need other alphabets.
