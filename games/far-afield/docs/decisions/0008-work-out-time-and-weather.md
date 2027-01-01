---

status: accepted
date: 2027-01-01
decision-makers: Luke Oliff
---

# Work out the time and the weather from the real clock, and never save them

## Context and Problem Statement

Animals come out at different hours and seasons, shadows turn with the sun, and wind carries a player's scent. What time is it in the game, and where does the weather come from?

## Decision Drivers

- A whole day should fit in one sitting.
- Old photos show the light and weather they were taken in.
- The server has to know both when it checks a photo.
- Storage and requests are limited.

## Considered Options

**How long a day is**

- 24 minutes

**Where weather comes from**

- Work it out from the day, the hour and the place

No other option was written down for either.

## Decision Outcome

Chosen option: "24 minutes", because Luke chose it, kept as one central number that can be changed (Luke, 2026-12-30). It's `minutesPerGameDay` in [`settings.json`](../../seeds/base/settings.json). One real minute is an hour of the game.

Chosen option: "Work it out from the day, the hour and the place", because there's nothing to save or fetch, and an old photo gets its own weather back.

- Everyone in the same place shares the time. Waiting from the menu adds hours for that player only.
- [`src/world/clock.ts`](../../src/world/clock.ts) has the sun's real height for the place and day, so shadows, dawn and seasons differ between London and Nairobi.
- [`src/world/weather.ts`](../../src/world/weather.ts) gives wind, cloud, rain, snow, fog and storms, and how much snow is lying. Wind comes first: it runs from light to a strong gale, and the rest follows it (Luke, 2026-12-31).
- Which animals are about should go by the place's own seasons too, and doesn't yet ([0040](0040-seasons-come-from-where-a-place-is.md)).
- Weather matters to play. Wind carries scent and hides footsteps, rain wets people, and rain, snow and fog hide them ([0018](0018-animals-stay-hidden-until-someone-is-near.md), [0022](0022-one-walking-speed.md)).
- What the picture desk wants and when fish come back go by real time, so waiting can't hurry them.

### Consequences

- Good, because time and weather cost nothing to keep and work offline.
- Bad, because **changing the sums in `weather.ts` changes the weather in old photos.**
- Bad, because it isn't the weather outside today, only what's likely there at that time of year.

### Confirmation

[`src/world/clock.test.ts`](../../src/world/clock.test.ts) and [`src/world/weather.test.ts`](../../src/world/weather.test.ts). They check, among others, that it never snows in Kenya and that gales are the rarest wind.
