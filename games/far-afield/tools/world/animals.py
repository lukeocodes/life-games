"""Turn the animal list, which is a spreadsheet people edit, into seeds.

    python animals.py ANIMAL_LIST.xlsx
"""

import csv, json, os, re, sys, unicodedata

import openpyxl

HERE = os.path.dirname(os.path.abspath(__file__))

# How the list writes each landscape, and what the seeds call it
BIOMES = {
    "moist tropical forest": "rainforest", "dry tropical forest": "dry-forest", "tropical conifer forest": "tropical-pine",
    "broadleaf woodland": "broadleaf", "temperate conifer forest": "conifer", "taiga": "taiga", "savanna": "savanna",
    "steppe and grassland": "steppe", "flooded grassland": "flooded-grassland", "mountain grassland": "mountain-grassland",
    "tundra": "tundra", "mediterranean": "mediterranean", "desert": "desert", "mangrove": "mangrove",
}


def main():
    sheet = openpyxl.load_workbook(sys.argv[1], read_only=True)["Animals"]
    header, *lines = sheet.iter_rows(values_only=True)
    names = json.load(open(os.path.join(HERE, "names.json"), encoding="utf-8"))
    codes = {n.lower(): c for c, n in names.items()} | json.load(open(os.path.join(HERE, "other-names.json"), encoding="utf-8"))
    unknown, out, used = set(), [], set()

    def places(text):
        found = []
        for name in (text or "").split(","):
            name = name.strip()
            if not name:
                continue
            if name.lower() in codes:
                found.append(codes[name.lower()])
            else:
                unknown.add(name)
        return " ".join(sorted(set(found)))

    for line in lines:
        row = dict(zip(header, line))
        plain = unicodedata.normalize("NFKD", row["Animal"]).encode("ascii", "ignore").decode().lower()
        slug = base = re.sub(r"[^a-z0-9]+", "-", plain).strip("-")
        n = 2
        while slug in used:
            slug, n = f"{base}-{n}", n + 1
        used.add(slug)
        out.append([slug, row["Animal"], row["Scientific name"], row["Group"], row["Kind"], row["Rarity"], row["Points"],
                    row["Varieties that count separately"], "yes" if row["On the shore"] else "",
                    " ".join(BIOMES[b] for b in sorted(BIOMES) if b in [w.strip().lower() for w in (row["Lives in"] or "").split(":")[-1].split(",")]), row["Lives in"],
                    places(row["Countries (draft)"]), places(row["National animal of"]), places(row["Best known in"])])
    with open(os.path.join(HERE, "../../seeds/base/animals.csv"), "w", encoding="utf-8", newline="") as file:
        writer = csv.writer(file, lineterminator="\n")
        writer.writerow(["id", "name", "scientific_name", "group", "kind", "rarity", "points", "varieties", "shore", "biomes", "lives_in", "places", "national_of", "best_known_in"])
        writer.writerows(out)
    print(len(out), "animals. Unknown places:", sorted(unknown))


if __name__ == "__main__":
    main()
