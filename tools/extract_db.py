#!/usr/bin/env python3
"""Extract CalorieDash's food databases from the live web app source.

Single source of truth: ~/workspace/your_files/calorie-tracker-pwa/deploy/index.html
Reads the RAW (built-in foods) and REST_RAW (restaurant/packaged) JS arrays
by evaluating just those literals in Node, then writes a normalized
assets/foods.json for the native app:
  foods:       {name, kw[], per100:{k,p,c,f}, portion, unit, fiber, sugar,
                satfat, sodium, potassium, chol, calcium, iron, brand?}
  restaurants: same shape + brand
Per-100g values are recomputed from each row's totals exactly like the
web app's .map() does (total * 100 / portionGrams).
"""
import json, subprocess, sys, os

SRC = os.path.expanduser("~/workspace/your_files/calorie-tracker-pwa/deploy/index.html")
OUT = os.path.expanduser("~/workspace/caloriedash-native/assets/foods.json")

html = open(SRC).read()

def grab(varname):
    start = html.index("var " + varname)
    eq = html.index("=", start)
    end = html.index("];", eq)
    return html[eq + 1:end + 1]

js = f"""
const RAW = {grab('RAW')};
const REST_RAW = {grab('REST_RAW')};
process.stdout.write(JSON.stringify({{RAW, REST_RAW}}));
"""
raw = json.loads(subprocess.run(["node", "-e", js], capture_output=True, text=True, check=True).stdout)

def norm_food(row):
    # RAW row: [name, kw, per100 direct? ...] — detect by length like the app does.
    return row

# Mirror the web app's mapping by reading its .map() code is fragile; instead
# reproduce from the known shapes (verified 2026-11-29):
#   RAW rows feed FOODS: {name, kw, per:{k,p,c,f} per 100g, portion, unit, ...}
#   REST_RAW rows: [brand, name, kw, kcalTotal, p, c, f, portionGrams, unit,
#                   fiber, sugar, satfat, sodium, potassium, chol, calcium, iron]
foods_raw = raw["RAW"]
rest_raw = raw["REST_RAW"]
print(f"RAW rows: {len(foods_raw)}; first row: {foods_raw[0]}")
print(f"REST_RAW rows: {len(rest_raw)}; first row: {rest_raw[0]}")
json.dump(raw, open(os.path.expanduser("~/workspace/caloriedash-native/tools/raw_dump.json"), "w"))
