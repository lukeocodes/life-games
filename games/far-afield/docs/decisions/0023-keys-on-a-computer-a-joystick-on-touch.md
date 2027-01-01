---

status: accepted
date: 2027-01-01
decision-makers: Luke Oliff
---

# Play with keys alone on a computer, and with a thumb on a touch screen

## Context and Problem Statement

The same page runs on phones, tablets and computers. Some people have no mouse, or can't use one. How does someone walk, and reach everything else?

## Decision Drivers

- "Assume no mouse for accessibility", and every key can be changed (Luke, 2027-01-01).
- Gestures on a phone should feel native (Luke, 2027-01-01).
- Nothing should work only for those who know a gesture.

## Considered Options

**Walking**

- Keys on a computer, and a joystick wherever a thumb goes down on a touch screen
- Press the map to walk there
- The joystick with a mouse as well

**Reaching everything else with keys**

- Find whatever can be pressed, and move between it

## Decision Outcome

Chosen options: "Keys on a computer, and a joystick on a touch screen" ([#19](https://github.com/lukeocodes/life-games/pull/19), [#43](https://github.com/lukeocodes/life-games/pull/43)) and "Find whatever can be pressed".

- The joystick appears wherever a thumb is held down and dragged. **A mouse never starts it, and pressing the map never walks anyone.**
- `ACTIONS` in [`src/client/settings.ts`](../../src/client/settings.ts) lists what keys do. People can change any of them, arrows, Enter and Escape included. So code asks `actionFor` and `keyFor`, and never looks for a key by name. Tab stays with the browser.
- In a panel, [`src/client/reach.ts`](../../src/client/reach.ts) finds real buttons, links and fields by itself, moves between them and can show a key on each.
- M opens the map of where someone is. The world map is in the menu (Luke, 2026-12-31).
- Tools like Vimium see keys before the page does, so [`src/client/grip.ts`](../../src/client/grip.ts) gives the focus to an empty object while people walk.
- Two fingers zoom the camera, the globe and a country's map ([`src/client/gestures.ts`](../../src/client/gestures.ts)). **There's always a button or a slider that does the same.**

### Consequences

- Good, because someone with only a keyboard can play all of it.
- Good, because a new panel needs no work, as long as its buttons are real buttons.
- Bad, because people who expect to click the ground can't.
- Bad, because every new thing to do needs an action, and a check that it can be reached.

### Confirmation

`pnpm --filter @life-games/far-afield test:keys` plays with only a keyboard and fails if anything can't be reached. [`src/client/reach.test.ts`](../../src/client/reach.test.ts), [`src/client/settings.test.ts`](../../src/client/settings.test.ts), [`src/client/gestures.test.ts`](../../src/client/gestures.test.ts) and [`src/client/stick.test.ts`](../../src/client/stick.test.ts).

## Pros and Cons of the Options

### Press the map to walk there

- Good, because it needs no explaining.
- Bad, because on a phone the boxes on the screen got in its way.

### The joystick with a mouse as well

- Bad, because Luke wanted no joystick and no dragging on a computer.

## Still open

- Firefox, voice control and screen readers haven't been tried ([#48](https://github.com/lukeocodes/life-games/pull/48)).
