#!/usr/bin/env python3
"""Normalize the extracted RAW/REST_RAW dumps into assets/foods.json.

Row shape (both arrays, REST adds brand at index 0):
  [brand?, name, kw, kcalTotal, protein, carbs, fat, portionGrams, unit,
   fiber, sugar, satfat, sodium, potassium, chol, calcium, iron]
per100 values = total * 100 / portionGrams, matching the web app.
"""
import json, os, datetime

DUMP = os.path.expanduser("~/workspace/caloriedash-native/tools/raw_dump.json")
OUT = os.path.expanduser("~/workspace/caloriedash-native/assets/foods.json")
raw = json.load(open(DUMP))

def norm(row, brand=None):
    # SHAPES DIFFER (verified against the web app's .map() code):
    #   RAW (built-in): values are PER 100 g; portion grams are just the
    #     standard serving. per100 = the raw values as-is.
    #   REST_RAW: values are PER-PORTION totals; per100 = total*100/grams.
    if brand is None:
        name, kw, kcal, p, c, f, grams, unit, fiber, sugar, satfat, sodium, pot, chol, cal, iron = row
        g = grams or 100
        per100 = {"kcal": kcal, "p": p, "c": c, "f": f}
        ext100 = {"fiber": fiber, "sugar": sugar, "satfat": satfat,
                  "sodium": sodium, "potassium": pot, "chol": chol,
                  "calcium": cal, "iron": iron}
        per_portion = {
            "kcal": round(kcal * g / 100),
            "p": round((p or 0) * g / 100, 1),
            "c": round((c or 0) * g / 100, 1),
            "f": round((f or 0) * g / 100, 1),
        }
        for k, v in ext100.items():
            per_portion[k] = (round(v * g / 100, 2) if isinstance(v, (int, float)) else v)
        item = {
            "name": name,
            "kw": kw.split() if isinstance(kw, str) else kw,
            "per100": per100,
            "portion": {"grams": grams, "unit": unit},
            "perPortion": per_portion,
        }
        return item
    _, name, kw, kcal, p, c, f, grams, unit, fiber, sugar, satfat, sodium, pot, chol, cal, iron = row
    g = grams or 100
    per100 = {
        "kcal": round(kcal * 100 / g, 2),
        "p": round((p or 0) * 100 / g, 2),
        "c": round((c or 0) * 100 / g, 2),
        "f": round((f or 0) * 100 / g, 2),
    }
    item = {
        "name": name,
        "kw": kw.split() if isinstance(kw, str) else kw,
        "per100": per100,
        "portion": {"grams": grams, "unit": unit},
        "perPortion": {"kcal": kcal, "p": p, "c": c, "f": f,
                       "fiber": fiber, "sugar": sugar, "satfat": satfat,
                       "sodium": sodium, "potassium": pot, "chol": chol,
                       "calcium": cal, "iron": iron},
        "brand": brand,
    }
    return item

foods = [norm(r) for r in raw["RAW"]]
restaurants = [norm(r, brand=r[0]) for r in raw["REST_RAW"]]
doc = {
    "source": "CalorieDash web app deploy/index.html (RAW + REST_RAW)",
    "generatedAt": datetime.datetime.now(datetime.timezone.utc).isoformat(),
    "counts": {"foods": len(foods), "restaurants": len(restaurants)},
    "foods": foods,
    "restaurants": restaurants,
}
json.dump(doc, open(OUT, "w"), indent=1)
print(f"foods.json written: {len(foods)} foods, {len(restaurants)} restaurant/packaged items")
print("check OLIPOP:", [i["name"] for i in restaurants if i.get("brand") == "OLIPOP"][:3], "...")
print("check Vintage Cola kcal/portion:", [i["perPortion"]["kcal"] for i in restaurants if i["name"].startswith("Vintage Cola")])
