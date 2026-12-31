# Far Afield

A wildlife photography game for [Life](https://lifespace.social), set in the real world. **It's still being built.** So far you can turn the globe, look at the maps of the UK and Kenya, and walk around them. There are no animals or photos yet, and nothing is saved.

## Try it on your machine

From the top of the repository:

```sh
pnpm install
pnpm --filter @life-games/far-afield dev
```

Open <http://localhost:4402/games/far-afield>. That's pretend Life, with made-up players.

## How it's made

| Path                | What                                                                   |
| ------------------- | ---------------------------------------------------------------------- |
| [`seeds`](seeds)    | The whole world as plain text: places, maps, towns, routes and animals |
| `tools/world`       | The Python that worked out the maps. You don't need it to run the game |
| `src/seeds`         | Turns the seeds into the files the page asks for                       |
| `src/world`         | Grows a map from its line in the seeds, and tells the time             |
| `src/art`           | The drawings and their colours for each season                         |
| `src/client`        | The globe, the country maps and walking, on a canvas with no libraries |
| `src/server`        | Signing in with Life. It runs on any host                              |
| `netlify`, `*.toml` | What Netlify needs                                                     |
| `browser`           | Looks round the world in a real browser                                |

**Places open one at a time.** `seeds/base/places.csv` says which ones are open. A locked place is grey on the globe, and the build leaves out the names of its maps and towns, so there's nothing to find by looking through the page's files. They're still in this repository for anyone to read.

**Maps aren't stored.** Each one grows from its line in `seeds/base/maps.csv`, and comes out the same every time, on the page or on a server. If you change anything in `src/world/land.ts` that would move a tree or a river, raise `VERSION` there. `minutesPerGameDay` in `seeds/base/settings.json` sets how long a day lasts.

**Names and borders are a judgement.** `seeds/base/decisions.csv` lists each one with our reason. If you think one is wrong, open an issue.

## Put it on Netlify

Follow the steps for [Dot and the Endless Scroll](../endless-scroll/README.md#put-it-on-netlify), but set the package directory to `games/far-afield`.
