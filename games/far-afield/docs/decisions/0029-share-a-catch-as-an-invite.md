---

status: accepted
date: 2027-01-01
decision-makers: Luke Oliff
---

# Share a catch as an invite that says nothing about the player

## Context and Problem Statement

People want to show what they've photographed, and it's how others hear about the game. What's in the link, and who draws its picture?

## Decision Drivers

- It works in any chat or post, with a picture (Luke, 2027-01-01).
- Nothing about a player goes online because they shared.
- It costs next to nothing to serve.

## Considered Options

- A link that names only the animal and how many there were

No other option was written down.

## Decision Outcome

Chosen option: "A link that names only the animal and how many there were" ([#40](https://github.com/lukeocodes/life-games/pull/40)).

- Links are `/caught/lion`, `/caught/lion/pair` or `/caught/lion/group`. They open the game itself.
- [`src/invite`](../../src/invite) answers with the right tags, and draws the picture from the game's own art in the design system's style. A function of its own turns it into a PNG.
- The host keeps each picture until the next release, so it's drawn once.
- [`words.ts`](../../src/invite/words.ts) knows a pride from a flock.
- The Share button opens the device's own share list, or copies the link where there isn't one.
- On Life, sharing a high score is Life's own, and separate.

### Consequences

- Good, because there's nothing to delete, moderate or leak.
- Good, because there are only three pictures for each animal, however many people share.
- Bad, because it isn't the photo they took.
- Bad, because Life's frame doesn't allow sharing or copying, so players there will probably have to copy the link by hand.

### Confirmation

[`src/invite/invite.test.ts`](../../src/invite/invite.test.ts) checks that a link says only that, that every animal's name can be drawn, and the size of the picture.
