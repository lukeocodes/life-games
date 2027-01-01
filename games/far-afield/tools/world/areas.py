"""Cut one open place into areas that were chosen by hand, and work out which are neighbours.

    python areas.py CACHE_FOLDER

`areas.csv` lists each area's landscape, its size, and some points inside it. Everywhere belongs to
the area with the nearest point, inside its own nation. It rewrites those rows of `maps.csv` and the
place's outline, and leaves every other place alone. Saved photos point at a map's id, so never give
an id to somewhere else. A map that changes keeps its old row in `maps-before.csv`.
"""

import csv, math, os, sys
from collections import defaultdict

import numpy as np
import shapely
from scipy.spatial import cKDTree

import seeds
from world import CACHE, HERE, SEEDS, polygons, read, rows

PLACE = "GB"
STEP = 0.02
NATIONS = {"GB-ENG": "England", "GB-SCT": "Scotland", "GB-WLS": "Wales", "GB-NIR": "Northern Ireland"}
# Too far apart to touch, but joined by a ferry or a bridge
JOINED = [("GB-SCT-02", "GB-SCT-10"), ("GB-SCT-10", "GB-SCT-03"), ("GB-WLS-06", "GB-WLS-01")]
# They touch over an estuary or the sea, or only at a corner
APART = [("GB-SCT-02", "GB-SCT-04"), ("GB-ENG-08", "GB-ENG-10"), ("GB-ENG-17", "GB-WLS-05"), ("GB-ENG-09", "GB-WLS-05"), ("GB-WLS-06", "GB-WLS-07"), ("GB-SCT-09", "GB-SCT-10")]
# Which sides are sea, where the outline alone gets it wrong
SEA = {"GB-SCT-02": "NSW", "GB-SCT-06": "E", "GB-SCT-12": "SW", "GB-ENG-11": "S", "GB-ENG-13": "W", "GB-WLS-05": "S"}


def cut(nation, shape, areas):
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


def main():
    units = read("ne_10m_admin_0_map_subunits")
    units = units[units.ADM0_A3 == "GBR"].set_index("SUBUNIT").geometry
    wanted = rows(os.path.join(HERE, "areas.csv"))
    shapes = {}
    for nation, name in NATIONS.items():
        shapes |= cut(nation, units[name], [a for a in wanted if a["id"].startswith(nation)])
    names = {a["id"]: a for a in wanted}
    seeds.LAND = seeds.land_grid()
    light = {k: shapely.make_valid(s.simplify(0.01)) for k, s in shapes.items()}
    links = defaultdict(set)
    for a in light:
        for b in light:
            if a >= b or "GB-NIR" in (a[:6], b[:6]) and a[:6] != b[:6]:
                continue
            pair = (a, b)
            # They need a real stretch of border, or there'd be a sign to somewhere they barely touch
            shared = shapely.length(shapely.intersection(light[a].buffer(0.015), light[b].buffer(0.015)).boundary) / 2
            touch = light[a].distance(light[b]) < 0.005 and shared > 0.11
            if (touch or pair in JOINED or pair[::-1] in JOINED) and not (pair in APART or pair[::-1] in APART):
                links[a].add(b)
                links[b].add(a)
    path = os.path.join(SEEDS, "maps.csv")
    before = rows(path)
    header = list(before[0])
    # Maps of other places that lead here keep their ways in
    abroad = defaultdict(list)
    for r in before:
        if r["place"] != PLACE:
            for way in r["next_to"].split():
                if way.startswith(PLACE):
                    abroad[way.split("@")[0]].append(r)
    made = []
    for id_, shape in shapes.items():
        at = light[id_].representative_point()
        m = {"id": id_, "at": at}
        others = [{"id": o, "at": light[o].representative_point()} for o in sorted(links[id_])]
        others += [{"id": r["id"], "at": shapely.Point(float(r["lon"]), float(r["lat"]))} for r in abroad[id_]]
        out, sea = seeds.ways(m, others, SEA.get(id_, seeds.coasts(light[id_])))
        made.append({"id": id_, "place": PLACE, "part": id_[:6], "name": names[id_]["name"], "biome": names[id_]["biome"], "size": names[id_]["size"],
                     "lon": round(at.x, 2), "lat": round(at.y, 2), "sea": sea, "next_to": out, "draft": "no"})
    first = next(i for i, r in enumerate(before) if r["place"] == PLACE)
    rest = [r for r in before if r["place"] != PLACE]
    with open(path, "w", encoding="utf-8", newline="") as file:
        out = csv.DictWriter(file, header, lineterminator="\n")
        out.writeheader()
        out.writerows(rest[:first] + made + rest[first:])
    seeds.place_outline((PLACE, shapes))
    for m in made:
        print(m["id"], m["name"], m["biome"], m["size"], m["sea"] or "-", m["next_to"])


if __name__ == "__main__":
    main()
