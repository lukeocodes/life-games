---

status: accepted
date: 2027-01-01
decision-makers: Luke Oliff
---

# Let providers say who's playing, and give direct players a save key instead of an account

## Context and Problem Statement

Some people open the game inside Life, which knows who they are. Others open it at its own address. Later there may be other places to play. How does the game know who someone is, without becoming a login system?

## Decision Drivers

- "How access is done needs to be abstract to multiple providers. Direct, Life, and the ability to add others later" (Luke, 2027-01-01).
- No full sign-in system (Luke, 2027-01-01).
- Keep as little about people as we can.

## Considered Options

**Who's playing**

- Providers, with a file each for the page and the server
- Life only, with a separate way to switch it off

**Playing directly**

- A save key that the browser makes
- Accounts with an email or a password
- A sealed key that the server makes

## Decision Outcome

Chosen option: "Providers". There are two, Life and Direct, in [`src/client/providers`](../../src/client/providers) and [`src/server/providers`](../../src/server/providers). The README says how to add another. Each puts its own name in front of its players' ids, apart from Life, so that two can never be the same.

Chosen option: "A save key that the browser makes", because it proves a game is someone's without us holding anything about them.

- A key is 20 characters, or 100 bits, without letters that look like numbers. [`src/play/key.ts`](../../src/play/key.ts) hashes it to get the player's id. **The server never stores a key.**
- **A key should be replaceable** (Luke, 2027-01-01), with a button that makes a new one for the same game and stops the old one working. It isn't built yet.
- Direct players give a name, which stays in the browser except for the leaderboard.
- Life players sign in with OAuth and PKCE through `@life-games/life`, and skip the name.
- **The session is a sealed note that the page carries**, because browsers block cookies in another site's frame.
- Only Life may put the game in a frame (`frame-ancestors` in [`src/server/headers.ts`](../../src/server/headers.ts)). The same file lets the page reach only us, Wikipedia and GBIF.
- On an iPhone, a copy on the Home Screen starts with nothing but cookies. So there the save keys also go in one strict cookie, which the copy reads once and deletes ([#34](https://github.com/lukeocodes/life-games/pull/34)).

### Consequences

- Good, because there are no passwords to leak or reset.
- Good, because another place to play is two files.
- Bad, because whoever has a key has the game, and **a lost key can't be got back**.
- Bad, because the server can't tell that two keys belong to one person.

### Confirmation

[`src/play/key.test.ts`](../../src/play/key.test.ts), [`src/client/providers/direct.test.ts`](../../src/client/providers/direct.test.ts), and the signing in part of [`src/server/app.test.ts`](../../src/server/app.test.ts).

## Pros and Cons of the Options

### Life only, with a separate way to switch it off

- Good, because it was simple for one place.
- Bad, because every new place would have added exceptions all over the code.

### Accounts with an email or a password

- Good, because people know how they work and can reset them.
- Bad, because we'd have personal details to look after. Luke ruled it out.

### A sealed key that the server makes

- Good, because nobody could make one up.
- Bad, because it needed the server before anyone could play. Old ones still work.

## Still open

- **Build the button that makes a new key.** An id is worked out from its key today, so a new key means a new id, and the game, its photos and its score have to move to it.
