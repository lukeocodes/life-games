"""Cut one open place into areas that were chosen by hand, and work out which are neighbours.

    python areas.py CACHE_FOLDER PLACE [--released]

It needs two files for the place, such as `areas/GB.csv` and `areas/GB.json`.

- The CSV lists each area's landscape, its size, and some points inside it. Everywhere belongs to the
  area with the nearest point, inside its own part of the country.
- The JSON says which `parts` a country has, by the start of their ids and their names in Natural
  Earth. A country that's all one has `{"KE": "Kenya"}`. `joined` areas don't touch, but a ferry or a
  bridge joins them. `apart` ones only touch over an estuary or at a corner. `sea` is the sides that
  are sea, where the outline alone gets it wrong.

It rewrites the place's rows of `maps.csv` and its outline, and leaves every other place alone. Saved
photos point at a map's id, so never give an id to somewhere else. If people have already played on
the maps that are there now, pass `--released`: any that change keep their old row in
`maps-before.csv`, and photos from before are drawn with it.
"""

import csv, json, math, os, sys
from collections import defaultdict

import numpy as np
import shapely
from scipy.spatial import cKDTree

import seeds
from world import CACHE, HERE, SEEDS, polygons, read, rows

STEP = 0.02


def cut(shape, areas):
    """Give every square of a fine grid to the area with the nearest point, and smooth the edges."""
    west, south, east, north = shape.bounds
    squash = math.cos(math.radians((south + north) / 2))
    xs, ys = np.arange(west - STEP, east + 2 * STEP, STEP / squash), np.arange(south - STEP, north + 2 * STEP, STEP)
    gx, gy = np.meshgrid(xs, ys)
    points = [(n, float(p.split()[0]) * squash, float(p.split()[1])) for n, a in enumerate(areas) for p in a["points"].split("|")]
    _, near = cKDTree([p[1:] for p in points]).query(np.c_[gx.ravel() * squash, gy.ravel()])
    grid = np.array([p[0] for p in points])[near].reshape(gx.shape)
    w, h = STEP / squash / 2, STEP / 2
    cells = [shapely.union_all(shapely.box(gx[grid == n] - w, gy[grid == n] - h, gx[grid == n] + w, gy[grid == n] + h, ccw=True)) for n in range(len(areas))]
    # Squares meet exactly once they're snapped
    cells = [shapely.set_precision(c, 1e-6) for c in cells]
    cells = list(shapely.coverage_simplify(np.array(cells), STEP * 2.5))
    return {a["id"]: shapely.union_all(polygons(shapely.make_valid(c).intersection(shape))) for a, c in zip(areas, cells)}


def put_away(header, before, made):
    """Keep the old rows of maps that have changed, each as an edition that photos can ask for."""
    path = os.path.join(SEEDS, "maps-before.csv")
    kept = rows(path)
    now = {m["id"]: {k: str(v) for k, v in m.items()} for m in made}
    for r in before:
        if r["id"] in now and now[r["id"]] != r:
            edition = 1 + max((int(k["edition"]) for k in kept if k["id"] == r["id"]), default=0)
            kept.append({"edition": edition, **r})
    with open(path, "w", encoding="utf-8", newline="") as file:
        out = csv.DictWriter(file, ["edition", *header], lineterminator="\n")
        out.writeheader()
        out.writerows(kept)


def main():
    place = sys.argv[2]
    with open(os.path.join(HERE, "areas", place + ".json"), encoding="utf-8") as file:
        how = json.load(file)
    joined, apart = ({frozenset(pair) for pair in how[k]} for k in ("joined", "apart"))
    part = lambda id_: next(p for p in how["parts"] if id_.startswith(p))
    units = read("ne_10m_admin_0_map_subunits")
    units = units.set_index("SUBUNIT").geometry
    wanted = rows(os.path.join(HERE, "areas", place + ".csv"))
    shapes = {}
    for nation, name in how["parts"].items():
        shapes |= cut(units[name], [a for a in wanted if part(a["id"]) == nation])
    names = {a["id"]: a for a in wanted}
    seeds.LAND = seeds.land_grid()
    light = {k: shapely.make_valid(s.simplify(0.01)) for k, s in shapes.items()}
    links = defaultdict(set)
    for a in light:
        for b in light:
            if a >= b:
                continue
            pair = frozenset((a, b))
            # They need a real stretch of border, or there'd be a sign to somewhere they barely touch
            shared = shapely.length(shapely.intersection(light[a].buffer(0.015), light[b].buffer(0.015)).boundary) / 2
            touch = light[a].distance(light[b]) < 0.005 and shared > 0.11
            if (touch or pair in joined) and pair not in apart:
                links[a].add(b)
                links[b].add(a)
    path = os.path.join(SEEDS, "maps.csv")
    before = rows(path)
    header = list(before[0])
    # Maps of other places that lead here keep their ways in
    abroad = defaultdict(list)
    for r in before:
        if r["place"] != place:
            for way in r["next_to"].split():
                if way.startswith(place):
                    abroad[way.split("@")[0]].append(r)
    made = []
    for id_, shape in shapes.items():
        at = light[id_].representative_point()
        m = {"id": id_, "at": at}
        others = [{"id": o, "at": light[o].representative_point()} for o in sorted(links[id_])]
        others += [{"id": r["id"], "at": shapely.Point(float(r["lon"]), float(r["lat"]))} for r in abroad[id_]]
        out, sea = seeds.ways(m, others, how["sea"].get(id_, seeds.coasts(light[id_])))
        made.append({"id": id_, "place": place, "part": part(id_) if part(id_) != place else "", "name": names[id_]["name"], "biome": names[id_]["biome"], "size": names[id_]["size"],
                     "lon": round(at.x, 2), "lat": round(at.y, 2), "sea": sea, "next_to": out, "draft": "no"})
    first = next(i for i, r in enumerate(before) if r["place"] == place)
    rest = [r for r in before if r["place"] != place]
    if "--released" in sys.argv:
        put_away(header, before, made)
    with open(path, "w", encoding="utf-8", newline="") as file:
        out = csv.DictWriter(file, header, lineterminator="\n")
        out.writeheader()
        out.writerows(rest[:first] + made + rest[first:])
    seeds.place_outline((place, shapes))
    for m in made:
        print(m["id"], m["name"], m["biome"], m["size"], m["sea"] or "-", m["next_to"])


if __name__ == "__main__":
    main()
