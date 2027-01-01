---

status: accepted
date: 2027-01-01
decision-makers: Luke Oliff
---

# Save a photo as a few numbers, and draw it again each time

## Context and Problem Statement

The album is the point of the game, and people should be able to keep every photo they sell for as long as they play. Pictures are big, and storage is limited. What do we keep?

## Decision Drivers

- A whole album has to be kept for good, for many players, in a free database.
- Photos have to work without a connection.
- The album should show exactly what was in the viewfinder.

## Considered Options

**What a photo is**

- Where, when, how wide, and which animals, drawn again each time
- The picture itself

**How they're stored in the cloud**

- 128 to a row, packed
- A row for each, as JSON

## Decision Outcome

Chosen option: "Where, when, how wide, and which animals", because maps, weather, animals and people can all be worked out again ([0007](0007-grow-each-map-from-one-line.md), [0008](0008-work-out-time-and-weather.md), [0010](0010-draw-everything-alive-from-a-recipe.md)). Luke was worried that pictures would be too much to keep for ever, and didn't want to lose the album to save room (Luke, 2026-12-30).

Chosen option: "128 to a row, packed", because it takes a photo from about 570 bytes to about 35, or 50 with what Postgres adds ([#16](https://github.com/lukeocodes/life-games/pull/16)).

- `Photo` in [`src/play/save.ts`](../../src/play/save.ts) is everything that's kept. [`src/server/pack.ts`](../../src/server/pack.ts) packs them.
- Each pack is read back and compared before the separate rows go. A photo that wouldn't come back the same keeps its own row.
- A photo names the edition of the map it was taken in.
- Photos are always drawn at the same quality, whatever the player has set ([0026](0026-five-levels-of-graphics-quality.md)).
- At most 300 wait to be sold at a time.

### Consequences

- Good, because a thousand photos take about 50 KB.
- Good, because old photos get better when the drawings do.
- Bad, because **old photos change when the art or the weather does**. Maps are the only part with editions.
- Bad, because a photo can only be seen through the game. There's no way to save one as a picture file.

### Confirmation

[`src/server/pack.test.ts`](../../src/server/pack.test.ts) checks that every kind of photo comes back as it was, and [`src/server/postgres.test.ts`](../../src/server/postgres.test.ts) that each is still found in its pack.

## Pros and Cons of the Options

### The picture itself

- Good, because it would never change.
- Bad, because even a small picture is hundreds of times bigger.

### A row for each, as JSON

- Good, because it's simple to read.
- Bad, because most of it was the same labels over and over, and the database's own overhead.
