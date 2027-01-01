---

status: accepted, not built yet
date: 2027-01-01
decision-makers: Luke Oliff
---

# Take every season from where a place is on the globe, the animals' too

## Context and Problem Statement

Some animals are only about in summer or winter. Today their summer runs from April to September everywhere, which would be wrong in Australia. Shadows, trees and weather already go by where a place is. What should decide an animal's season?

## Decision Drivers

- July is winter in Australia.
- Near the equator there are rains and dry seasons, and no summer or winter.
- Everything in one place should agree what season it is.

## Considered Options

- Work it out from the place's position, as shadows are
- The same months everywhere, as today

## Decision Outcome

Chosen option: "Work it out from the place's position", because seasons are based on geoposition (Luke, 2027-01-01). Luke left the change to the code for later.

What already does this, all from the latitude in a map's `at`:

- **Shadows, and when it's light.** `lightAt` in [`src/world/clock.ts`](../../src/world/clock.ts) takes the sun's height and direction from the day, the hour and the latitude, so Kenya's shadows differ from the UK's.
- **Trees, ground and weather.** `seasonOf` in [`src/art/palette.ts`](../../src/art/palette.ts) turns the year round south of the equator, and has rains and dry seasons within 15 degrees of it.

Only `livesAt` in [`src/play/meet.ts`](../../src/play/meet.ts) goes by fixed months. It's given the map, latitude included, so it needs no new data about places.

### Consequences

- Good, because a place's animals will match its trees, weather and light.
- Bad, because the server works out which animals were there when it checks a photo ([0016](0016-the-server-takes-the-best-photos-again.md)). Photos taken before the change and sent after it could be turned away, if it affects a place that's open.

### Confirmation

[`src/world/clock.test.ts`](../../src/world/clock.test.ts) checks `seasonOf` on both sides of the equator. Nothing checks animals' seasons in the south.

## Pros and Cons of the Options

### The same months everywhere

- Good, because it's right for the UK.
- Bad, because seasonal animals would turn up half a year out in the south.

## Still open

- **Change `livesAt`** before a place well south of the equator opens.
- **Kenya needs care.** `wild.csv` only knows `summer` and `winter`. Seven of Kenya's animals are marked `winter`, for visitors from the north who are there from October to March. Much of Kenya is south of the equator, so simply turning the year round there would bring them at the wrong time. Visitors need a way to say which months they come, or whose winter it is.
