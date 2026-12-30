# Far Afield

A wildlife photography game for [Life](https://lifespace.social), set in the real world. **It's still being built.** So far you can turn the globe, and look at the maps of the UK and Kenya. You can't walk around or take photos yet.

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
| `src/client`        | The globe and the country maps, on a canvas with no libraries          |
| `src/server`        | Signing in with Life. It runs on any host                              |
| `netlify`, `*.toml` | What Netlify needs                                                     |
| `browser`           | Looks round the world in a real browser                                |

**Places open one at a time.** `seeds/base/places.csv` says which ones are open. A locked place is grey on the globe, and the build leaves out the names of its maps and towns, so there's nothing to find by looking through the page's files. They're still in this repository for anyone to read.

**Names and borders are a judgement.** `seeds/base/decisions.csv` lists each one with our reason. If you think one is wrong, open an issue.

## Put it on Netlify

Follow the steps for [Dot and the Endless Scroll](../endless-scroll/README.md#put-it-on-netlify), but set the package directory to `games/far-afield`.
