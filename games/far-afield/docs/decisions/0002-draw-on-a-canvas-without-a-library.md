---

status: accepted
date: 2027-01-01
decision-makers: Luke Oliff
---

# Write the game in TypeScript on a canvas, with no UI framework or game engine

## Context and Problem Statement

The page has to draw hundreds of plants, animals and shadows, and also shops, a guidebook and settings. What is it built with?

## Decision Drivers

- Games here are small enough to make sense on the web, and are "canvas or interactive html", frameworks allowed (Luke, 2026-12-30).
- The same rules run on the page and on the server ([0016](0016-the-server-takes-the-best-photos-again.md)).
- The same drawings make the game, its shops, its invites and the graphics maker ([0010](0010-draw-everything-alive-from-a-recipe.md)).

## Considered Options

- TypeScript, one 2D canvas for the world, and plain page elements for panels

## Decision Outcome

Chosen option: the only one recorded. The earlier game in the repository, Dot and the Endless Scroll, was already a canvas with no libraries, and Far Afield carried on the same way. **There's no recorded reason.** Nobody compared it with an engine or a framework, and Luke doesn't know of one (Luke, 2027-01-01).

- [`src/client`](../../src/client) draws the world on a canvas. Panels are real buttons, links and fields, which is what lets the keyboard and screen readers reach them ([0023](0023-keys-on-a-computer-a-joystick-on-touch.md)).
- The page ships no library. The four packages in `dependencies` are for the server or are our own: `@life-games/life`, `@neondatabase/serverless`, `@netlify/blobs` and `@resvg/resvg-wasm`.
- Vite builds it, Biome checks its style, and Vitest runs the tests.
- [`src/play`](../../src/play), [`src/world`](../../src/world) and [`src/art`](../../src/art) don't know whether they're on a page or a server.
- Python is only used in [`tools`](../../tools), to work out seeds. Nobody needs it to run the game.

### Consequences

- Good, because there's nothing of anyone else's to update, license or download on the page.
- Good, because we control every call to the canvas, which is how it was made to run cooler ([0026](0026-five-levels-of-graphics-quality.md)).
- Bad, because we write everything ourselves, from pinching to moving the focus.
- Bad, because a 2D canvas leans on a phone's processor, so drawing has to be careful.

### Confirmation

`dependencies` in [`package.json`](../../package.json). The type check covers the page and the server together.
