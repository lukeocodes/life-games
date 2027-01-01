---

status: accepted
date: 2027-01-01
decision-makers: Luke Oliff
---

# Count places by the ISO list, follow the UN on borders, and write down every judgement

## Context and Problem Statement

A map of the real world has to say what counts as a place, what it's called and where it ends. People disagree about that, and some get hurt by it. How do we decide, and how can someone see why?

## Decision Drivers

- Lean on a list that somebody else keeps, rather than our own opinion (Luke, 2026-12-30).
- Every exception has to be visible, with its reason.
- We can only copy maps whose terms allow it, so every source is open, or free for non-commercial use, and written down.
- The point is to help people of any age learn about the world, disputes included, without controversy taking over the game (Luke, 2027-01-01).

## Considered Options

**What counts as a place**

- The 249 entries of ISO 3166-1, with English names from Unicode CLDR
- The 195 countries people usually count

**Where the outlines come from**

- Natural Earth, changed by our own list
- The World Bank's official boundaries
- The United Nations' maps

**Areas whose status isn't settled**

- Draw them by themselves, belonging to nobody, and leave them out of the places to visit
- Let people visit them under their own names

## Decision Outcome

Chosen options: "The 249 entries of ISO 3166-1", "Natural Earth, changed by our own list" and "Draw them by themselves".

- **Where the United Nations has a position, it wins.** The ISO entry decides what's a place of its own, and that's why Taiwan, Palestine, Israel and Western Sahara each are.
- [`decisions.csv`](../../seeds/base/decisions.csv) lists each judgement with what we decided, why, and the UN's position.
- Eleven areas belong to nobody, including Kashmir, Kosovo, Abyei and the southern Kurils. They have a dotted edge, and most have a name.
- **Those eleven can't be visited for now** (Luke, 2027-01-01). It isn't to avoid scrutiny. We don't have sources that would let us do it sensitively, and the guidebook would load political text from Wikipedia into the page. It stays like this until there's a better way.
- There's no town in Jerusalem. Israel's is Tel Aviv.
- England, Scotland, Wales and Northern Ireland are each sized like a country.
- If someone thinks one is wrong, the README asks them to open an issue.

### Consequences

- Good, because each answer can be traced to a rule or to a line in a file.
- Bad, because any choice upsets someone, and following the UN is itself a choice.
- Bad, because maps are made country by country, so an area that belongs to nobody has none.

### Confirmation

[`src/seeds/seeds.test.ts`](../../src/seeds/seeds.test.ts) checks that every ISO place is there once and that no town is in Jerusalem. [`src/client/projection.test.ts`](../../src/client/projection.test.ts) checks that an unsettled area belongs to nobody.

## Pros and Cons of the Options

### The 195 countries people usually count

- Bad, because they leave out Taiwan, Greenland and Antarctica.

### The World Bank's official boundaries

- Good, because an international body stands behind them.
- Bad, because they draw Taiwan as part of China, and join places like Martinique and Svalbard to France and Norway. They were compared with ours and left. Elsewhere the only big differences were areas already in `decisions.csv`.

### The United Nations' maps

- Good, because they show its position exactly.
- Bad, because their terms don't allow copying them. We read them and never copy.

### Let people visit them under their own names

- Good, because people live there, and so do animals worth finding, such as Kashmir's.
- Bad, because nobody has found sources to do it sensitively yet.

## Still open

- **How to include the eleven areas.** Luke wants to, once there's a good way.
- No row is marked `checked`, and the UN's position on the Kurils and the Lawa headwaters hasn't been found.
