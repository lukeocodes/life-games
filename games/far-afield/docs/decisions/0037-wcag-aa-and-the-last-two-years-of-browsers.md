---

status: accepted
date: 2027-01-01
decision-makers: Luke Oliff
---

# Aim for WCAG 2.2 AA in the menus, and support the last two years of browsers

## Context and Problem Statement

The game can be played without a mouse, with larger text and with less movement, but nothing says what standard it's held to or which browsers it has to work in. What do we promise?

## Decision Drivers

- People of any age play, on whatever they have.
- "assume no mouse for accessibility" (Luke, 2027-01-01).
- Supporting every old browser would hold the code back.

## Considered Options

- WCAG 2.2 AA for the menus, and the last two years of browsers

No other option was written down.

## Decision Outcome

Chosen option: "WCAG 2.2 AA for the menus, and the last two years of browsers" (Luke, 2027-01-01).

- The menus are everything that isn't the map itself: the title, panels, shops, guidebook, album and settings.
- **Where a browser in that range lacks something, use an open source polyfill** (Luke, 2027-01-01).
- The map is a picture on a canvas, so the standard isn't promised there. Keys, text size, movement and the arrow to the nearest animal still help on it ([0023](0023-keys-on-a-computer-a-joystick-on-touch.md)).

### Consequences

- Good, because there's something to test against, and a reason to say no to older browsers.
- Bad, because someone who can't see the map still can't play.
- Bad, because a polyfill is more to download, and another package to keep up to date.

### Confirmation

`browser/keys.ts` plays with only a keyboard, and `browser/onboard.ts` starts a game in Safari's engine and Chrome. Nothing checks the rest of the standard.

## Still open

- **Nobody has compared the menus with WCAG 2.2 AA.** Screen readers and Firefox haven't been tried.
- Nobody has tried a browser from two years ago, or listed what it would lack. The build sets no oldest browser of its own.
