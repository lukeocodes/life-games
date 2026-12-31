# Far Afield

A wildlife photography game for [Life](https://lifespace.social), set in the real world. You walk around wild places, find real animals and photograph them. The photos earn coins for better cameras, lenses, boats and travel.

**The UK and Kenya are open**, with 42 maps, 7 towns and 13 areas of sea. More places will open later.

## Try it on your machine

From the top of the repository:

```sh
pnpm install
pnpm --filter @life-games/far-afield dev
```

Open <http://localhost:4402/games/far-afield>. That's pretend Life, with made-up players. Your game is kept in `.saves`, so delete that folder to start again.

To play without Life, open <http://localhost:5182> instead. Opened outside Life's frame, the game stands on its own: nobody signs in, nothing links to Life, and there's no leaderboard. The browser keeps a sealed key to the save, and the settings can copy it to another browser.

To skip ahead, stop the game and run `pnpm --filter @life-games/far-afield seed`. It replaces your saved game with one from [`seeds/test`](seeds/test) that has coins, kit and a passport.

## How it's made

| Path                   | What                                                                   |
| ---------------------- | ---------------------------------------------------------------------- |
| [`seeds`](seeds)       | The whole world as plain text: places, maps, towns, routes and animals |
| `tools/world`          | The Python that worked out the maps. You don't need it to run the game |
| `src/seeds`            | Turns the seeds into the files the page asks for                       |
| `src/world`            | Grows a map from its line in the seeds, and tells the time             |
| `src/art`              | Every drawing, and the colours for each season                         |
| `src/studio`           | The graphics maker: the page at `/make/`, and what `pnpm draw` uses    |
| [`graphics`](graphics) | An SVG of everything alive in the game                                 |
| `src/play`             | The rules, which the page and the server share                         |
| `src/client`           | Everything you see, on a canvas with no libraries                      |
| `src/server`           | Signing in, guests, saves, and the last word on every rule             |
| `netlify`, `*.toml`    | What Netlify needs                                                     |
| `browser`              | Plays the whole game in a real browser                                 |

**Places open one at a time.** `seeds/base/places.csv` says which ones are open. A locked place is grey on the globe, and the build leaves out the names of its maps and towns, so there's nothing to find by looking through the page's files. They're still in this repository for anyone to read.

**Maps aren't stored.** Each one grows from its line in `seeds/base/maps.csv`, and comes out the same every time, on the page or on a server. If you change anything in `src/world/land.ts` that would move a tree or a river, raise `VERSION` there. `minutesPerGameDay` in `seeds/base/settings.json` sets how long a day lasts.

**The server decides.** It says what's at each spot, what a photo is worth and which fish bites. The page only finds out what an animal is once you're near it, so reading the page's code won't find the rare ones.

**Quests are made for each player.** `src/play/quests.ts` writes them from where someone is, what they've photographed and what they own, so no two people follow the same line. Any fare is paid for, and the animal they're looking for will be there.

**Photos aren't pictures.** A saved photo is a few hundred bytes: where, when, how wide, and which animals. The page draws it again whenever you look.

**Animals are recipes.** Each one is a line in `seeds/base/wild.csv` with a body, some features and its colours, and `src/art` draws it. A big cat is one body with many coats.

**So are trees.** Each one is a line in `seeds/base/plants.csv`, such as `tree trunk=forked leaves=layered`, built from a base trunk, leaves, bark, blossom and fruit. The season changes them. `src/art/living.ts` draws anything alive from its line, and `src/art/shapes.ts` lists every choice.

**Names and borders are a judgement.** `seeds/base/decisions.csv` lists each one with our reason. If you think one is wrong, open an issue.

## Make your own graphics

Everything alive in the game is drawn from a line of text, and you can use the same drawings for anything you like. There are two ways to make one, and both save SVG or PNG.

**On a page.** Open `/make/` beside the game, such as <http://localhost:5182/make/> on your machine. Start from anything in the game or a blank shape, change it, and save it. The page's address is a link to your drawing.

**From the command line.** Run these at the top of the repository:

```sh
pnpm draw red-fox                       # Something from the game
pnpm draw red-fox lion --png --size 512 # Two of them, as PNGs
pnpm draw "quad cat stripes #d9824a"    # Something new: a shape, some words, then colours in order
pnpm draw "english-oak season=autumn"   # A plant in one season. It shows them all otherwise
pnpm draw "red-fox #dd6a2a=#4a90d9"     # One colour swapped for another
pnpm draw --list owl                    # Search everything in the game
pnpm draw --shapes quad                 # What a shape can have
```

[`graphics`](graphics) has an SVG of every animal, plant and person in the places that are open. If you change a drawing or a line in the seeds, run `pnpm draw --all` to draw them again. A test fails if you forget.

They're MIT, like the code. To add a new shape, or a new word for one, draw it in `src/art` and list it in `src/art/shapes.ts`. The page and the command line both read that list.

## Put it on Netlify

Follow the steps for [Dot and the Endless Scroll](../endless-scroll/README.md#put-it-on-netlify), but set the package directory to `games/far-afield`.

Saves go in [Netlify Blobs](https://docs.netlify.com/build/data-and-storage/netlify-blobs/), which needs no setting up. To keep them in Postgres instead, as ours does on [Neon](https://neon.com)'s free plan:

1. Make a database, and run [`schema.sql`](schema.sql) on it.
2. Add its connection string to the Netlify project as a secret called `DATABASE_URL`, and deploy again.

**Previews** use the same Netlify project with their own values, so they never touch real games. Make a `staging` branch of the database, then give `DATABASE_URL`, `SESSION_SECRET` and `LIFE_CLIENT_SECRET` a separate value for Deploy Previews. If your project isn't linked to a repository, upload a zip to Netlify's [build API](https://open-api.netlify.com/#tag/build/operation/createSiteBuild) with `draft=true` to get a preview instead of a live deploy.

Games already in Netlify Blobs move over when their players come back. To keep saves somewhere else, write another `Store` like the ones in `src/server`.
