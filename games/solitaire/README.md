# Solitaire

Klondike, turning one card at a time, with a leaderboard. It can only be played on Life.

## Scoring

| Move                              | Points |
| --------------------------------- | -----: |
| A card to its foundation          |     10 |
| A card from the waste to a column |      5 |
| Turning over a card in a column   |      5 |
| A card back off a foundation      |    −15 |
| Turning the waste back over       |   −100 |

The points for moves never go below nothing. A win adds 700,000 divided by the seconds it took. Anything under a minute counts as a minute.

A game you end without winning counts too, without the bonus.

## Keeping scores honest

The server picks each deal and seals it in a note, with who it's for and when it was dealt. The page sends the note back with a list of moves. The server replays them with the same rules the page uses ([`klondike.ts`](src/game/klondike.ts)), and works out the score and the time itself. Each deal counts once.

It doesn't stop someone writing a program to play for them. The page also has to know the whole deal, so a determined person can look at the hidden cards.

## How it's laid out

| Path         | What                                                                      |
| ------------ | ------------------------------------------------------------------------- |
| `src/game`   | The rules. Used by the page and the server                                |
| `src/client` | The page                                                                  |
| `src/server` | A function from a `Request` to a `Response`. It knows nothing of its host |
| `vercel`     | Everything about Vercel, with `vercel.json`                               |
| `browser`    | Plays a whole game in a browser, against the finished build               |

## Hosting it on Vercel

1. Import this repository, and set **Root Directory** to `games/solitaire`. `vercel.json` has the rest.
2. Add the settings in [`.env.example`](.env.example) before the first deploy. `LIFE_ORIGIN` is built into the page, so deploy again if it changes.
3. Give Life the project's production address. The address of a single deployment changes every time.

To move it to another host, serve `dist/page` as files, send `/api/*` to `createApp()` in `src/server/app.ts`, and send the headers in `src/server/headers.ts` with every response.
