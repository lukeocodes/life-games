---

status: accepted
date: 2027-01-01
decision-makers: Luke Oliff
---

# Grow each map from one line of data, and keep the editions photos were taken in

## Context and Problem Statement

There are more than 2,800 maps, and a large one is 256 tiles across. They have to look like the places they're named after, be the same for everyone, and be known to the server when it checks a score. How are they stored?

## Decision Drivers

- No storing "a billion rows of cells" (Luke, 2026-12-30).
- The page and the server must grow exactly the same map.
- Old photos are drawn again from the map ([0009](0009-save-photos-as-numbers.md)), so it can't shift under them.

## Considered Options

- Grow each map from its line in `maps.csv`
- Store every tile

**Towns**

- A plan for each, written by hand
- Grow them like any other map

## Decision Outcome

Chosen option: "Grow each map from its line in `maps.csv`", because a line of text, never as long as 250 characters, is enough for a whole place, and it comes out the same every time.

- A line has a landscape, a size, where it is, which sides are sea and where it joins the next map. [`src/world/land.ts`](../../src/world/land.ts) and [`src/world/biomes.ts`](../../src/world/biomes.ts) do the rest. There are 23 landscapes, and they belong to no country.
- Chance comes from [`src/world/random.ts`](../../src/world/random.ts), which uses whole numbers only, because decimals can differ between a browser and a server.
- The sea is on the sides where it really is.
- **Towns are the exception.** Chosen option: "A plan for each". Each open town has one in [`src/world/plans.ts`](../../src/world/plans.ts) for its streets, buildings and landmark ([#59](https://github.com/lukeocodes/life-games/pull/59)).
- **Maps have editions.** When a map's line changes, the old one goes in [`maps-before.csv`](../../seeds/base/maps-before.csv). A photo says which edition it was taken in and is drawn with that. Towns have `firstPlan` for the same reason.
- `VERSION` in `land.ts` has to go up if a change there would move a tree or a river. It's still 1.

### Consequences

- Good, because every map in the world fits in one small file.
- Good, because a new landscape improves every place that has it.
- Bad, because a change to how land grows can touch thousands of maps at once.
- Bad, because old editions and plans have to stay for as long as anyone has a photo from them.

### Confirmation

- [`src/world/land.test.ts`](../../src/world/land.test.ts) grows every open map, checks that it's the same each time, that everyone can walk to every way out, and that the sea is only where it should be.
- [`src/world/plans.test.ts`](../../src/world/plans.test.ts) keeps every town as it was for older photos.

## Pros and Cons of the Options

### Store every tile

- Good, because any tile could be changed by hand.
- Bad, because of the size. It's what Luke ruled out.

### Grow them like any other map

- Good, because a new town needed nothing but its line.
- Bad, because they looked too much alike.
