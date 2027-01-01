---

status: accepted
date: 2027-01-01
decision-makers: Luke Oliff
---

# Keep everything about the world as plain text seeds, apart from test data

## Context and Problem Statement

The game knows 249 places, over 2,800 maps, 1,705 animals, and plants, towns, prices, jobs and sounds. Where does all that live, and how does someone correct it?

## Decision Drivers

- It's open source, so people should be able to read a fact and fix it.
- Development needs made-up players, which must never reach the live game.
- Many facts came from a script or from general knowledge, so it has to be plain which ones nobody has checked.

## Considered Options

- CSV and JSON files in the repository, with test data in its own folder

No other option was written down.

## Decision Outcome

Chosen option: "CSV and JSON files in the repository", which is what Luke asked for: all the base data stored as seeds, since the game is open source, with separate test data for development (Luke, 2026-12-30).

- [`seeds/base`](../../seeds/base) is the world, and [`seeds/README.md`](../../seeds/README.md) says what's in each file. [`seeds/test`](../../seeds/test) is made up, and never used in production.
- One line is one thing: an animal, a plant, a map, a coat or a price. Adding one seldom needs any code.
- **What people read about an animal or a place isn't in the seeds.** It's loaded from Wikipedia when they open the page (Luke, 2027-01-01). See [0028](0028-look-facts-up-in-the-players-browser.md). The seeds hold what the game needs to run: where an animal lives, when it's about, how big and how shy it is.
- A row marked `draft` was named by a script. In `decisions.csv` and `routes.csv`, `checked` says whether someone has compared it with its source.
- Sources have to allow it. Outlines are Natural Earth's (public domain), landscapes are from Ecoregions2017 (CC BY 4.0), names are Unicode CLDR's, and only GBIF records under CC0 or CC BY are used. The list is in the seeds' README.
- **Someone checks a country's animals against a source before it opens**, and goes back over the UK and Kenya (Luke, 2027-01-01). This is about the numbers and habits in `wild.csv`.
- **Nothing is ever removed. It's only updated or fixed** (Luke, 2027-01-01). When a fact is corrected, people keep the photos and points they have.
- **Data that's only free for non-commercial use stays out of the repository** (Luke, 2027-01-01). Anyone may sell what's in here, so the game can link to such data or load it live, and never copy it in.
- Players' devices get the seeds as releases, which needn't wait for a build ([0014](0014-base-data-comes-in-releases.md)).

### Consequences

- Good, because a mistake about an animal is a one-line change that anyone can suggest.
- Good, because the game runs from a fresh clone without a database.
- Bad, because files refer to each other by id, and only the tests notice when one is missing.
- Neutral, because the live game does read its data from a database, but that's a copy of the seeds.

### Confirmation

[`src/seeds/seeds.test.ts`](../../src/seeds/seeds.test.ts) checks that ids are used once, that they only name things that exist, and that nothing open is missing a piece.

## Still open

- **Nobody has checked the habits in `wild.csv`**, and Wikipedia doesn't correct them. The lengths, habits and homes are from general knowledge, they decide where and when an animal is found, and the guidebook shows the length. They have to be checked before a place opens, and the UK's and Kenya's still have to be. The maps, flowering times and how common each plant is in `plants.csv` are from general knowledge too.
- No test checks that an id which has been in a release is never taken out.
- Nothing in `decisions.csv` or `routes.csv` is marked as checked yet.
