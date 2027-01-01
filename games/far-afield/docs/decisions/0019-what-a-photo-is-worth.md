---

status: accepted
date: 2027-01-01
decision-makers: Luke Oliff
---

# Judge a photo on how well it shows the animal, and pay little for more of the same

## Context and Problem Statement

People take a photo, sell it and buy something better with the coins. What makes one worth more, and what stops someone photographing the same rabbit all day?

## Decision Drivers

- Lenses should matter: it should be hard to fill the frame with a basic camera (Luke, 2026-12-30).
- A new animal should be worth more than a hundredth photo of an old one (Luke, 2026-12-31).
- The server has to reach the same answer ([0016](0016-the-server-takes-the-best-photos-again.md)).

## Considered Options

**Taking one**

- A viewfinder that someone aims, with a zoom that depends on the lens

**Paying for the same animal**

- Nothing for exactly the same ones, a little for new ones of a species they have

No other option was written down for either.

## Decision Outcome

Chosen options: "A viewfinder that someone aims" (Luke, 2026-12-30) and "Nothing for exactly the same ones, a little for new ones" (Luke, 2026-12-31).

- [`src/play/score.ts`](../../src/play/score.ts) goes by how much of the frame the animal fills, how much of it shows and how near the middle it is. How much counts as full depends on its real size. Several species together earn more, and so does film.
- The first photo of a species pays a bonus. After that the species earns 30% of its points, and less again after five in a day.
- **Points aren't shown until the picture desk**, to make going back to town more fun (Luke, 2027-01-01).
- Each country's desk wants three species and one group, and pays three times and one and a half times as much for them. The list changes every game day by the real clock and is the same for everyone ([`src/play/desk.ts`](../../src/play/desk.ts)).
- **Farm animals and pets count as species and earn points**, like anything wild (Luke, 2027-01-01).
- Whatever a player is standing under or behind doesn't get in their way.

### Consequences

- Good, because a better lens, a closer approach and a rarer animal all pay.
- Good, because the desk gives a reason to go back for something ordinary.
- Bad, because **changing `score.ts` only changes photos that haven't been checked yet**. Scores from before and after would sit side by side on the leaderboard.
- Neutral, because the numbers are a first guess. They only change if something's broken (Luke, 2027-01-01).

### Confirmation

The judging and repeats parts of [`src/play/play.test.ts`](../../src/play/play.test.ts). One checks that someone who gets close can always take a good photo.

## Still open

- Points, prices and pay are all a first guess, and need people to play it ([#7](https://github.com/lukeocodes/life-games/pull/7)).
