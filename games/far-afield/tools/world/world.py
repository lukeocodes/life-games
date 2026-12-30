"""Step 1: split every place in the world into maps.

    python world.py CACHE_FOLDER && python seeds.py CACHE_FOLDER

It reads country shapes from Natural Earth and landscapes from Ecoregions2017, applies our own
decisions about disputed areas, and splits each place into maps. seeds.py then names the maps
and writes the seeds. Run it again only to change the world, because saved photos will point at a map's id.
"""

import csv, math, os, pickle, sys, urllib.request, warnings
from multiprocessing import Pool

for name in ("OMP_NUM_THREADS", "OPENBLAS_NUM_THREADS"):
    os.environ[name] = "1"  # one process per core already

import geopandas as gpd
import numpy as np
import shapely
from scipy.spatial import cKDTree
from sklearn.cluster import KMeans

warnings.filterwarnings("ignore")
HERE = os.path.dirname(os.path.abspath(__file__))
SEEDS = os.path.join(HERE, "../../seeds/base")
CACHE = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, ".cache")
NATURAL_EARTH = "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/"
ECOREGIONS = "https://storage.googleapis.com/teow2016/Ecoregions2017.zip"

BIOMES = {
    "Tropical & Subtropical Moist Broadleaf Forests": "rainforest",
    "Tropical & Subtropical Dry Broadleaf Forests": "dry-forest",
    "Tropical & Subtropical Coniferous Forests": "tropical-pine",
    "Temperate Broadleaf & Mixed Forests": "broadleaf",
    "Temperate Conifer Forests": "conifer",
    "Boreal Forests/Taiga": "taiga",
    "Tropical & Subtropical Grasslands, Savannas & Shrublands": "savanna",
    "Temperate Grasslands, Savannas & Shrublands": "steppe",
    "Flooded Grasslands & Savannas": "flooded-grassland",
    "Montane Grasslands & Shrublands": "mountain-grassland",
    "Tundra": "tundra",
    "Mediterranean Forests, Woodlands & Scrub": "mediterranean",
    "Deserts & Xeric Shrublands": "desert",
    "Mangroves": "mangrove",
}
# A few tiny islands have no landscape in the data
BY_HAND = {"BV": "tundra", "HM": "tundra", "GI": "mediterranean", "MC": "mediterranean", "VA": "mediterranean", "SM": "mediterranean"}
LEAST_SHARE = 0.03  # a biome counts if it covers this much of a place
KM_PER_MAP = 40  # the number of maps is the square root of the area, over this


def read(name):
    path = os.path.join(CACHE, name + ".geojson")
    if not os.path.exists(path):
        urllib.request.urlretrieve(NATURAL_EARTH + name + ".geojson", path)
    frame = gpd.read_file(path).set_crs(4326, allow_override=True)
    frame["geometry"] = frame.geometry.make_valid()
    return frame


def rows(path):
    with open(path, encoding="utf-8") as file:
        return list(csv.DictReader(file))


def polygons(shape):
    return [p for p in shapely.get_parts(shapely.make_valid(shape)) for p in shapely.get_parts(p) if p.geom_type == "Polygon" and p.area > 0]


def km2(shape):
    return gpd.GeoSeries([shape], crs=4326).to_crs(6933).area.iloc[0] / 1e6


def load():
    """Every place's shape, and the areas that belong to nobody, after our decisions."""
    countries = read("ne_10m_admin_0_countries_iso")
    shapes = dict(zip(countries.ISO_A2_EH, countries.geometry))
    disputed = read("ne_10m_admin_0_disputed_areas")
    areas = {}
    for decision in rows(os.path.join(SEEDS, "decisions.csv")):
        found = disputed[disputed.BRK_NAME.str.strip("\ufeff").isin([n for n in decision["shapes"].split("; ") if n])]
        if not len(found):
            continue
        shape = shapely.union_all(found.geometry.values)
        if decision["shown_in"]:
            for other in shapes:
                if other != decision["shown_in"] and shapes[other].intersects(shape):
                    shapes[other] = shapes[other].difference(shape)
            shapes[decision["shown_in"]] = shapely.union_all([shapes[decision["shown_in"]], shape.buffer(1e-6)])
        else:
            for other in shapes:
                if shapes[other].intersects(shape):
                    shapes[other] = shapes[other].difference(shape)
            areas[decision["id"]] = shapely.union_all([shape.buffer(1e-6)])
    units = read("ne_10m_admin_0_map_subunits")
    units = units[units.ADM0_A3 == "GBR"].set_index("SUBUNIT").geometry
    parts = {("GB", code): units[name] for name, code in {"England": "GB-ENG", "Scotland": "GB-SCT", "Wales": "GB-WLS", "Northern Ireland": "GB-NIR"}.items()}
    places = {(i, ""): s for i, s in shapes.items() if i != "GB"} | parts
    return shapes, places, areas


def split(job):
    """Split one place into maps. Works on a grid, so the maps always cover it with no gaps."""
    (place, part), shape, eco, drawn = job
    land = polygons(shape)
    biggest = max(p.area for p in land)
    land = [p for p in land if p.area > biggest / 4000 or p.area > 0.02] if len(land) > 40 else land
    shape = shapely.union_all(land)
    total = km2(shape)
    # A place that crosses the date line is worked on in one piece
    west, south, east, north = shape.bounds
    wraps = east - west > 300 and place != "AQ"
    turn = (lambda s: shapely.transform(s, lambda a: np.c_[a[:, 0] + (a[:, 0] < 0) * 360, a[:, 1]])) if wraps else (lambda s: s)
    shape = shapely.make_valid(turn(shape))
    west, south, east, north = shape.bounds
    shape = shapely.make_valid(shape.simplify(min(0.02, max(east - west, north - south) / 4000)))
    squash = max(0.15, math.cos(math.radians((south + north) / 2)))
    guess = max(1, round(math.sqrt(total) / KM_PER_MAP))
    step = max(math.sqrt((east - west) * squash * (north - south) / (22000 + guess * 900)), 1e-4)
    # Small islands far apart need a finer grid
    for _ in range(6):
        xs, ys = np.arange(west + step / squash / 2, east, step / squash), np.arange(south + step / 2, north, step)
        gx, gy = np.meshgrid(xs, ys)
        land_only = shapely.contains_xy(shape, gx, gy)
        if land_only.sum() > 1500 + guess * 60 or gx.size > 1.5e6:
            break
        step /= 1.6
    inside = shapely.contains_xy(shape.buffer(step * 0.8), gx, gy)
    points = np.c_[gx[inside], gy[inside]]
    flat = points * [squash, 1]
    weight = np.cos(np.radians(points[:, 1])) * land_only[inside]

    # Which landscape each point is in, and so how much of the place each one covers
    names = sorted({b for b, _, _ in eco})
    label, region = np.full(len(points), -1), np.full(len(points), -1)
    for n, (biome, _, area) in enumerate(eco):
        area = turn(area)
        x0, y0, x1, y1 = area.bounds
        try_ = np.flatnonzero((label < 0) & (points[:, 0] >= x0) & (points[:, 0] <= x1) & (points[:, 1] >= y0) & (points[:, 1] <= y1))
        hit = try_[shapely.contains_xy(area, points[try_, 0], points[try_, 1])]
        label[hit], region[hit] = names.index(biome), n
    size = {b: weight[label == n].sum() for n, b in enumerate(names)}
    size = {b: a for b, a in size.items() if a > 0} or {BY_HAND.get(place, "rainforest"): 1.0}
    if weight[label >= 0].sum() > 0:
        total *= weight[label >= 0].sum() / weight.sum() if place in ("AQ", "GL") else 1
    kept = [b for b in sorted(size, key=lambda b: -size[b]) if size[b] / sum(size.values()) >= LEAST_SHARE][:5]
    if drawn:
        kept = sorted({d[0] for d in drawn}, key=lambda b: -size.get(b, 0))
    share = {b: size.get(b, 1e-6) / sum(size.get(k, 1e-6) for k in kept) for b in kept}
    count = dict.fromkeys(kept, 1)
    for _ in range(max(len(kept), 1, round(math.sqrt(total) / KM_PER_MAP)) - len(kept)):
        count[max(kept, key=lambda b: share[b] / count[b])] += 1

    # Each point takes the nearest landscape that counts here
    where = np.array([kept.index(b) if b in kept else -1 for b in names] + [-1])
    label = where[label]
    if (label >= 0).any() and (label < 0).any():
        _, near = cKDTree(flat[label >= 0]).query(flat[label < 0])
        label[label < 0] = label[label >= 0][near]
    label[label < 0] = 0
    owner = np.zeros(len(points), int)
    chosen, base = [], 0
    for n, b in enumerate(kept):
        mine = np.flatnonzero(label == n)
        want = [d for d in drawn if d[0] == b]
        k = min(count[b], max(1, len(mine)))
        if want:
            centres = np.array([[d[2], d[3]] for d in want]) * [squash, 1]
        elif len(mine):
            sample = mine[:: max(1, len(mine) // 40000)]
            centres = KMeans(k, n_init=3, random_state=1).fit(flat[sample]).cluster_centers_
        else:
            centres = flat[:1]
        if len(mine):
            _, nearest = cKDTree(centres).query(flat[mine])
            owner[mine] = base + nearest
        chosen += [(b, want[j][1] if want else "") for j in range(len(centres))]
        base += len(centres)
    # The ecoregion that covers most of each map helps to name it
    regions = []
    for m in range(base):
        seen = region[(owner == m) & (region >= 0)]
        regions.append(eco[np.bincount(seen).argmax()][1] if len(seen) else "")

    # Tidy: smooth the edges, then give stray scraps to whichever map surrounds them
    grid = np.full(inside.shape, -1)
    grid[inside] = owner
    for _ in range(4):
        padded = np.pad(grid, 1, constant_values=-1)
        near = np.stack([padded[1 + dy : 1 + dy + grid.shape[0], 1 + dx : 1 + dx + grid.shape[1]][inside] for dy in (-1, 0, 1) for dx in (-1, 0, 1)])
        votes = (near[:, None] == near[None]).sum(1) * (near >= 0) + (np.arange(9) == 4)[:, None] * 0.5
        grid[inside] = near[votes.argmax(0), np.arange(near.shape[1])]
    cells = []
    # Neighbouring squares must share exactly the same corners
    ex, ey = np.append(xs, xs[-1] + step / squash) - step / squash / 2, np.append(ys, ys[-1] + step) - step / 2
    for m in range(base):
        yy, xx = np.nonzero(grid == m)
        cells.append(shapely.union_all(shapely.box(ex[xx], ey[yy], ex[xx + 1], ey[yy + 1])) if len(yy) else shapely.Polygon())
    keep = [m for m in range(base) if not cells[m].is_empty]
    pieces, owners, first = [], [], []
    for m in keep:
        parts = polygons(cells[m])
        most = max(p.area for p in parts)
        for p in parts:
            pieces.append(p)
            first.append(m)
            owners.append(m if p.area > most * 0.08 else -1)
    main = [i for i, o in enumerate(owners) if o >= 0]
    if main:
        tree = shapely.STRtree([pieces[i] for i in main])
        for i, o in enumerate(owners):
            if o >= 0:
                continue
            near = [main[j] for j in tree.query(pieces[i], predicate="dwithin", distance=step / 4)]
            if near:
                owners[i] = owners[max(near, key=lambda j: shapely.length(shapely.intersection(pieces[j].boundary, pieces[i].boundary)))]
            else:  # An island: keep it with the map we drew it in, or the nearest one
                owners[i] = first[i] if drawn else owners[main[int(tree.nearest(pieces[i]))]]
    cells = [shapely.union_all([p for p, o in zip(pieces, owners) if o == m]) for m in keep]
    if len(cells) > 1:
        cells = list(shapely.coverage_simplify(np.array(cells), step * 2.2))
    cells = [shapely.make_valid(c).intersection(shape) for c in cells] if len(cells) > 1 else [shape]
    cells = [shapely.union_all(polygons(c)) if polygons(c) else None for c in cells]
    out = [(*chosen[m], regions[m], c) for m, c in zip(keep, cells) if c is not None]
    return (place, part), out, total, wraps, step


def main():
    shapes, places, areas = load()
    eco = gpd.read_file(os.path.join(CACHE, "eco/Ecoregions2017.shp"))
    eco = eco[eco.BIOME_NAME.isin(BIOMES)][["BIOME_NAME", "ECO_NAME", "geometry"]]
    eco["geometry"] = eco.geometry.simplify(0.01).make_valid()
    eco["biome"] = eco.BIOME_NAME.map(BIOMES)
    drawn = {}
    for d in rows(os.path.join(HERE, "drawn.csv")):
        code = ("GB", d["place"]) if d["place"].startswith("GB-") else (d["place"], "")
        drawn.setdefault(code, []).append((BIOMES[d["biome"]], d["name"], float(d["lon"]), float(d["lat"])))
    tree = eco.sindex
    jobs = []
    for code, shape in places.items():
        near = eco.iloc[tree.query(shape, predicate="intersects")]
        jobs.append((code, shape, list(zip(near.biome, near.ECO_NAME, near.geometry)), drawn.get(code, [])))
    jobs.sort(key=lambda j: -shapely.get_num_coordinates(j[1]))
    with Pool() as pool:
        results = []
        for r in pool.imap_unordered(split, jobs):
            results.append(r)
    pickle.dump((shapes, areas, results), open(os.path.join(CACHE, "split.pkl"), "wb"))
    print("places", len(results), "maps", sum(len(r[1]) for r in results), "areas", len(areas))


if __name__ == "__main__":
    main()
