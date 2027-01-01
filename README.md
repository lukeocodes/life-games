# Life games

Open source games for [Life](https://lifespace.social), and an example of how to build your own.

| Game                                               | Hosted on | What it shows                                                     |
| -------------------------------------------------- | --------- | ----------------------------------------------------------------- |
| [Solitaire](games/solitaire)                       | Vercel    | Signing in with Life, a leaderboard, and sharing a high score     |
| [Dot and the Endless Scroll](games/endless-scroll) | Netlify   | A ten-minute RPG on a canvas, with a score the server works out   |
| [Far Afield](games/far-afield)                     | Netlify   | A wildlife game still being built, with a real world map as seeds |

There's also a [graphics maker](graphics-maker), for drawing your own animals, trees and people from Far Afield's art. [Use it on its page](https://life-graphics-maker.netlify.app) or from the command line, or take one of the 60 SVGs to start with. They're free to use for anything.

## Try it

You need Node 22.12 or later and [pnpm](https://pnpm.io). You don't need a Life account.

```sh
pnpm install
pnpm dev
```

Then open <http://localhost:4400/games/solitaire>. That's a small stand-in for Life, running on your machine with made-up players.

## How a game works on Life

Life shows your game in a frame on its own page, and tells you who's playing. You host the game wherever you like.

1. Your page asks Life's page for permission. Life asks the player the first time they play.
2. Life gives your page a code. Your server swaps it, with your game's secret, for an access token (OAuth 2.0 with PKCE).
3. Your server uses the token to read the player's name and picture, save scores and read the leaderboard.
4. When someone beats their best, your page can ask Life to open its share dialog. They choose whether to post it. Your game never posts for them.

[`packages/life`](packages/life) does all of this with nothing but `fetch` and Web Crypto, so it runs on any host:

```ts
// In the page
import { connectToLife } from '@life-games/life/frame'

const life = connectToLife('https://lifespace.social')
const { code, codeVerifier } = await life.authorize('player:read scores:write')
// ...send both to your server. Later:
await life.share(scoreId)
```

```ts
// On your server
import { createLife } from '@life-games/life/server'

const life = createLife({ api: 'https://api.lifespace.social', clientId, clientSecret })
const { accessToken } = await life.exchangeCode(code, codeVerifier)
const player = await life.player(accessToken)
const { id, isBest, rank } = await life.submitScore(accessToken, 1200, playthroughId)
```

On a phone, Life says how much of your frame the notch covers. Draw under it, and keep what's read or pressed clear:

```ts
life.onSafeArea(({ top, right, bottom, left }) => {
  /* in pixels */
})
```

Four things catch people out:

- **Cookies don't work.** Browsers block them in a frame on another site. Keep your session in memory and send it in a header. [`seal.ts`](packages/life/src/seal.ts) makes one without a database.
- **Don't trust a score from the page.** Anyone can change what a page sends. Solitaire sends its moves, and the server replays them.
- **You can't open a tab or leave the frame.** On a press, call `life.open('https://…')`. Life asks the player, then opens it. If it's a checkout, have your server hear from the payment provider, because the new tab can't talk to your page.
- **Only let Life frame you.** Send `Content-Security-Policy: frame-ancestors https://lifespace.social`.

## Make your own

Copy `games/solitaire` and change it, or start from nothing: a game can use any language, tools and host. You can charge for it or show ads if you want. It has to follow Life's rules, like everything else on Life.

When it's ready, submit it from your settings on Life. Someone at Life plays it before it goes on the Games page.

## What's here

| Path             | What                                                              |
| ---------------- | ----------------------------------------------------------------- |
| `games/*`        | The games. Anything about a game's host stays in its own folder   |
| `packages/life`  | Talking to Life, from the page and from the server                |
| `packages/dev`   | Pretend Life, and what runs it beside Vite                        |
| `graphics-maker` | A page and a command that draw animals, trees and people. **CC0** |
| `art`            | Life's logo and mascot. **Not open source**                       |

`pnpm check` runs the linter, types, tests and builds. `pnpm test:browser` plays the games in a real browser. GitHub runs `pnpm check` on each pull request, and never the browser checks, so run those on your own machine and merge only when they pass. For one game, run `pnpm --filter @life-games/far-afield test:browser`. They need Chromium once: `pnpm --filter @life-games/solitaire exec playwright install chromium`.

Before merging anything in Far Afield, run `pnpm --filter @life-games/far-afield test:onboarding`. It takes seconds, and gets from the title into a new game in Safari's engine and Chrome, as a phone, a tablet and a computer. It also needs `playwright install webkit` once. An iPhone's keyboard and toolbars aren't in there, so try changes to either on a real one.

## Licence

The code is [MIT](LICENSE). Pictures from the [graphics maker](graphics-maker) are [CC0](graphics-maker/LICENSE), so use them for anything. A credit would be lovely, but you don't have to. The [`art`](art) folder isn't: Life's logo, Dot and everything drawn from them are [all rights reserved](art/LICENSE). So are [Far Afield's icon and drawn name](games/far-afield/public/LICENSE). Use your own art in your own game.
