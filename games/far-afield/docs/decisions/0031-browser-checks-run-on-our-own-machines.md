---

status: accepted
date: 2027-01-01
decision-makers: Luke Oliff
---

# Run unit tests on GitHub, and browser checks only on our own machines

## Context and Problem Statement

Playing the whole game in a browser takes many minutes. GitHub's free minutes are limited. Several changes are often in progress at once. What runs where, and what has to pass before a merge?

## Decision Drivers

- "PLEASE be careful about killing my github action credits" (Luke, 2026-12-31).
- A broken first screen must never go live.
- Much of the game can only be seen to work by playing it.

## Considered Options

- Unit tests on GitHub, and browser checks on our own machines
- Everything on GitHub

## Decision Outcome

Chosen option: "Unit tests on GitHub, and browser checks on our own machines" (Luke, 2026-12-31).

- `pnpm check` runs the linter, types, unit tests and builds. GitHub runs it for each pull request and on `main`.
- **`test:onboarding` has to pass before every merge.** It gets from the title into a new game in Safari's engine and Chrome, as a phone, a tablet and a computer. Luke asked for it (2027-01-01).
- `test:browser` plays all of it, and `test:keys` plays with only a keyboard. Run them when a change touches what they cover.
- Rules are written so that they can be tested without a browser, which is why `src/play` and `src/world` know nothing about the page.
- The server's tests run against a real Postgres in memory (pglite).

### Consequences

- Good, because the free minutes last.
- Bad, because GitHub can't tell if someone skipped the browser checks.
- Bad, because no test browser has an iPhone's bars, keyboard or heat. Changes to those need a real one.

### Confirmation

The workflow in `.github/workflows/ci.yml` has no browser step. The checks are in [`browser`](../../browser).

## Pros and Cons of the Options

### Everything on GitHub

- Good, because nothing could be merged without it.
- Bad, because every push to every open change used many minutes. It was how it worked until 31 December 2026.
