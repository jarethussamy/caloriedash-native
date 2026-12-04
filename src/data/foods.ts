// Bundled food database — generated from the web app's RAW + REST_RAW
// arrays by tools/build_foods_json.py. Offline search, same matching
// spirit as the web app: every query token must hit the name or keywords.
import type { FoodItem } from "../types";

// eslint-disable-next-line @typescript-eslint/no-var-requires
const db = require("../../assets/foods.json") as {
  foods: Array<Omit<FoodItem, "source">>;
  restaurants: Array<Omit<FoodItem, "source">>;
};

export const BUILTIN_FOODS: FoodItem[] = db.foods.map((f) => ({
  ...f,
  source: "builtin" as const,
}));

export const RESTAURANT_FOODS: FoodItem[] = db.restaurants.map((f) => ({
  ...f,
  source: "restaurant" as const,
}));

export const FOOD_COUNTS = {
  builtin: BUILTIN_FOODS.length,
  restaurants: RESTAURANT_FOODS.length,
};

function tokenize(q: string): string[] {
  return q
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
}

function matches(item: FoodItem, tokens: string[]): boolean {
  const name = item.name.toLowerCase();
  const brand = (item.brand || "").toLowerCase();
  const kw = item.kw;
  return tokens.every(
    (t) => name.includes(t) || brand.includes(t) || kw.some((k) => k.includes(t)),
  );
}

/**
 * Search the bundled database. Restaurant/packaged items are Premium in
 * the web app; the caller decides how to present them (locked teaser vs
 * full) based on the user's premium flag — the data itself is bundled.
 */
export function searchFoods(query: string, limit = 60): FoodItem[] {
  const tokens = tokenize(query);
  if (!tokens.length) return [];
  const pool = [...BUILTIN_FOODS, ...RESTAURANT_FOODS];
  const hits = pool.filter((item) => matches(item, tokens));
  // Exact-name-prefix hits first, then shorter names (closer matches).
  hits.sort((a, b) => {
    const aExact = a.name.toLowerCase().startsWith(tokens[0]) ? 0 : 1;
    const bExact = b.name.toLowerCase().startsWith(tokens[0]) ? 0 : 1;
    if (aExact !== bExact) return aExact - bExact;
    return a.name.length - b.name.length;
  });
  return hits.slice(0, limit);
}

/** Scale a food's per-portion nutrition to an arbitrary gram amount. */
export function scaleFood(item: FoodItem, grams: number) {
  const ratio = grams / 100;
  return {
    kcal: Math.round(item.per100.kcal * ratio),
    p: Math.round(item.per100.p * ratio * 10) / 10,
    c: Math.round(item.per100.c * ratio * 10) / 10,
    f: Math.round(item.per100.f * ratio * 10) / 10,
  };
}
