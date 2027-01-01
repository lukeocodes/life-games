---

status: accepted
date: 2027-01-01
decision-makers: Luke Oliff
---

# Draw less to keep phones cool, with five levels that never change the game

## Context and Problem Statement

The game made an iPhone 16 Pro Max hot. Every dot drawn is heat, and a phone has no fan. How much do we draw, and who decides?

## Decision Drivers

- A phone should stay comfortable to hold.
- Nobody should find more, or hide better, because of their settings.
- A page is told very little about the device it's on, and never its temperature.

## Considered Options

- Five levels, chosen by the game until someone moves the slider
- One switch to run cooler
- The same for everyone

## Decision Outcome

Chosen option: "Five levels" ([#23](https://github.com/lukeocodes/life-games/pull/23)).

- [`src/client/quality.ts`](../../src/client/quality.ts) has them all, from 1 dot for each pixel and 30 pictures a second to 3 dots and 60.
- **A level changes only how things look**, never what can be found, walked into or hidden behind. Photos are always drawn at the same one, so everyone sees the same photo.
- Phones and tablets start at Medium, or Low if they're old. Computers start at High, or lower.
- If pictures keep coming late while someone walks, it goes down a level for a day. An iPhone in Low Power Mode halves its frames, which isn't the game being slow, so that doesn't count ([#38](https://github.com/lukeocodes/life-games/pull/38)).
- It never picks Highest by itself, and never changes what someone chose.
- At every level, things are drawn once and kept, whatever's out of view is left out, and nothing is drawn behind an open panel ([#18](https://github.com/lukeocodes/life-games/pull/18)).

### Consequences

- Good, because walking in a wood at Medium draws less than a quarter of the dots it first did.
- Good, because someone with a fast computer can have more.
- Bad, because every new effect has to say what it does at each level.
- Bad, because dots and canvas calls stand in for heat, which hasn't been measured on a phone.

### Confirmation

[`src/client/quality.test.ts`](../../src/client/quality.test.ts) checks that each level does at least as much as the one below, and how it turns itself down and back up.

## Pros and Cons of the Options

### One switch to run cooler

- Good, because it was simple.
- Bad, because most people never find a switch, and it only had two answers. It lasted from [#18](https://github.com/lukeocodes/life-games/pull/18) to [#23](https://github.com/lukeocodes/life-games/pull/23).

### The same for everyone

- Bad, because it was too much for a phone.
