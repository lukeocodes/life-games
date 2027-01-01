---

status: accepted
date: 2027-01-01
decision-makers: Luke Oliff
---

# Draw people in layers, choose how they look once, and make clothes things to own

## Context and Problem Statement

Players make a person, see them from every side, and change what they wear. How is someone put together, what can they choose, and when?

## Decision Drivers

- Anyone should be able to make someone who looks like them.
- Hair, hats, bags, hands and wheels have to overlap properly from eight sides.
- Coins need things worth spending them on.

## Considered Options

**Putting someone together**

- Parts that each know how near they are, drawn from the furthest to the nearest
- Parts drawn in the order of the code

**Clothes**

- Things to buy or earn, in a shop
- Free to change at home, as part of the character editor

## Decision Outcome

Chosen option: "Parts that each know how near they are". Depending on the order of the code put ears in front of faces and bags over arms ([#29](https://github.com/lukeocodes/life-games/pull/29), [#33](https://github.com/lukeocodes/life-games/pull/33)).

Chosen option: "Things to buy or earn" ([#57](https://github.com/lukeocodes/life-games/pull/57)).

- [`src/art/person.ts`](../../src/art/person.ts) has every choice in `CHOICES`, and [`src/art/bike.ts`](../../src/art/bike.ts) has the bicycle.
- **The editor never asks for a gender** (Luke's decision). It has builds, heights, faces and hair, and any of them go together. Using a wheelchair or a stick is a choice like the others, and a wheelchair gets a wheel turned by hand where others get a bicycle.
- Choices are shown as pictures of the player with each one on, not as names ([#29](https://github.com/lukeocodes/life-games/pull/29)).
- **Body, hair and face are chosen once**, when a game begins, to make creating a character meaningful (Luke, 2027-01-01). After that only clothes change.
- A piece of clothing is a line of kind `wear` in [`kit.csv`](../../seeds/base/kit.csv). Some can't be bought, and come with an achievement.
- Clothes that do something, such as a rain jacket, only do it while they're worn.

### Consequences

- Good, because a new hat is one line and one drawing.
- Good, because clothes give coins and achievements a purpose.
- Bad, because someone who regrets their hair has to start a new game.
- Bad, because every new part has to be given a depth from each side.

### Confirmation

[`src/art/person.test.ts`](../../src/art/person.test.ts) checks that left and right match and that nothing covers a hand or a face. [`src/play/clothes.test.ts`](../../src/play/clothes.test.ts) checks that everything for sale can be drawn, and that people only wear what they own.

## Pros and Cons of the Options

### Parts drawn in the order of the code

- Good, because it needed no depths.
- Bad, because an order that's right from the front is wrong from behind.

### Free to change at home

- Good, because people could change their minds about anything.
- Bad, because there was nothing to buy or earn.

## Still open

- There may be a hairdresser's later, where people could change their hair (Luke, 2027-01-01). It's only an idea, and nobody has decided to build it.
