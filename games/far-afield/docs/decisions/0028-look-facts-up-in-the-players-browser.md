---

status: accepted
date: 2027-01-01
decision-makers: Luke Oliff
---

# Make the guidebook a book for each country, and look its facts up in the player's browser

## Context and Problem Statement

Luke wanted animals and habitats to teach something. That's text and real photos for hundreds of species. Where do they come from, and how are they shown?

## Decision Drivers

- "I'd like to avoid storing all the text" (Luke, 2026-12-31).
- Free sources, whose licences allow it.
- Each player should have their own share of Wikipedia's limit (Luke, 2026-12-31).
- The first version, a list, "isn't my cup of tea. I'd like it more like a book" (Luke, 2026-12-31).

## Considered Options

**Where facts come from**

- The player's own browser asks Wikipedia and GBIF when someone wants to read
- Our server asks for everyone
- Copy the text into the seeds
- Show the real page in a frame

**How it looks**

- A book with scenes of each habitat
- Scenes only
- Cards

## Decision Outcome

Chosen options: "The player's own browser asks" and "A book with scenes of each habitat", both Luke's (2026-12-31).

- [`src/client/library.ts`](../../src/client/library.ts) asks Wikipedia by an animal's scientific name, and GBIF for its conservation status. [`articles.csv`](../../seeds/base/articles.csv) has the article for each area and habitat. It keeps plain text, drops links and footnotes, and remembers it for 30 days.
- **These are the facts people read**, and they're always Wikipedia's, loaded when the page opens (Luke, 2027-01-01).
- **Sections on breeding and hunting are left out**, because people of any age play. **So are politics and controversy about places**, for the reason in [0005](0005-names-and-borders-follow-iso-and-the-un.md) (Luke, 2027-01-01).
- Each entry credits Wikipedia with one link, as its licence asks.
- Real photos come from the article, with who took them and the licence ([`src/client/album.ts`](../../src/client/album.ts)). Maps, flags and drawings are left out.
- **An animal is only a shape until the player has photographed it.** Their photo then goes on top of the real one ([#42](https://github.com/lukeocodes/life-games/pull/42)).
- There's a book for each country. Each area has a view with up to 16 animals it's known for, then pages for each kind, then two about the real place ([#44](https://github.com/lukeocodes/life-games/pull/44), [#46](https://github.com/lukeocodes/life-games/pull/46)).
- Pressing any photo opens the page it belongs on ([#35](https://github.com/lukeocodes/life-games/pull/35)).

### Consequences

- Good, because nothing needs storing or keeping up to date.
- Good, because what someone has read is there offline.
- Bad, because Wikipedia and GBIF see the player's IP address. The credits say so.
- Bad, because an article can change, and we wouldn't know.
- Bad, because a page nobody has opened needs a connection.

### Confirmation

[`src/client/library.test.ts`](../../src/client/library.test.ts) checks that every animal, map, town and sea has something to look up. [`src/client/album.test.ts`](../../src/client/album.test.ts), [`src/play/area.test.ts`](../../src/play/area.test.ts) and [`src/play/chapters.test.ts`](../../src/play/chapters.test.ts) cover the pages.

## Pros and Cons of the Options

### Our server asks for everyone

- Good, because players' addresses would stay with us.
- Bad, because everyone would share one limit, and it would add requests to our own plan.

### Copy the text into the seeds

- Good, because it would work offline from the start.
- Bad, because Luke didn't want to store it, and it would go out of date.

### Show the real page in a frame

- Bad, because it brings every link and menu with it. Luke ruled frames and links out.

### Scenes only, and cards

- They were drawn for Luke to compare, and he picked the book.

## Still open

- **Leave those sections out.** `WORTH_READING` in [`src/client/library.ts`](../../src/client/library.ts) still lets in an animal's breeding, reproduction and hunting, and `WORTH_READING_OF_PLACES` lets in a place's history and culture.
- Which headings count as political hasn't been decided. Choosing by heading also can't catch a sentence in an article's opening, which is always shown.
