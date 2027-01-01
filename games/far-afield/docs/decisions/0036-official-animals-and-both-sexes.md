---

status: accepted
date: 2027-01-01
decision-makers: Luke Oliff
---

# Include every country's official animal, even a mythical one, and draw both sexes

## Context and Problem Statement

It's a game about real animals, but some countries' official animals are mythical, and a few on the list are extinct. Many species also look different from male to female. Which animals belong, and how many ways is each one drawn?

## Decision Drivers

- People should be able to photograph a country's official animal (Luke, 2027-01-01), and that "includes a unicorn for Scotland, even though they're not real" (Luke, 2026-12-30).
- Nobody should come away thinking a dragon or a dodo is alive.
- More to find makes the game last longer.

## Considered Options

**Animals that aren't alive today**

- Include mythical and extinct ones, and say which they are
- Only living animals

**Males and females**

- Both for any species, above all where they look different
- One drawing for each species

## Decision Outcome

Chosen option: "Include mythical and extinct ones, and say which they are" (Luke, 2027-01-01).

- There are 14 mythical animals and 4 extinct ones in [`animals.csv`](../../seeds/base/animals.csv). Each is seen once in a lifetime, and picture desks never ask for one.
- Three are in the places open now: the unicorn, the Welsh dragon and the heraldic lion. None of the extinct ones are.
- A mythical animal has no real photo beside it in the guidebook.

Chosen option: "Both for any species" (Luke, 2027-01-01). Where they differ, as mallards do, it's useful to know and gives people more to look for.

- Both still count as one species, as they do today. Luke didn't say otherwise.

### Consequences

- Good, because every country has something of its own to look for.
- Bad, because each pair that differs needs another look, and often another drawing.

### Confirmation

[`src/play/play.test.ts`](../../src/play/play.test.ts) checks that every animal in the open places can be found.

## Pros and Cons of the Options

### Only living animals

- Good, because everything in the game would be real.
- Bad, because Scotland and Wales would have no official animal to find.

### One drawing for each species

- Good, because it's less to draw.
- Bad, because a female mallard looks nothing like a male, and someone who sees one outside wouldn't know it.

## Still open

- **Say plainly in the guidebook which animals are mythical or extinct.** Today a mythical one only has the word "legendary" after its rarity, and nothing marks an extinct one.
- **Draw more females.** Only lions and some deer have them, and only as company for a male (`partnerOf` in [`src/play/meet.ts`](../../src/play/meet.ts)).
- Whether finding both should earn a bonus, or have its own space in the guidebook. An early design had both, and neither was built.
