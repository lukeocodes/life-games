"""Step 2: name the maps, find their neighbours, coasts and towns, and write the seeds.

    python seeds.py CACHE_FOLDER

Run world.py first. Names of maps and towns are drafts until someone who knows the place has
read them.
"""

import csv, json, math, os, pickle, sys, warnings
from collections import Counter, defaultdict
from multiprocessing import Pool

import geopandas as gpd
import numpy as np
import shapely
import topojson

from world import CACHE, HERE, SEEDS, km2, polygons, read, rows

warnings.filterwarnings("ignore")
RELEASED = {"GB", "KE"}
NATIONS = {"GB-ENG": "England", "GB-SCT": "Scotland", "GB-WLS": "Wales", "GB-NIR": "Northern Ireland"}
MAPS_PER_TOWN = 10
# Spelling, and places the data still calls by an old name
RENAMED = {
    "Nur-Sultan": "Astana", "København": "Copenhagen", "Bogota": "Bogotá", "Washington,  D.C.": "Washington, D.C.",
    "Washington, D.C.": "Washington, D.C.", "Andorra": "Andorra la Vella", "Bombay": "Mumbai", "Sri Jayawardenepura Kotte": "Colombo",
}
# Towns chosen by hand. Everywhere else gets its capital, then its biggest places far apart
TOWNS = {
    "GB-ENG": ["London"], "GB-SCT": ["Edinburgh"], "GB-WLS": ["Cardiff"], "GB-NIR": ["Belfast"],
    "IE": ["Dublin"], "KE": ["Nairobi", "Mombasa"], "IL": ["Tel Aviv"], "PS": [("Jericho", 35.444, 31.857)],
    "NL": ["Amsterdam"], "BO": ["La Paz", "Santa Cruz"], "BJ": ["Cotonou"], "TZ": ["Dodoma", "Dar es Salaam"],
    "EH": [("Laayoune", -13.2, 27.15)], "LK": ["Colombo"], "SZ": ["Mbabane"], "CI": ["Yamoussoukro", "Abidjan"], "AQ": [("Antarctic Peninsula Camp", None, None)],
}
# Maps that only touch because small islands are shared between them. These need a boat
NOT_ON_FOOT = {("GB-SCT-01", "GB-SCT-04")}
NOT_TOWNS = {"Jerusalem", "Sevastopol", "Simferopol", "Hargeisa", "Bir Lehlou", "Northern Cyprus", "Pristina"}
# The main settlement of small islands the data leaves out
SETTLEMENTS = {
    "MF": ("Marigot", -63.083, 18.07), "SX": ("Philipsburg", -63.046, 18.026), "PM": ("Saint-Pierre", -56.176, 46.779),
    "PN": ("Adamstown", -130.1, -25.066), "BQ": ("Kralendijk", -68.268, 12.15), "MS": ("Brades", -62.21, 16.792),
    "BL": ("Gustavia", -62.85, 17.897), "AI": ("The Valley", -63.051, 18.217), "VG": ("Road Town", -64.62, 18.427),
    "SH": ("Jamestown", -5.717, -15.925), "JE": ("Saint Helier", -2.105, 49.187), "GG": ("Saint Peter Port", -2.536, 49.456),
    "CC": ("West Island", 96.829, -12.188), "NF": ("Kingston", 167.962, -29.058), "WF": ("Mata Utu", -176.174, -13.282),
    "NR": ("Yaren", 166.919, -0.548), "NU": ("Alofi", -169.919, -19.054), "CX": ("Flying Fish Cove", 105.678, -10.422),
    "TK": ("Nukunonu", -171.848, -9.2),
}


def write(name, header, lines):
    with open(os.path.join(SEEDS, name), "w", encoding="utf-8", newline="") as file:
        out = csv.writer(file, lineterminator="\n")
        out.writerow(header)
        out.writerows(lines)


def outline(shapes, tolerance, digits):
    """A small file of shapes that share their borders, as TopoJSON."""
    frame = gpd.GeoDataFrame({"id": list(shapes)}, geometry=list(shapes.values()), crs=4326)
    topo = topojson.Topology(frame, prequantize=digits, topology=True, toposimplify=tolerance, prevent_oversimplify=True)
    data = json.loads(topo.to_json())
    shaped = [{"type": g["type"], "id": g["properties"]["id"], "arcs": g["arcs"]} for g in data["objects"]["data"]["geometries"] if g.get("arcs")]
    return {"type": "Topology", "transform": data["transform"], "objects": {"shapes": {"type": "GeometryCollection", "geometries": shaped}}, "arcs": data["arcs"]}


def save(path, data):
    with open(os.path.join(SEEDS, path), "w", encoding="utf-8") as file:
        json.dump(data, file, separators=(",", ":"), ensure_ascii=False)
        file.write("\n")


def place_outline(job):
    place, shapes = job
    bounds = np.array([s.bounds for s in shapes.values()])
    raw = bounds[:, 2].max() - bounds[:, 0].min()
    if raw > 300 and place != "AQ":  # It crosses the date line, so measure it the short way round
        ends = np.concatenate([[p.bounds[0], p.bounds[2]] for s in shapes.values() for p in polygons(s)]) % 360
        width = ends.max() - ends.min()
    else:
        width = raw
    size = max(width, bounds[:, 3].max() - bounds[:, 1].min())
    # Leave out islands too small to see, unless they're all a map has
    seen = {}
    for name, shape in shapes.items():
        parts = polygons(shape)
        seen[name] = shapely.multipolygons([p for p in parts if p.area > (size / 300) ** 2] or [max(parts, key=lambda p: p.area)])
    save(f"outlines/{place}.json", outline(seen, size / 700, round(4000 * max(1, raw / size))))


def light(shape):
    """The same shape with fewer points, which makes everything after this much quicker."""
    west, south, east, north = shape.bounds
    return shapely.make_valid(shape.simplify(min(0.02, max(east - west, north - south) / 1500)))


def km(a, b):
    y = math.radians((a[1] + b[1]) / 2)
    dx = (a[0] - b[0] + 180) % 360 - 180
    return math.hypot(dx * math.cos(y), a[1] - b[1]) * 111.2


def unwrap(shape):
    """Back to longitudes between -180 and 180."""
    if shape.bounds[2] <= 180:
        return shape
    east = shape.intersection(shapely.box(-180, -90, 180, 90))
    west = shapely.transform(shape.intersection(shapely.box(180, -90, 540, 90)), lambda a: a - [360, 0])
    return shapely.union_all(polygons(east) + polygons(west))


def land_grid():
    """Whether each tenth of a degree is land."""
    grid = np.zeros((1800, 3600), bool)
    for shape in shapely.get_parts(read("ne_50m_land").geometry.values):
        west, south, east, north = shape.bounds
        x0, y0 = int((west + 180) * 10), int((south + 90) * 10)
        gx, gy = np.meshgrid(np.arange(x0, min(3600, int((east + 180) * 10) + 1)), np.arange(y0, min(1800, int((north + 90) * 10) + 1)))
        shapely.prepare(shape)
        grid[gy, gx] |= shapely.contains_xy(shape, gx / 10 - 179.95, gy / 10 - 89.95)
    return grid


def coasts(shape):
    """Which sides of a map are sea, from points just outside its edge."""
    x, y = shape.centroid.x, shape.centroid.y
    squash = max(0.15, math.cos(math.radians(y)))
    reach = max(0.05, math.sqrt(shape.area) / 12)
    sides, seas = np.zeros(4), np.zeros(4)
    parts = polygons(shape)
    biggest = max(p.area for p in parts)
    for part in [p for p in parts if p.area > biggest / 50]:
        line = part.exterior
        points = shapely.get_coordinates(shapely.segmentize(line, line.length / 100))
        away = points - [x, y]
        away *= reach / np.maximum(np.hypot(*away.T), 1e-9)[:, None]
        out = points + away
        wet = ~LAND[((out[:, 1] + 90) * 10).astype(int).clip(0, 1799), ((out[:, 0] + 180) * 10).astype(int) % 3600]
        dx, dy = (away * [squash, 1]).T
        side = np.where(np.abs(dx) > np.abs(dy), np.where(dx > 0, 1, 3), np.where(dy > 0, 0, 2))
        sides += np.bincount(side, minlength=4) * part.area
        seas += np.bincount(side, weights=wet, minlength=4) * part.area
    return "".join(s for s, all_, sea in zip("NESW", sides, seas) if all_ and sea / all_ > 0.25)


def sizes(members, maps):
    """Small, medium or large. Bigger places have bigger maps, and the widest stretches get them."""
    area = sum(maps[i]["km2"] for i in members)
    n = len(members)
    large = 0 if area < 500_000 else n // 4
    medium = 0 if area < 10_000 else (n - large) // 2
    order = sorted(members, key=lambda i: -maps[i]["km2"])
    return {i: "large" if k < large else "medium" if k < large + medium else "small" for k, i in enumerate(order)}


def ways(m, others, sea):
    """Which side of the map each neighbour is on, and how far along it (0 is west or north).

    A way out never goes through the sea, so it moves round the corner, or that side stops being sea.
    """
    sides = defaultdict(list)
    for o in others:
        dx = ((o["at"].x - m["at"].x + 180) % 360 - 180) * math.cos(math.radians(m["at"].y))
        dy = o["at"].y - m["at"].y
        across, up = "E" if dx > 0 else "W", "N" if dy > 0 else "S"
        side, other, lean = (across, up, dy / abs(dx or 1)) if abs(dx) > abs(dy) else (up, across, dx / abs(dy or 1))
        if side in sea and other not in sea and abs(lean) > 0.35:
            lean = (1 if (dx if other in "NS" else dy) > 0 else -1) * 0.9
            side = other
        sea = sea.replace(side, "")
        sides[side].append((50 + 38 * lean * (-1 if side in "EW" else 1), o["id"]))
    out = {}
    for side, found in sides.items():
        found.sort()
        gap = min(12, 80 / max(1, len(found) - 1))
        spots = [min(90, max(10, at)) for at, _ in found]
        for k in range(1, len(spots)):
            spots[k] = max(spots[k], spots[k - 1] + gap)
        slip = max(0, spots[-1] - 90)
        for k in range(len(spots) - 1, -1, -1):
            spots[k] = min(spots[k], 90 - gap * (len(spots) - 1 - k)) if slip else spots[k]
        for (_, name), at in zip(found, spots):
            out[name] = f"{name}@{side}{round(at)}"
    return " ".join(out[k] for k in sorted(out)), sea


def main():
    global LAND
    LAND = land_grid()
    exact, exact_areas, results = pickle.load(open(os.path.join(CACHE, "split.pkl"), "rb"))
    results.sort(key=lambda r: r[0])
    shapes = {p: light(s) for p, s in exact.items()}
    names = json.load(open(os.path.join(HERE, "names.json"), encoding="utf-8"))
    cities = read("ne_10m_populated_places_simple")
    cities = cities[~cities.featurecla.isin(["Scientific station", "Meteorological Station", "Historic place"])]
    airports = read("ne_10m_airports")
    hubs = shapely.get_coordinates(airports.geometry.values)
    provinces = read("ne_10m_admin_1_states_provinces")
    region_shapes = defaultdict(list)
    for r in rows(os.path.join(SEEDS, "regions.csv")):
        for rule in r["made_of"].split("|"):
            field, value = rule.split("=")
            region_shapes[r["place"]].append((r["id"], light(shapely.union_all(shapes_of(provinces, r["place"], field, value) if field != "area" else [crimea()]))))

    maps = []
    for (place, part), cells, area, _, step in results:
        cells = [(b, n, eco, unwrap(c)) for b, n, eco, c in cells]
        cells.sort(key=lambda c: (-round(c[3].centroid.y / 2), c[3].centroid.x))
        near = cities.iloc[cities.sindex.query(shapes[place], predicate="dwithin", distance=0.05)]
        near = near[near["name"] != ""].sort_values("pop_max", ascending=False)
        first = Counter(eco for _, n, eco, _ in cells if not n)
        used = set()
        for i, (biome, name, eco, cell) in enumerate(cells, 1):
            draft = not name
            if not name:
                name = eco or names[place]
                if len(cells) == 1:
                    name = names[place]
                elif first[eco] > 1 or not eco:
                    inside = near[near.geometry.intersects(cell)]
                    if len(inside):
                        c = inside.iloc[0]
                        name = f"{name} near {RENAMED.get(c['name'], c['name'])}"
                base, n = name, 2
                while name in used:
                    name, n = f"{base} {n}", n + 1
            used.add(name)
            region = ""
            for code, shape in region_shapes[place]:
                if shape.envelope.intersects(cell.envelope) and shape.intersection(cell).area > cell.area / 2:
                    region = code
            maps.append({"id": f"{part or place}-{i:02}" if len(cells) < 100 else f"{place}-{i:03}", "place": place, "part": part or region, "own": part or place,
                         "name": name, "biome": biome, "draft": draft, "shape": cell, "step": step, "km2": km2(cell), "rough": light(cell), "at": cell.representative_point()})

    # Maps in one place are neighbours if they touch. Two places' maps are if the places share a border
    tree = shapely.STRtree([m["rough"] for m in maps])
    borders = set()
    codes = list(shapes)
    for i, j in zip(*shapely.STRtree(list(shapes.values())).query(list(shapes.values()), predicate="dwithin", distance=0.012)):
        borders.add((codes[i], codes[j]))
    links = defaultdict(set)
    for i, m in enumerate(maps):
        for j in tree.query(m["rough"], predicate="dwithin", distance=0.12):
            o = maps[j]
            if i >= j or (m["place"], o["place"]) not in borders and m["place"] != o["place"]:
                continue
            if m["own"] == o["own"]:
                near = m["rough"].distance(o["rough"]) < m["step"] * 0.1
            else:
                near = m["rough"].distance(o["rough"]) < min(0.12, 1.5 * max(m["step"], o["step"]) + 0.004)
            if near and tuple(sorted((m["id"], o["id"]))) not in NOT_ON_FOOT:
                links[i].add(j)
                links[j].add(i)
    sides = [coasts(m["rough"]) for m in maps]

    # Towns
    towns = []
    city_tree = shapely.STRtree(cities.geometry.values)
    by_own = defaultdict(list)
    for i, m in enumerate(maps):
        by_own[m["own"]].append(i)
    for own, members in by_own.items():
        place = maps[members[0]]["place"]
        want = 1 if own in NATIONS else math.ceil(len(members) / MAPS_PER_TOWN)
        _, found = city_tree.query([maps[i]["rough"] for i in members], predicate="dwithin", distance=0.05)
        inside = cities.iloc[np.unique(found)]
        inside = inside[~inside["name"].isin(NOT_TOWNS) & inside.iso_a2.isin([place, "-99"])]
        pool = [(RENAMED.get(r["name"], r["name"]), r.geometry.x, r.geometry.y, r.pop_max, "capital" in r.featurecla and "Admin-0" in r.featurecla) for _, r in inside.iterrows()]
        if place in SETTLEMENTS:
            pool = [(*SETTLEMENTS[place], 1, True)]
        chosen = []
        for t in TOWNS.get(own, []):
            if isinstance(t, tuple):
                chosen.append((*t, 1, True) if t[1] is not None else (t[0], maps[members[0]]["at"].x, maps[members[0]]["at"].y, 0, True))
            else:
                chosen += [p for p in pool if p[0] == t][:1]
        if len(chosen) < min(want, len(TOWNS.get(own, []))):
            print("missing town", own)
        spread = math.sqrt(sum(maps[i]["shape"].area for i in members) * 9000 / want) * 0.55
        while len(chosen) < want:
            left = [p for p in pool if p[0] not in {c[0] for c in chosen}]
            far = [p for p in left if all(km(p[1:3], c[1:3]) > spread for c in chosen)]
            if not left:
                break
            if not far:
                spread *= 0.8
                continue
            def score(p):
                served = np.hypot((hubs[:, 0] - p[1]) * math.cos(math.radians(p[2])), hubs[:, 1] - p[2]).min() < 0.45
                return (p[4] and not chosen, (3 if served else 1) * (p[3] + 100))
            chosen.append(max(far, key=score))
        if not chosen:
            at = maps[members[0]]["at"]
            chosen = [(f"{names[place]} Camp", at.x, at.y, 0, False)]
        for n, (name, x, y, people, _) in enumerate(chosen, 1):
            point = shapely.Point(x, y)
            home = min(members, key=lambda i: maps[i]["rough"].distance(point))
            near = [h for h in range(len(hubs)) if km((x, y), hubs[h]) < 60 and shapes[place].distance(shapely.Point(hubs[h])) < 0.05]
            code = airports.iata_code.iloc[min(near, key=lambda h: km((x, y), hubs[h]))] if near else ""
            towns.append([f"{own}-T{n}", maps[home]["id"], name, round(x, 3), round(y, 3), "town" if people else "camp", code, "no" if own in ("KE", "IE", *NATIONS) else "yes"])

    main_land = {p: max(polygons(s), key=lambda q: q.area).representative_point() for p, s in shapes.items()}
    write("places.csv", ["id", "name", "lon", "lat", "released"], [
        [p, names[p], round(main_land[p].x, 2), round(main_land[p].y, 2), "yes" if p in RELEASED else "no"] for p in sorted(shapes)])
    write("nations.csv", ["id", "place", "name"], [[c, "GB", n] for c, n in NATIONS.items()])
    size = {i: s for members in by_own.values() for i, s in sizes(members, maps).items()}
    out = [ways(m, [maps[j] for j in sorted(links[i])], sides[i]) for i, m in enumerate(maps)]
    write("maps.csv", ["id", "place", "part", "name", "biome", "size", "lon", "lat", "sea", "next_to", "draft"], [
        [m["id"], m["place"], m["part"], m["name"], m["biome"], size[i], round(m["at"].x, 2), round(m["at"].y, 2), out[i][1],
         out[i][0], "yes" if m["draft"] else "no"] for i, m in enumerate(maps)])
    write("towns.csv", ["id", "map", "name", "lon", "lat", "kind", "airport", "draft"], towns)

    os.makedirs(os.path.join(SEEDS, "outlines"), exist_ok=True)
    jobs = defaultdict(dict)
    for m in maps:
        jobs[m["place"]][m["id"]] = m["shape"]
    # The world, with borders that still meet once they're simpler
    whole = {**exact, **{f"area:{a}": s for a, s in exact_areas.items()}}
    whole = {k: shapely.multipolygons([p for p in polygons(s) if p.area > 0.03] or [max(polygons(s), key=lambda p: p.area)]) for k, s in whole.items()}
    simple = shapely.coverage_simplify(np.array(list(whole.values())), 0.12)
    world = {k: shapely.multipolygons(polygons(s)) for k, s in zip(whole, simple) if polygons(s)}
    with Pool() as pool:
        pool.map(place_outline, list(jobs.items()), chunksize=4)
    save("world.json", outline(world, 0, 9000))
    print(len(maps), "maps", len(towns), "towns", "alone:", sum(not links[i] for i in range(len(maps))))


def shapes_of(provinces, place, field, value):
    return provinces[(provinces.iso_a2 == place) & (provinces[field] == value)].geometry.values


def crimea():
    disputed = read("ne_10m_admin_0_disputed_areas")
    return shapely.union_all(disputed[disputed.BRK_NAME == "Crimea"].geometry.values)


if __name__ == "__main__":
    main()
