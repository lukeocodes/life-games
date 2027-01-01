---

status: accepted
date: 2027-01-01
decision-makers: Luke Oliff
---

# Host on Netlify, with one project whose values differ for live and previews

## Context and Problem Statement

The game needs somewhere to serve its page and run a little code. Where does it run, how does a change go live, and how do we try one without touching real games?

## Decision Drivers

- It isn't hosted on Life's own Cloudflare account (Luke, 2026-12-30).
- It has to fit in a free plan, where builds and requests are limited.
- Trying out a change must never touch a real player's game.

## Considered Options

**The host**

- Netlify
- Vercel, or another free host

**Live and preview**

- One Netlify project, with separate values for Deploy Previews
- A project for each

**Releasing**

- Netlify builds whatever's merged to `main`
- Upload each build by hand

## Decision Outcome

Chosen option: "Netlify". Luke suggested Netlify, Vercel or an equivalent (2026-12-30) and then settled on it: "netlify is fine" (2026-12-31). Nothing else was compared.

Chosen option: "One Netlify project, with separate values for Deploy Previews", because Netlify can give a secret a different value for each, and Neon has branches to match (Luke, 2026-12-31).

- Merging to `main` puts it live, and each pull request gets a preview (Luke, 2026-12-31).
- `DATABASE_URL`, `SESSION_SECRET` and `LIFE_CLIENT_SECRET` each have a value for live and another for previews. Previews use the database's `staging` branch.
- [`netlify.toml`](../../netlify.toml) skips a release when nothing the game is made of has changed, because each one uses up the plan. **A new folder the game is built from has to be added there.**
- There are three functions: [`api.mjs`](../../netlify/functions/api.mjs) for most of the server, [`games.mjs`](../../netlify/functions/games.mjs) for signing in and backups, which has a tighter rate limit, and [`invites.mjs`](../../netlify/functions/invites.mjs) for sharing. Invites are apart because drawing a PNG adds about 3 MB that nothing else needs ([#40](https://github.com/lukeocodes/life-games/pull/40)).
- `GET /api/health` says whether the server can read saves, so that something outside can call it and tell Luke when it can't ([0032](0032-track-nobody-and-delete-everything.md)).
- Everything else is written for any host. The server is one function from a web `Request` to a `Response` ([`src/server/app.ts`](../../src/server/app.ts)), and only `netlify.ts` files know about Netlify.

### Consequences

- Good, because a merge is a release, with nothing else to do.
- Good, because moving to another host means writing one small file and another `Store`.
- Bad, because the plan's limits shape the design: games run on the device ([0012](0012-games-run-on-the-players-device.md)) and base data is only fetched when it changes ([0014](0014-base-data-comes-in-releases.md)).
- Bad, because the paths in `netlify.toml` start at the top of the repository, so they depend on where the game's folder is.

### Confirmation

A preview on each pull request. [`src/server/app.test.ts`](../../src/server/app.test.ts) runs the server without Netlify.

## Pros and Cons of the Options

### A project for each

- Bad, because Luke wanted one app, and everything would be set up twice.

### Upload each build by hand

- Bad, because what was live could differ from `main`. It was how the game went out before [#7](https://github.com/lukeocodes/life-games/pull/7) was merged.

## Still open

- **What happens when a free plan runs out?** Nothing is planned. It will be dealt with over time (Luke, 2027-01-01). Running games on the device and fetching only what changed has already cut requests a lot.
