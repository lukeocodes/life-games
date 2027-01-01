---

status: accepted
date: 2027-01-01
decision-makers: Luke Oliff
---

# Draw every animal and plant from a line of text, on one base for each real kind

## Context and Problem Statement

There are 676 animals in the open places alone, and hundreds of trees, flowers and grasses would follow with each new place. How do we draw them all, and keep them looking like one game?

## Decision Drivers

- The same drawing is used in the game, its shops, the guidebook and invites, at any size.
- Two animals of a kind shouldn't look identical (Luke, 2026-12-30).
- Anyone should be able to make their own from the same parts (Luke, 2026-12-31).

## Considered Options

**Animals**

- A base for each real kind of animal, with any coat on any body
- A few general bases, such as one for anything with four legs
- Each drawn by hand

**Plants**

- Base trunks, leaves, bark, blossom and fruit, put together the same way
- One drawing for each sort of tree, and one grass and one flower for everywhere

## Decision Outcome

Chosen option: "A base for each real kind of animal, with any coat on any body". Luke: horse, zebra, mustang and unicorn are one base, and "I never intended '4 leg base' to be a base" (2027-01-01).

- An animal is a line in [`wild.csv`](../../seeds/base/wild.csv) with a body, some features and colours. `lioness pattern=rosettes` is a leopard.
- [`src/art/patterns.ts`](../../src/art/patterns.ts) has the coats, and [`src/art/shapes.ts`](../../src/art/shapes.ts) lists every base and every choice it has.
- Any species can have males and females drawn. See [0036](0036-official-animals-and-both-sexes.md).
- Marks and sizes vary a little for each one, by chance that always comes out the same.

Chosen option for plants: "Base trunks, leaves, bark, blossom and fruit" (Luke, 2026-12-31). Each is a line in [`plants.csv`](../../seeds/base/plants.csv), and grasses and flowers have blades, stems and heads. [`src/art/living.ts`](../../src/art/living.ts) draws anything alive from its line, and the season changes it.

**The graphics maker uses the same drawings**, so that anyone can make their own (Luke, 2026-12-31). It's its own app and command in this repository, and uses `src/art` as it is ([#9](https://github.com/lukeocodes/life-games/pull/9)). What it makes is CC0. The code stays MIT.

### Consequences

- Good, because a new species is usually one line, and there are no picture files to load.
- Good, because a better horse is a better zebra too.
- Bad, because a kind with no base needs one drawn in code first.
- Bad, because the graphics maker lives outside the game's folder and imports from it, so moving either one affects both.

### Confirmation

- [`src/seeds/seeds.test.ts`](../../src/seeds/seeds.test.ts) checks the drawings of each body, and [`src/world/plants.test.ts`](../../src/world/plants.test.ts) that every plant only uses words the drawings know.
- The graphics maker has a test that compares the list of choices with what the code looks for.

## Pros and Cons of the Options

### A few general bases

- Good, because there were fewer to draw.
- Bad, because different animals, such as rabbits and hippos, came out as the same one in another size. [#20](https://github.com/lukeocodes/life-games/pull/20) to [#28](https://github.com/lukeocodes/life-games/pull/28) replaced them.

### Each drawn by hand

- Good, because each can be exactly right.
- Bad, because there are too many. 27 are still drawn by hand, in [`drawings.json`](../../seeds/base/drawings.json).

### One drawing for each sort of tree

- Bad, because "trees are always the same" (Luke, 2026-12-31).
