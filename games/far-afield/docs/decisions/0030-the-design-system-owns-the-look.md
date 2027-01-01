---

status: accepted
date: 2027-01-01
decision-makers: Luke Oliff
---

# Keep the look in a design system, and the brand out of the open licence

## Context and Problem Statement

Several agents change the game at once. Its icon, badges, colours and words over the map have to agree. And the code is free for anyone to use, while the name and icon say that a game is ours. Where is the look decided, and who may use it?

## Decision Drivers

- One place to check before changing how something looks.
- The repository is public, so anything in it without its own notice is free to copy.
- The drawings of animals should be free for anyone (Luke, 2026-12-31).

## Considered Options

**The look**

- A design system kept outside the code, with finished pictures copied in

**Licences**

- MIT for the code, CC0 for what the graphics maker makes, and all rights reserved for the brand

No other option was written down for either.

## Decision Outcome

Chosen option: "A design system kept outside the code" ([#36](https://github.com/lukeocodes/life-games/pull/36)). It's the source of the icon, the manifest's pictures, the badges and the link preview. A change to how the game looks or behaves goes in there as part of the same work.

Chosen option: "MIT for the code, CC0 for what the graphics maker makes, and all rights reserved for the brand". It's how Life's own logo and mascot are already treated in this repository.

- All rights reserved covers the drawn name, the icon and the link preview. [`public/LICENSE`](../../public/LICENSE) and [`src/invite/LICENSE`](../../src/invite/LICENSE) say so. Running the game on your own machine with them is fine.
- Badges, and everything in `src/art`, are MIT like the code.
- Copies live in [`public`](../../public) and [`src/client/badges`](../../src/client/badges). A new achievement needs a badge named after its id, and gets a plain one until then.
- Words from Wikipedia keep Wikipedia's licence, CC BY-SA 4.0. They're loaded live and never copied in ([0028](0028-look-facts-up-in-the-players-browser.md)). Luke confirmed all three: CC0 for graphics, MIT for code, and Wikipedia's own for its words (2027-01-01).
- Words over the map have a darker ground, at 82%, so that they can be read on snow.

### Consequences

- Good, because the code and the brand can each be shared on their own terms.
- Bad, because pictures are copied by hand, so the two can differ.
- Bad, because the design system isn't in the repository, so someone outside can't see it.

### Confirmation

[`src/client/brand.test.ts`](../../src/client/brand.test.ts) checks that every picture in the manifest is there at the right size, and that every achievement has a badge.
