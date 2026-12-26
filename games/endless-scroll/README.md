# Dot and the Endless Scroll

A ten-minute RPG for [Life](https://lifespace.social), in 16-bit pixel art. People used to talk to each other in the town of Fullstop. Then something opened under the rocks, and one by one they went to have a quick look.

There's a town with a stall, four floors with eight turn-based fights, a level after every fight, and the Algorithm at the bottom.

## Play it on your machine

From the top of the repository:

```sh
pnpm install
pnpm --filter @life-games/endless-scroll dev
```

Open <http://localhost:4401/games/endless-scroll>. That's pretend Life, with made-up players.

Arrow keys or WASD walk, Enter chooses and Escape opens the bag or goes back. You can also tap where you want to go, or use a gamepad.

## How it's made

| Path                | What                                                                      |
| ------------------- | ------------------------------------------------------------------------- |
| `src/game`          | The whole game with no pictures: the rules, the numbers and the dice      |
| `src/client`        | The page: maps, battles, words and sound, on one canvas with no libraries |
| `src/server`        | Signing in, starting a run and saving a score. It runs on any host        |
| `netlify`, `*.toml` | What Netlify needs                                                        |
| `browser`           | Plays the game start to finish in a real browser                          |

The art comes from [`art/rpg`](../../art), which is Life's and isn't open source. The sounds are made in the browser from the notes in `src/client/sound.ts`.

**The score can't be made up.** The server picks the seed for the dice and seals it in a note. The page plays the game with that seed and keeps a list of what the player did, such as `buy:biro` and `attack`. At the end it sends the note and the list. The server plays the list again by the same rules and works out the score itself.

**There's no database.** The run is kept in the player's browser, so closing the page doesn't lose it. Life keeps the scores.

To change the difficulty, start with `src/game/data.ts`. The tests check that anyone can finish, even with no gear and only one move.

## Put it on Netlify

1. Make a project from the repository and set its **package directory** to `games/endless-scroll`. Leave the base directory empty. `netlify.toml` has the rest.
2. Set these. Keep the two secrets for functions only:

| Name                 | What                                                          |
| -------------------- | ------------------------------------------------------------- |
| `LIFE_ORIGIN`        | The Life site that shows the game: `https://lifespace.social` |
| `LIFE_API`           | `https://api.lifespace.social`                                |
| `LIFE_CLIENT_ID`     | From your game's settings on Life                             |
| `LIFE_CLIENT_SECRET` | From the same place. Life shows it once                       |
| `SESSION_SECRET`     | At least 32 random characters: `openssl rand -base64 32`      |

3. Deploy, then give Life the site's address as the game's address.

`LIFE_ORIGIN` is used when the game is built, so deploy again after you change it.
