---

status: accepted
date: 2027-01-01
decision-makers: Luke Oliff
---

# Make fishing a matter of patience and of where the fish are

## Context and Problem Statement

Fishing is the other way to find animals, and the catch has to be photographed too. It began as four fixed spots on each map and a fish every time within about four seconds. What should it ask of someone?

## Decision Drivers

- Real fishing is patience, and knowing where to look (Luke, 2027-01-01).
- No spot should be worth standing at for ever.
- A quest's fish must still be catchable.

## Considered Options

- Random waits, and fish that move about and run out
- A game of keeping the line from snapping
- A fish every time

## Decision Outcome

Chosen option: "Random waits, and fish that move about and run out" (Luke, 2027-01-01, [#56](https://github.com/lukeocodes/life-games/pull/56)).

- Only about a third of the places to fish have any at once. They move when the animals do.
- Whether a cast catches anything, what, and how long it takes are settled together, mostly from how rare the fish is. Common fish take 5 to 18 seconds and the rarest up to 52. The page gives nothing away first.
- It lands by itself. Then the player holds it up, and takes a photo of themselves with it ([`src/play/catch.ts`](../../src/play/catch.ts)). Bigger fish pay more.
- After two to four fish, a spot is empty for two of the game's days of real time, so waiting from the menu doesn't refill it.
- **Every fish goes back** (Luke, 2027-01-01). See [0035](0035-nobody-and-nothing-gets-hurt.md).
- **Nothing longer than 1.5 m is caught** (Luke, 2027-01-01). Those are seen from a boat. This isn't built yet, and [0035](0035-nobody-and-nothing-gets-hurt.md) has the list.
- **A spot with a quest's fish never runs out.**
- The sea needs a boat and a stronger rod.

### Consequences

- Good, because looking for water with fish in it is now part of it.
- Bad, because nothing happens for up to a minute, and there's nothing to do about it.
- Bad, because the server can't check that a spot had run out.

### Confirmation

[`src/play/nature.test.ts`](../../src/play/nature.test.ts) and the fishing part of [`src/device/saves.test.ts`](../../src/device/saves.test.ts).

## Pros and Cons of the Options

### A game of keeping the line from snapping

- Good, because it gives people something to do.
- Bad, because Luke turned it down in favour of patience.

### A fish every time

- Good, because it was quick.
- Bad, because there was nothing to it: four spots that never changed, and a fish within about four seconds.
