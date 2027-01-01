# Far Afield

A wildlife photography game for [Life](https://lifespace.social), set in the real world. You walk around wild places, find real animals and photograph them. The photos earn coins for better cameras, lenses, boats and travel.

**The UK and Kenya are open**, with 72 maps, 7 towns and 13 areas of sea. More places will open later.

## Try it on your machine

From the top of the repository:

```sh
pnpm install
pnpm --filter @life-games/far-afield dev
```

Open <http://localhost:4402/games/far-afield>. That's pretend Life, with made-up players. Your game is kept in the browser, with a copy in `.saves`. To start again, delete it from the game's settings.

To play without Life, open <http://localhost:5182> instead. Opened outside Life's frame, the game stands on its own: nobody signs in and nothing links to Life. The first time, it asks for a name for the leaderboard. The menu's Backup and restore page has a save key, which gets the game back in another browser.

To skip ahead, stop the game and run `pnpm --filter @life-games/far-afield seed`. It replaces the copy in `.saves` with one from [`seeds/test`](seeds/test) that has coins, kit and a passport. If you've played since your last backup, the game asks which one to keep.

## How it's made

| Path                | What                                                                                                                        |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| [`seeds`](seeds)    | The whole world as plain text: places, maps, towns, routes and animals                                                      |
| `tools/world`       | The Python that worked out the maps. You don't need it to run the game                                                      |
| `src/seeds`         | Turns the seeds into the files the page asks for                                                                            |
| `src/world`         | Grows a map from its line in the seeds, and tells the time                                                                  |
| `src/art`           | Every drawing, and the colours for each season                                                                              |
| `src/play`          | The rules, which run on the player's device                                                                                 |
| `src/device`        | Saves and the base data, as the device keeps them                                                                           |
| `src/invite`        | The link and the picture for sharing what someone caught                                                                    |
| `src/offline`       | Keeps the page on the device, so it opens without a connection                                                              |
| `src/client`        | Everything you see, on a canvas with no libraries                                                                           |
| `src/server`        | Signing in, backups, the base data, and checking scores                                                                     |
| `netlify`, `*.toml` | What Netlify needs                                                                                                          |
| `browser`           | Plays in real browsers: `onboard.ts` starts a game in each, `keys.ts` plays with only a keyboard, `play.ts` plays all of it |

**Places open one at a time.** `seeds/base/places.csv` says which ones are open. A locked place is grey on the globe, and the build leaves out the names of its maps and towns, so there's nothing to find by looking through the page's files. They're still in this repository for anyone to read.

**Maps aren't stored.** Each one grows from its line in `seeds/base/maps.csv`, and comes out the same every time, on the page or on a server. If you change anything in `src/world/land.ts` that would move a tree or a river, raise `VERSION` there. If you change a map's line, put the old one in `maps-before.csv`, and the photos that were taken there still look as they did. `minutesPerGameDay` in `seeds/base/settings.json` sets how long a day lasts.

**People can have several games.** The title's Your games page lists them, last played first, and starts new ones. Nothing is kept for a new one until they've picked a town, and it never touches the others. Someone signed in with Life has up to six, numbered in `src/play/games.ts`, each with its own save, backup and score. Someone playing directly has a save key for each game, all remembered by the browser (`src/client/providers/direct.ts`), so each has its own name too.

**Whoever runs the game says who's playing.** Each way in is a provider, with a file in `src/client/providers` for the page and one in `src/server/providers` for the server. Life is one, and it also gets its own players' scores. Direct is the other, for anyone who opens the game's own address. To add another service, write its two files, then add it to `here.ts`, to `createApp` and, if it puts the game in a frame, to `frame-ancestors` in `src/server/headers.ts`. Put its name in front of its players' ids, because a save belongs to an id.

**Playing directly needs no account.** The page makes a save key such as `7KQ2M-XW4RT-9BHCE-0ZNVA`, and `src/play/key.ts` works out the player's id from it. Whoever has the key has the game, so the server never stores it. When a provider gives no name, the page asks for one (`src/client/profile.ts`), and it only leaves the browser for the leaderboard.

**Games live on the player's device.** Every rule in `src/play` runs there, and `src/device/saves.ts` keeps the result in the browser's own database, so nobody waits for a server and the game plays on without a connection. All of it goes through the small `Disk` in `src/device/disk.ts`. An app for a phone can give it SQLite instead of IndexedDB, and nothing else changes.

**The cloud has a copy.** `src/client/home.ts` sends one a minute after a new game begins, then about every ten minutes while there's something new, and tries to when they leave. Only new photos go, and it's all squeezed first. Signing in on another device brings the game back. If two devices have both moved on, the player picks which to keep. All of it's on one page in the menu, Backup and restore (`src/client/backups.ts`). A browser can forget what a page has kept, and Safari soon does for a game inside another site's frame, so the copy matters.

**The base data comes from the database.** It's everything about the world that's the same for everyone: places, animals, prices, drawings and words. Each time the game loads, it asks which release is the latest and gets only the files that changed, under a bar that says so. Each new build adds its own release the first time anyone asks. To change facts, prices or words without a build, edit the seeds and run `DATABASE_URL=… pnpm --filter @life-games/far-afield publish-data`. That's also how to go back to older data. If you change the shape of a file, raise `FORMAT` in `src/base.ts`, so that pages from before keep the data they can read.

**Scores are checked.** What's at a spot is worked out from the player's id, the place and the time (`src/play/nature.ts`). So each backup says what its best photos were made from, and `src/server/check.ts` takes them again: whether that animal was there for that player, whether they could have got there in time, and what it's worth. Only that counts on the leaderboard, whatever the save says. It stops edited saves, made-up photos, other people's photos and impossible speeds. It can't tell a person from a program that plays by the rules, and coins aren't checked, so someone who edits their save can own a better camera than they've paid for.

**There's one leaderboard for everyone.** It has one line for each player, for their best game, and shows where they play, from the list in `src/play/platform.ts`. Every score goes there first, and then to the provider's own leaderboard if it has one, as Life does. Everyone picks their own name for it. A Life player is asked when they first open it, and until then it says "No name yet", because their Life name only goes to Life. Nobody checks the names people choose. To take someone off, set `hidden` to true on any of their rows in the `scores` table.

**Quests are made for each player.** `src/play/quests.ts` writes them from where someone is, what they've photographed and what they own, so no two people follow the same line. Any fare is paid for, and the animal they're looking for will be there.

**What happens is written at the top left.** `log.add` in `src/client/log.ts` writes a line, and its kind gives it a colour: `state` is for what's happening to the player, such as getting wet or casting. Give something that keeps changing an `about`, and each line takes the place of the last one.

**Everything to find is marked the same way.** Grass and trees rustle and water splashes, whoever's there. Near enough, one badge shows over it, and it's faint without the kit for it. `src/client/signs.ts` draws all of that, and says what each kind of spot needs. The arrow at the edge of the screen only points to what someone has the kit for.

**Distances go by an animal's size.** A big one shows itself from further off, which `sightOf` in `src/play/meet.ts` works out, and it wants more room before it runs, which is in `src/play/fear.ts`. How much of a photo it has to fill goes by its size too, in `src/play/score.ts`. The server works out every photo's score again with that, so changing it changes old scores.

**Fishing takes patience.** There's more water to fish than there are fish, and `rising` in `src/play/nature.ts` says where they are. They move when the animals do. Whether a cast catches anything, what and how long it takes are all settled by `biting`, mostly from how rare the fish is, and the page gives nothing away until then. After two to four fish a spot has none left for two of the game's days of real time, so waiting from the menu doesn't bring them back. The exception is a spot with the fish a quest is about.

**Photos aren't pictures.** A saved photo is a few hundred bytes: where, when, how wide, and which animals. The page draws it again whenever you look. In Postgres they're packed together, 128 to a row, which `src/server/pack.ts` gets down to about 35 bytes each.

**Photos lead to the guidebook.** Pressing one, wherever it is, opens the first page it's on, which `pageFor` in `src/play/chapters.ts` works out. The page links to everything else in the photo, and pressing the photo there shows it larger, with when and how it was taken. An animal's page has the best photo of it, so a photo that isn't anyone's best goes on the first page of an animal in it until they leave.

**Sharing a catch is an invite.** An animal's page in the guidebook has a Share button once it's been photographed. The link, such as `/caught/lion/group`, says only which animal and whether there was one, a pair or a group, so nothing about the player or their photo goes online. `src/invite` answers it with the game's own page and the right tags for a chat or a post, and draws the preview from the same art as the game, in the design system's style. Netlify keeps each picture until the next release. `words.ts` knows a pride from a flock. `caught` links need the finished build, so while developing they just open the game.

**Animals are recipes.** Each one is a line in `seeds/base/wild.csv` with a body, some features and its colours, and `src/art` draws it. A big cat is one body with many coats: `lioness pattern=rosettes` is a leopard, and `pony pattern=stripes` is a zebra. `src/art/patterns.ts` has the coats, and any of them goes on any animal.

**So is everything that grows.** Each one is a line in `seeds/base/plants.csv`, such as `tree trunk=forked leaves=layered`, built from a base trunk, leaves, bark, blossom and fruit. Grasses and flowers have base blades, stems and heads. The season changes them all. `src/art/living.ts` draws anything alive from its line, and `src/art/shapes.ts` lists every choice.

**People are layers.** `src/art/person.ts` draws someone from any of eight sides. Each part says how near it is from there and the nearest is drawn last, so give anything new a depth and don't rely on the order of the code. In a wheelchair, legs are kept apart because the rest of them sits lower. `src/art/bike.ts` has the bicycle, and the wheel that clips to a wheelchair instead. `person.test.ts` checks that left and right match, and that nothing covers a hand or a face.

**The weather is worked out, never saved.** `src/world/weather.ts` turns a day, an hour and a place into wind, cloud, rain, snow, fog and storms, and how much snow is lying. Everyone somewhere shares it, and a photo is drawn again in the weather it was taken in, so changing those sums changes old photos.

**Phones stay cool.** Every dot drawn is heat, so the game draws no more pictures or dots than the graphics quality allows, and none behind an open panel. In `src/client/scene.ts`, things are drawn once and kept, with their empty edges cut off, and anything out of view is left out. Blurs are slow, so never draw one every frame. The shadows of what stands still are drawn about ten times a second and kept in between, and each call to the canvas is work for a phone's processor, so make as few as you can.

**Graphics quality has five levels**, all in `src/client/quality.ts`: how sharp and how smooth it is, and how much of the plants, shadows and weather is drawn. Until someone moves the slider, the game chooses. It starts from what the browser says about the device, with phones at Medium because they have no fan, and goes down a level for a day if pictures keep coming late while they walk. Low Power Mode on an iPhone halves the screen's frames, which isn't the game being slow, so that doesn't count. A level can change only how things look, never what can be found, walked into or hidden behind, and photos are always drawn in full.

**Loading.** The title's bar counts the bytes of the base data that this device doesn't have yet, which is usually none. When there's a new version, Reload skips the title and goes back to the same spot. Sound then waits for the first press, because browsers insist.

**Fitting a phone.** In a browser the game is as tall as what's showing (`100dvh`), and the browser colours its own bars and the space round a notch to match `theme-color` and the page's background, which are the same green. It's pinned and never scrolls, or a phone's keyboard moves it and presses miss their buttons. `viewport-fit=cover` lets the map run under a notch wherever the browser allows, and whatever's read or pressed is inset by `--clear-top` and its siblings in `styles.css`. Only the installed app has the whole screen, and iOS 26 gives it that only if the page is as tall as the screen, which `styles.css` sees to. No test browser does the same, so check it on an iPhone. A page can be made to draw under an iPhone's notch and toolbar from a tab, by scrolling it there, but it was slower and it's not worth doing again. Inside Life, the browser's own measure of the notch can be wrong, so Life sends it. Safari drags even a page that fits, so `src/client/touch.ts` stops any swipe that isn't on something meant to scroll.

**Playing offline.** The save, the photos and the base data are in the browser's database, and `src/offline` keeps the page itself: a service worker with every file the game is made of, apart from what only shops and installers ask for. `kept.ts` makes its list as the last part of a build, so a new picture or font is in it without being added anywhere. It goes online only for a new version or new base data, to sign in, to save or restore in the cloud, and for the leaderboard and articles and real photos they haven't opened yet. A new version is fetched whole in the background, only the files that changed, each checked against its hash. On the title the page then moves to it by itself, and during a game it offers Reload. Inside Life there's no worker, because the game can't open there without Life, and there's none while developing.

**Full screen on a phone.** An installed app has the whole screen. Where the browser offers to install it, `src/client/full-screen.ts` passes that on. An iPhone never offers and no page can hide its address bar, so there it says how to add the game to the Home Screen. iOS reads the tags in `index.html` when it's added, so after changing one, remove the icon and add it again. That copy starts without anything the browser kept, apart from cookies, so `providers/direct.ts` puts the save keys in one and the games come back from the cloud.

**The icon, the manifest and the badges are pictures.** They're made in the Far Afield design system and copied here: `public` has the icons, the link preview and what `site.webmanifest` needs to install the game, and `src/client/badges` has one picture for each achievement. A new achievement needs one too, named after its id, and until it has one it gets a plain badge. Keep `display` in the manifest at `standalone`, because `full-screen.ts` looks for it. Netlify's `URL` fills in the address that a link preview needs.

**Walking.** On a computer people walk with keys. On a touch screen they have a joystick that appears wherever a thumb is held down and dragged (`src/client/stick.ts`), and a mouse never starts it. On open ground everyone walks at one speed however they do it, and a bicycle is the only way to go faster on land: `WALK` and `CYCLE` in `src/client/game.ts`. Pressing the map never walks anyone anywhere. On a phone, only buttons take touches: where they are, their quest and the feed let a thumb through, apart from an achievement in the feed, which opens where it's listed, so keep it that way when adding anything over the map.

**Shrubs, water and rain slow people down.** A map's `solid` tiles are still where nothing else can be, but `soft` says which of them people can push through: shrubs, and water up to `DEEP` in `src/world/land.ts`, where it's drawn darker. Trees, rocks and the thick growth round the edge stop everyone. `src/play/wet.ts` has how fast each is, and how wet someone gets from wading and rain. Being wet slows them on land until they dry. A rain jacket keeps the rain off and waders keep the water out, only while they're worn. Nobody cycles through any of it, so they get off and back on by themselves.

**Nobody's lost behind a panel.** By the edge of a map the view goes past it, so whoever's walking stays out of the corners, where the panels are (`src/client/follow.ts`). What's out there is the map again, as in a mirror, except that sea goes on. It's never in a photo, apart from its ground, and nobody can go there. Where there's still not enough room, such as on a phone on its side, a panel they come close to fades. Panels are only measured when one changes size, so it costs nothing while they walk.

**Everything has a key, and nothing needs a mouse.** `ACTIONS` in `src/client/settings.ts` lists what keys do, and people can change any of them, arrows, Enter and Escape included. So never look for a key by name: ask `actionFor` what it does, and write it with `keyFor`. In a panel, `src/client/reach.ts` moves between whatever can be pressed, and can show a key on each. It finds them for itself as long as they're real buttons, links or fields. For a button with its own key, add an action and wrap it in `keyed`. On the world map the same keys go from one country, or one of its maps, to the next. `pnpm --filter @life-games/far-afield test:keys` plays with only a keyboard, and fails if there's anything it can't reach.

**Vimium and the like see keys first.** So `src/client/grip.ts` gives the focus to an empty `<object>` while people walk, because those tools leave every key alone when something embedded has it. They take the focus away for Escape and keep the key, so the game counts that as Escape. In panels the focus is on real buttons, so that their own labels work. There Vimium has most letters first, so the game doesn't offer X if Vimium is there.

**Pinching.** `src/client/gestures.ts` turns fingers into drags, pinches, presses, double presses and flicks. Two fingers zoom the camera, the globe and a country's map, and whatever's under them stays under them. There's always a button or a slider that does the same.

**There are no sound files.** The page makes every sound with the browser's own Web Audio. `src/client/music` writes a new tune each time from a few ingredients: each part of a country has a scale, a rhythm and instruments in `traditions.ts`, and each landscape makes it fuller, slower or further away. Each animal's call is a line of numbers in `seeds/base/sounds.csv`, [described in words by an AI](tools/sounds/README.md) and checked against real recordings where there were some. `src/client/voices` works a call out just before it's needed, so a phone has little to do while it plays. A bird to be found sings its own song, clear and from one side. Far-off animals are faint and echoing, and `src/client/calls.ts` says which ones call and when. One is only heard on maps where it lives, and never while the same bird sings close by. Opening a new country means [describing its music in words](src/client/music/README.md) and turning that into a recipe, which the tests hold to the description.

**Facts are looked up, not stored.** When someone presses “Learn more”, `src/client/library.ts` asks Wikipedia about the animal's scientific name, or the article for a habitat or an area in `seeds/base/articles.csv`, and GBIF for its conservation status. The player's own browser asks, so each player has their own share of Wikipedia's limits, and Wikipedia and GBIF see their IP address. It keeps the plain text of the parts worth reading and drops the rest, links included.

**Every area has its own pages in the guidebook.** They open on a view of it, drawn by `src/client/area-scene.ts`, with up to 16 animals it's known for. It's across two pages, or all on one page on a phone. `src/play/area.ts` picks them: what lives in few other areas comes first, then whatever's rare or big, and not too many of one kind. Areas that share most of their animals each have some luck in it, so they don't all look the same. After that come pages for each kind of animal, with everything that could ever be there. Small kinds share a page. An area with 16 animals or fewer has them all in the view, and no pages by kind. An animal is a shape until there's a photo of it. The last two pages are about the real place. Their photos are the player's best view, which is the one with the most animals in the widest shot, and the first one in the area's article that isn't a map or a flag. With neither, there's a view from the game. A new map, town or sea needs a line in `articles.csv`.

**Real photos sit beside theirs.** Until someone has photographed an animal, its page in the guidebook has only its shape in a dotted line. Their photo goes over that, and `src/client/album.ts` puts one from the animal's Wikipedia article a little behind it, with who took it and the licence. The browser keeps the photo, so it's there offline after the first look. An article with no picture, or only a map or a drawing, adds nothing. `realPhoto` in `src/client/learn.ts` gets the photo of anything that has an article.

**Every open town has a plan of its own.** They're in `src/world/plans.ts`: its streets, where each building, stall, lamp and fence goes, and its landmark. `src/art/local.ts` has its houses, roofs, fences and flag, and `src/art/landmarks.ts` its landmark. `towns.csv` says which plan and landmark it has, and whether it's a city, a town or a village, which is what the game calls it. Farm animals live in the fields (`pen` in `wild.csv`), a different kind in each, and cats and dogs are in the streets (`pet`). None of them takes fright. A town with a plan is in its second edition: photos from before still show the streets as they were, from `firstPlan`. So never change a plan that photos have been taken in. Add another edition.

**Every shop has its own look.** They're in `src/client/stores`, one file each, and share the pieces in `pieces.ts`. Nothing in them is a picture file: `views.ts` draws the fronts, the goods and the animals with the game's own drawings, and `route-map.ts` zooms the world map to fit a journey. `seeds/base/views.csv` says what's in the picture of each town and sea, so a new one needs a line there.

**Choices are shown, not named.** `src/client/maker.ts` is where someone chooses how they look, once, when they start. Every choice is drawn on them as they are now, and the view moves in on whichever part they're changing. To add a choice, add it to `CHOICES` in `src/art/person.ts` and draw it. A new part also needs a tab in `TABS` and a place to look in `CROPS`.

**Clothes are things to own.** After the start people can change only their clothes, and only into ones they have. Each is a line of kind `wear` in `seeds/base/kit.csv`, and its last column says what it looks like, such as `hat=cap hatColour=red`. One with several pieces is an outfit, and each piece can be worn with anything else. Its shop is `clothes`, `outdoor`, or `start` for the outfits to choose from at the beginning. With no shop it can't be bought, so name it in the `gift` column of `achievements.csv`. `src/play/clothes.ts` has the rules. Clothes that do something only do it while they're worn. Games from before this keep what they had on. A new hat, coat or anything else to draw also needs a picture in `WEAR` in `src/art/things.ts`.

**Names and borders are a judgement.** `seeds/base/decisions.csv` lists each one with our reason. If you think one is wrong, open an issue.

**You can use the drawings too.** The [graphics maker](../../graphics-maker) draws anything alive in the game, or something new, as an SVG or a PNG that's free to use for anything.

## Put it on Netlify

Follow the steps for [Dot and the Endless Scroll](../endless-scroll/README.md#put-it-on-netlify), but set the package directory to `games/far-afield`.

Ours is linked to this repository, so whatever's merged to `main` goes live, and each pull request gets a preview. Releases that don't change the game are skipped.

Saves go in [Netlify Blobs](https://docs.netlify.com/build/data-and-storage/netlify-blobs/), which needs no setting up. Blobs can't put scores in order, so each player only sees their own there. To have the whole leaderboard and keep everything in Postgres, as ours does on [Neon](https://neon.com)'s free plan:

1. Make a database. The server makes the tables in [`schema.sql`](schema.sql) itself when it first needs them.
2. Add its connection string to the Netlify project as a secret called `DATABASE_URL`, and deploy again.

**Previews** use the same Netlify project with their own values, so they never touch real games. Make a `staging` branch of the database, then give `DATABASE_URL`, `SESSION_SECRET` and `LIFE_CLIENT_SECRET` a separate value for Deploy Previews. If your project isn't linked to a repository, upload a zip to Netlify's [build API](https://open-api.netlify.com/#tag/build/operation/createSiteBuild) with `draft=true` to get a preview instead of a live deploy.

Games already in Netlify Blobs move over when their players come back. To keep saves somewhere else, write another `Store` like the ones in `src/server`.
