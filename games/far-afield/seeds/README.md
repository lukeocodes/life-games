# Seeds

Everything Far Afield knows about the world, as plain text you can read and correct.

| File                    | What's in it                                                                                                                                                   |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `base/places.csv`       | The 249 places on the ISO 3166-1 list. `released` says which ones are open                                                                                     |
| `base/nations.csv`      | England, Scotland, Wales and Northern Ireland                                                                                                                  |
| `base/regions.csv`      | Regions that run some of their own affairs, and what they're made of                                                                                           |
| `base/decisions.csv`    | Our own list of names and disputed places, with what we decided and why                                                                                        |
| `base/biomes.csv`       | The 23 landscapes                                                                                                                                              |
| `base/maps.csv`         | Every map: its landscape, its size, the sides that are sea, and the maps you can walk to. `KE-05@E38` means Samburu is on the east side, 38% of the way down   |
| `base/maps-before.csv`  | Maps as they were before they were redrawn. Photos say which edition of a map they were taken on, and are drawn with it                                        |
| `base/towns.csv`        | Towns, and camps where nobody lives. Says which are cities, which plan each open one has, and its landmark                                                                                                                            |
| `base/routes.csv`       | Flights and trains between open towns                                                                                                                          |
| `base/animals.csv`      | Every animal, how rare it is and where it lives                                                                                                                |
| `base/wild.csv`         | Each animal in an open place: when and where to find it, how shy it is, how long it is and how to draw it                                                      |
| `base/sounds.csv`       | What each animal sounds like, for the game to play. [How to add one](../tools/sounds/README.md)                                                                |
| `base/plants.csv`       | Trees, bushes, grasses, reeds, ferns and flowers: how to draw each, the landscapes and maps it grows on, whether it likes water or towns, and how common it is |
| `base/plants.csv`       | Trees and bushes: how to draw each, the landscapes and maps it grows on, whether it likes water or towns, and how common it is                                 |
| `base/drawings.json`    | Animals drawn by hand. The rest are drawn from `wild.csv`                                                                                                      |
| `base/kit.csv`          | Cameras, lenses, outdoor kit and boats                                                                                                                         |
| `base/prices.csv`       | What travel costs                                                                                                                                              |
| `base/jobs.csv`         | Jobs, which are three each day, and what they pay                                                                                                              |
| `base/achievements.csv` | Achievements, and how to earn them                                                                                                                             |
| `base/sea.csv`          | Areas of sea, the port each one is reached from, and the size of boat it needs                                                                                 |
| `base/articles.csv`     | The Wikipedia article for each habitat, each map, town, landmark and sea, and for any animal whose scientific name doesn't lead to the right one                         |
| `base/settings.json`    | Numbers the whole game shares, such as the length of a day                                                                                                     |
| `base/world.json`       | The outline of every place, for the globe                                                                                                                      |
| `base/outlines/*.json`  | The outline of every map in one place                                                                                                                          |
| `test`                  | Made-up data for development. Never used in production                                                                                                         |

## Drafts

Rows marked `draft` were named by a script and nobody has checked them. In `decisions.csv` and `routes.csv`, `checked` says whether someone has compared the row with its source. Check a place's rows before you release it.

Every plant's scientific name in `plants.csv` was matched with GBIF, which has records of it in that country. The maps, flowering times and how common each is are from general knowledge.

The lengths, habits and homes in `wild.csv` are written from general knowledge, and nobody has checked each one against a source yet.

## Making them again

The maps, towns and outlines come from [`tools/world`](../tools/world):

```sh
pip install -r requirements.txt
python world.py .cache
python seeds.py .cache
```

Unzip [Ecoregions2017](https://storage.googleapis.com/teow2016/Ecoregions2017.zip) into `.cache/eco` first. The rest downloads itself.

**Don't do this for a place once players have saved photos there.** A photo remembers its map's id, and running the tools again can change them.

### More areas in a country

`world.py` finds areas by itself. For more of them, and real ones, choose them by hand as we did for the UK:

1. List them in `tools/world/areas/GB.csv`, with a landscape, a size and a few points inside each. Everywhere goes to the nearest point. `areas/GB.json` has the country's parts and the few things a program can't see, such as ferries.
2. Run `python areas.py .cache GB`. If the country's already open, add `--released`, so that old maps go into `maps-before.csv` and old photos still look as they did.
3. Keep an area's id if it's the same place, even if its name or its edges change. New ones get new ids.
4. If there's a new landscape, give it a row in `biomes.csv`, a way to grow in `src/world/biomes.ts` and colours in `src/art/palette.ts`. Landscapes belong to no country, so the next one can use them too.
5. Say what lives there in `wild.csv` and what grows there in `plants.csv`, and give each new area and landscape a line in `articles.csv`.

The tests say if anything's missing, such as a kind of spot with no animals.

## Where it comes from

| Source                                                        | Used for                                      | Licence        |
| ------------------------------------------------------------- | --------------------------------------------- | -------------- |
| [Natural Earth](https://www.naturalearthdata.com)             | Outlines, disputed areas, cities and airports | Public domain  |
| [Ecoregions2017](https://ecoregions.appspot.com) by RESOLVE   | Which landscape is where, and draft map names | CC BY 4.0      |
| [Unicode CLDR](https://cldr.unicode.org)                      | English names of places and regions           | Unicode-3.0    |
| ISO 3166                                                      | Which places count, and their codes           | Codes only     |
| [GBIF](https://www.gbif.org), only records under CC0 or CC BY | Checking which countries an animal lives in   | CC0, CC BY 4.0 |

Outlines and disputed areas start from Natural Earth, and `decisions.csv` changes them. Where the United Nations has a position, it wins. We read the UN's maps but never copy them, because their terms don't allow it.

We compared our outlines with the [World Bank's official boundaries](https://datacatalog.worldbank.org/search/dataset/0038272) and decided not to use them. They're Natural Earth's outlines too, but they draw Taiwan as part of China, and join places like Martinique and Svalbard to France and Norway. Everywhere else, the only big differences are areas in `decisions.csv`. We couldn't compare Russia and Fiji, because their shapes are broken in that file.
