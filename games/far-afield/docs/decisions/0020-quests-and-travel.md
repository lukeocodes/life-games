---

status: accepted
date: 2027-01-01
decision-makers: Luke Oliff
---

# Make quests for each player, and only let them travel on real routes

## Context and Problem Statement

Once someone has photographed what's near, they need a reason to go further and a way to get there. Where do quests come from, and how does travel work so that nobody ends up stuck or out of money?

## Decision Drivers

- No two players should follow the same line (Luke, 2026-12-31).
- No errands, and not ten pictures of pigeons. Quests should be affordable, go round the whole world in time, and not bring everyone to the same point (Luke, 2026-12-31).
- Flights only go where they really go (Luke, 2026-12-30).

## Considered Options

**Quests**

- Written for each player from where they are, what they have and what they've seen

**Travel**

- Walking, and real flights, trains and boats

No other option was written down for either.

## Decision Outcome

Chosen options: "Written for each player" and "Real flights, trains and boats".

- [`src/play/quests.ts`](../../src/play/quests.ts) makes them. They're never a delivery and never ten of anything. When one ends, people choose from three more.
- **Any fare a quest needs is paid, and the animal it's about will be there.**
- **Each mythical official animal gets a quest of its own** (Luke, 2027-01-01), because ordinary quests leave out anything that rare ([0036](0036-official-animals-and-both-sexes.md)). It isn't built yet.
- Walking goes from one map to the next where they really meet. Flights and trains are in [`routes.csv`](../../seeds/base/routes.csv), with a source where we have one, and each trip costs what [`prices.csv`](../../seeds/base/prices.csv) says.
- **The bus is free, so nobody is ever stuck.**
- Going abroad takes a passport. Each area of sea is reached from a real port, in a boat that's big enough.
- The world map draws every journey someone has made, along the way they really went. A line stays dotted until they've stopped at both ends of it (from a sketch that Luke liked, 2026-12-31).

### Consequences

- Good, because new countries join in by themselves when they open.
- Good, because the map becomes a record of someone's travels.
- Bad, because quests made by rules are plainer than ones somebody wrote.

### Confirmation

[`src/play/quests.test.ts`](../../src/play/quests.test.ts) follows quests round every open country and home, and checks that they never cost anything. [`src/seeds/seeds.test.ts`](../../src/seeds/seeds.test.ts) checks that every open town can be reached from any other. [`src/play/trips.test.ts`](../../src/play/trips.test.ts) covers the lines.

## Still open

- No route is marked as checked, and some have no source.
