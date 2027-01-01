---

status: accepted
date: 2027-01-01
decision-makers: Luke Oliff
---

# Draw the whole world, and open places one at a time

## Context and Problem Statement

The world has 249 places, and each needs animals, plants, music, towns and checking before it's worth visiting. What does a player see of the rest meanwhile?

## Decision Drivers

- The first release is a working UK and Kenya, and more comes in phases (Luke, 2026-12-31).
- **Every country, region and self-governing area opens eventually** (Luke, 2027-01-01). Areas whose status isn't settled wait for a better way ([0005](0005-names-and-borders-follow-iso-and-the-un.md)).
- The world map should still look like the world.
- Nobody should learn what's coming by reading the page's files.

## Considered Options

- Show every place, and open them one by one

No other option was written down.

## Decision Outcome

Chosen option: "Show every place, and open them one by one", because Luke asked for the UK and Kenya first, with the rest drawn but greyed out so people can't zoom in on what isn't released (Luke, 2026-12-30).

- `released` in [`places.csv`](../../seeds/base/places.csv) says what's open. Today that's the UK, with 53 maps, and Kenya, with 19. There are 7 towns and 13 areas of sea.
- A locked place is grey on the globe. The build leaves the names of its maps and towns out of the page's files. They're in the repository for anyone to read, because it's public.
- All 249 already have maps, towns and animals in the seeds, mostly as drafts.
- `world.py` finds a country's areas by itself. For more of them, and real ones, they're chosen by hand in a file such as [`tools/world/areas/GB.csv`](../../tools/world/areas/GB.csv), as the UK's 53 were ([#52](https://github.com/lukeocodes/life-games/pull/52)). That came from Luke wanting more of the UK's landscapes while keeping maps procedural (Luke, 2027-01-01).
- **A country needs four things before it opens** (Luke, 2027-01-01): animals that someone has checked ([0004](0004-the-world-is-plain-text-seeds.md)), at least one town with its landmark, music of its own, and its official animal ([0036](0036-official-animals-and-both-sexes.md)).
- **Someone from there checks its music, flag and town drawings, by hand** (Luke, 2027-01-01). Nothing automatic stands in for that.
- **Landmarks are older ones wherever recent buildings are protected** (Luke, 2027-01-01). Some countries, such as France, [limit commercial pictures of them](https://en.wikipedia.org/wiki/Freedom_of_panorama), and our drawings are free for anyone to sell.
- **Achievements for seeing everywhere are for one country each** (Luke, 2027-01-01), so a new country never undoes one that someone has finished.
- Opening a place also means music for it ([0027](0027-make-every-sound-in-the-browser.md)), what lives and grows there, articles and views. The steps are in [`seeds/README.md`](../../seeds/README.md).

### Consequences

- Good, because each opening can be finished and checked by itself.
- Good, because the same tools and tests work for the next one.
- Bad, because a mostly grey globe shows how much isn't there yet.

### Confirmation

[`src/seeds/seeds.test.ts`](../../src/seeds/seeds.test.ts) checks that only the UK and Kenya are open, that a locked place sends nothing but its outline, and that everything open has all its parts.

## Still open

- Which place opens next hasn't been decided.
- **Animals' seasons have to be fixed before a place south of the equator opens**, other than those near it ([0040](0040-seasons-come-from-where-a-place-is.md)).
- 95 of the 249 places have no official animal in `animals.csv`.
- Nobody from the UK's nations or Kenya is recorded as having checked their music, flags or towns. Nobody has looked into whether the Kenyatta International Convention Centre, the one recent building among the landmarks that's open today, can be drawn freely.
- Two achievements still cover both countries together: `maps-all` counts to 72 and `towns-all` to seven.
