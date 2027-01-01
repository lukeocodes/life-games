---

status: accepted
date: 2027-01-01
decision-makers: Luke Oliff
---

# Fit phones the way browsers expect, and keep the whole screen for the installed app

## Context and Problem Statement

A phone has a notch, rounded corners and browser bars that come and go. Safari bounces a page that should stay still. How does a game that fills the screen live with that?

## Decision Drivers

- "Use what we can from native browser expectations. Full screen will just be for installed web apps" (Luke, 2027-01-01).
- Nothing set for one model of phone.
- Nothing read or pressed may be under a notch or off the screen.

## Considered Options

- As tall as what's showing, with the bars coloured to match
- Draw under the notch and the toolbar from an ordinary tab

## Decision Outcome

Chosen option: "As tall as what's showing" ([#34](https://github.com/lukeocodes/life-games/pull/34)).

- In a tab the game is `100dvh` tall and pinned. The browser colours its own bars to match `theme-color` and the page's background.
- `viewport-fit=cover` lets the map run under a notch where the browser allows it. Whatever's read or pressed is inset by `--clear-top` and its siblings in [`src/client/styles.css`](../../src/client/styles.css).
- **Only the installed app has the whole screen.** [`src/client/full-screen.ts`](../../src/client/full-screen.ts) offers to install it, and on an iPhone says how. `display` in the manifest stays `standalone`.
- iOS 26 makes an installed app's window too short unless the page is as tall as the screen, so that page is ([#41](https://github.com/lukeocodes/life-games/pull/41)).
- Inside Life, the browser's own measure of the notch can be wrong, so Life sends it.
- [`src/client/touch.ts`](../../src/client/touch.ts) stops any swipe that isn't on something meant to scroll.
- **Nobody's lost behind a panel.** Near the edge of a map the view goes past it, with the ground mirrored, and a panel fades if someone still comes close ([#53](https://github.com/lukeocodes/life-games/pull/53)).

### Consequences

- Good, because a new phone should work without any change.
- Bad, because in a tab an iPhone shows less of the map than it could.
- Bad, because no test browser has an iPhone's bars, so changes here need a real one.

### Confirmation

`pnpm --filter @life-games/far-afield test:onboarding` starts a game in Safari's engine and Chrome as a phone, a tablet and a computer. [`src/client/follow.test.ts`](../../src/client/follow.test.ts) covers the edge of the map.

## Pros and Cons of the Options

### Draw under the notch and the toolbar from an ordinary tab

- Good, because the map would fill an iPhone's screen without installing anything.
- Bad, because it only works by scrolling the page there, and it was slower. It was built and taken out again. **It's not worth trying again.**
